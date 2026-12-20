import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { compileLicense, resolveCompiledMetadata } from "./clauses.mjs";
import { BACKUP_DIRNAME } from "./scanner.mjs";

const ANTHROPIC_CRAWLERS = [
  "ClaudeBot",
  "Claude-Web",
  "Claude-User",
  "Claude-SearchBot",
  "anthropic-ai",
];

const CLOSED_FRONTIER_CRAWLERS = [
  ...ANTHROPIC_CRAWLERS,
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "Google-Extended",
  "Bytespider",
  "CCBot",
];

function patchCargoToml(content, meta, isMember, licenseRel) {
  const lines = content.match(/[^\r\n]*(\r?\n|$)/g).filter((s) => s.length > 0);
  const out = [];
  const targetSecs = new Set(
    isMember ? ["package"] : ["package", "workspace.package"]
  );
  let inPkgSec = false;
  let handled = false;

  const emitLine = (indent, nl, inherited) => {
    if (meta.isStandardSpdx) {
      return inherited
        ? `${indent}license.workspace = true${nl}`
        : `${indent}license = "${meta.spdxId}"${nl}`;
    }
    return inherited
      ? `${indent}license-file.workspace = true${nl}`
      : `${indent}license-file = "${licenseRel}"${nl}`;
  };

  for (const line of lines) {
    const stripped = line.trim();
    const nl = line.endsWith("\r\n") ? "\r\n" : line.endsWith("\n") ? "\n" : "";

    if (stripped.startsWith("[") && stripped.endsWith("]")) {
      if (inPkgSec && !handled && !isMember) {
        out.push(emitLine("", nl || "\n", false));
      }
      const sec = stripped.slice(1, -1).trim();
      inPkgSec = targetSecs.has(sec);
      handled = false;
      out.push(line);
      continue;
    }

    if (inPkgSec && !stripped.startsWith("#")) {
      const indent = (line.match(/^(\s*)/) || ["", ""])[1];
      if (/^license(?:-file)?\.workspace\s*=\s*true\b/.test(stripped)) {
        if (!handled) {
          out.push(emitLine(indent, nl || "\n", true));
          handled = true;
        }
        continue;
      }
      if (/^license(?:-file)?\s*=\s*["'][^"']*["']/.test(stripped)) {
        if (!handled) {
          out.push(emitLine(indent, nl || "\n", false));
          handled = true;
        }
        continue;
      }
    }
    out.push(line);
  }

  if (inPkgSec && !handled && !isMember) {
    if (out.length > 0 && !/\r?\n$/.test(out[out.length - 1])) {
      out[out.length - 1] += "\n";
    }
    out.push(emitLine("", "\n", false));
  }
  return out.join("");
}

function patchPyprojectToml(content, meta, licenseFilesList) {
  const lines = content.match(/[^\r\n]*(\r?\n|$)/g).filter((s) => s.length > 0);
  const out = [];
  let currentSec = "";
  let hasProjectSec = false;
  let sawProjectLicense = false;
  let sawLicenseFiles = false;
  const filesToml = `[${licenseFilesList.map((f) => `"${f}"`).join(", ")}]`;

  for (let line of lines) {
    const stripped = line.trim();
    const nl = line.endsWith("\r\n") ? "\r\n" : line.endsWith("\n") ? "\n" : "";

    if (stripped.startsWith("[") && stripped.endsWith("]")) {
      if (currentSec === "project") {
        if (!sawProjectLicense) {
          out.push(`license = "${meta.spdxId}"${nl || "\n"}`);
          sawProjectLicense = true;
        }
        if (!sawLicenseFiles) {
          out.push(`license-files = ${filesToml}${nl || "\n"}`);
          sawLicenseFiles = true;
        }
      }
      currentSec = stripped.slice(1, -1).trim();
      if (currentSec === "project") hasProjectSec = true;
      out.push(line);
      continue;
    }

    if (!stripped.startsWith("#")) {
      if (line.includes("License :: OSI Approved ::")) {
        line = line.replace(
          /License\s*::\s*OSI Approved\s*::[^"']+/g,
          "License :: Other/Proprietary License"
        );
      }

      if (currentSec === "project" || currentSec === "tool.poetry") {
        const indent = (line.match(/^(\s*)/) || ["", ""])[1];
        if (/^license\s*=\s*(\{.+\}|["'][^"']*["'])/.test(stripped)) {
          out.push(`${indent}license = "${meta.spdxId}"${nl || "\n"}`);
          if (currentSec === "project") sawProjectLicense = true;
          continue;
        }
        if (
          currentSec === "project" &&
          /^license-files\s*=\s*\[.*\]/.test(stripped)
        ) {
          out.push(`${indent}license-files = ${filesToml}${nl || "\n"}`);
          sawLicenseFiles = true;
          continue;
        }
      }
    }
    out.push(line);
  }

  if (currentSec === "project" && hasProjectSec) {
    if (out.length > 0 && !/\r?\n$/.test(out[out.length - 1])) {
      out[out.length - 1] += "\n";
    }
    if (!sawProjectLicense) out.push(`license = "${meta.spdxId}"\n`);
    if (!sawLicenseFiles) out.push(`license-files = ${filesToml}\n`);
  }
  return out.join("");
}

function patchJsonLicenseField(content, newValue) {
  if (/("license"\s*:\s*)"[^"]*"/.test(content)) {
    return content.replace(
      /("license"\s*:\s*)"[^"]*"/,
      (_, p1) => `${p1}${JSON.stringify(newValue)}`
    );
  }
  const indentMatch = content.match(/\n([ \t]+)"(?:version|name)"\s*:/);
  const indent = indentMatch ? indentMatch[1] : "  ";
  const anchor = content.match(/("(?:version|name)"\s*:\s*"[^"]*"\s*,?)/);
  if (anchor) {
    const tok = anchor[1];
    const repl = tok.endsWith(",")
      ? `${tok}\n${indent}"license": ${JSON.stringify(newValue)},`
      : `${tok},\n${indent}"license": ${JSON.stringify(newValue)}`;
    return content.replace(tok, repl);
  }
  return content;
}

function patchSetupCfg(content, meta, licenseFilesList) {
  let out = content;
  out = out.replace(/^(\s*license\s*=\s*).+$/m, `$1${meta.spdxId}`);
  out = out.replace(
    /^(\s*license_files\s*=\s*).+$/m,
    `$1${licenseFilesList.join(", ")}`
  );
  out = out.replace(
    /License\s*::\s*OSI Approved\s*::[^\r\n]+/g,
    "License :: Other/Proprietary License"
  );
  return out;
}

function patchReadme(content, meta, primaryLicenseFile) {
  const badgeMd = `[![License: ${meta.slug}](https://img.shields.io/badge/License-${meta.badgeLabel}-${meta.badgeColor}.svg)](${primaryLicenseFile})`;
  const badgeRe =
    /\[!\[[^\]]*(?:license|协议|许可)[^\]]*\]\(https?:\/\/img\.shields\.io\/[^)]+\)\]\([^)]+\)|!\[[^\]]*(?:license|协议|许可)[^\]]*\]\(https?:\/\/img\.shields\.io\/[^)]+\)/i;

  let updated;
  if (badgeRe.test(content)) {
    updated = content.replace(badgeRe, badgeMd);
  } else {
    const lines = content.match(/[^\r\n]*(\r?\n|$)/g).filter((s) => s.length > 0);
    let inserted = false;
    const outLines = [];
    for (const line of lines) {
      outLines.push(line);
      if (!inserted && line.trimStart().startsWith("# ")) {
        const nl = line.endsWith("\r\n") ? "\r\n" : "\n";
        outLines.push(`${nl}${badgeMd}${nl}`);
        inserted = true;
      }
    }
    updated = inserted ? outLines.join("") : `${badgeMd}\n\n${content}`;
  }

  const secRe =
    /(^##\s+(?:License|Licensing|许可证|开源协议|协议)\s*\r?\n+)([\s\S]*?)(?=^##\s+|$(?![\r\n]))/im;
  if (secRe.test(updated)) {
    updated = updated.replace(secRe, (_, heading) => {
      const body = meta.isAddendum
        ? `Licensed under the repository's base license subject to the **${meta.title}** (\`${meta.spdxId}\`). See [${primaryLicenseFile}](${primaryLicenseFile}) and [LICENSE-NAL-ADDENDUM](LICENSE-NAL-ADDENDUM) for full terms.\n`
        : `Licensed under the **${meta.title}** (\`${meta.spdxId}\`). See [${primaryLicenseFile}](${primaryLicenseFile}) for full terms.\n`;
      return `${heading}${body}`;
    });
  }
  return updated;
}

function buildRobotsTxt(existing, meta) {
  const agents =
    meta.mode === "nc-claude" ? ANTHROPIC_CRAWLERS : CLOSED_FRONTIER_CRAWLERS;
  const begin = "# >>> nclic AI-Crawler & TDM Opt-Out BEGIN >>>";
  const end = "# <<< nclic AI-Crawler & TDM Opt-Out END <<<";
  const lines = [
    begin,
    `# Policy: ${meta.title} (${meta.spdxId}) — EU Directive 2019/790 Art. 4(3) TDM Opt-Out`,
  ];
  for (const ag of agents) {
    lines.push(`User-agent: ${ag}`);
    lines.push("Disallow: /");
  }
  lines.push(end);
  const block = `${lines.join("\n")}\n`;

  if (existing.includes(begin) && existing.includes(end)) {
    const escBegin = begin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const escEnd = end.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return existing.replace(new RegExp(`${escBegin}[\\s\\S]*?${escEnd}\\r?\\n?`), block);
  }
  let base = existing;
  if (base && !base.endsWith("\n")) base += "\n";
  return `${base}${base.trim() ? "\n" : ""}${block}`;
}

function buildTdmrepJson(meta) {
  const payload = [
    {
      location: "/",
      "tdm-reservation": 1,
      "tdm-policy": "./LICENSE",
      "x-license-identifier": meta.spdxId,
      "x-license-name": meta.title,
    },
  ];
  return `${JSON.stringify(payload, null, 2)}\n`;
}

/**
 * Plan all file creations, modifications, and dual-license cleanup deletions.
 */
export function planMigration(audit, options) {
  const root = audit.root;
  const meta = resolveCompiledMetadata(
    options,
    audit.primaryLicense,
    audit.isDualLicensed
  );
  const compiledText = compileLicense(options, {
    detectedPrimary: audit.primaryLicense,
    isDualLicensed: audit.isDualLicensed,
    holder: audit.inferredHolder,
    year: audit.inferredYear,
  });

  const edits = [];
  const existingMain =
    audit.licenseFiles.find((r) =>
      ["LICENSE", "LICENSE.txt", "LICENSE.md", "LICENCE"].includes(r.relPath)
    )?.relPath || "LICENSE";

  let primaryLicenseRel = "LICENSE";

  if (options.updateLicense !== false) {
    if (meta.isAddendum) {
      primaryLicenseRel = existingMain;
      const addRel = "LICENSE-NAL-ADDENDUM";
      const addPath = path.join(root, addRel);
      const oldAdd = fs.existsSync(addPath)
        ? fs.readFileSync(addPath, "utf8")
        : "";
      if (oldAdd !== compiledText) {
        edits.push({
          relPath: addRel,
          action: oldAdd ? "modify" : "create",
          oldContent: oldAdd,
          newContent: compiledText,
          reason: `Write modular precedence addendum (${meta.spdxId})`,
        });
      }
      const basePath = path.join(root, existingMain);
      if (fs.existsSync(basePath)) {
        const baseOld = fs.readFileSync(basePath, "utf8");
        const notice = [
          "IMPORTANT NOTICE — SUBJECT TO LICENSE-NAL-ADDENDUM:",
          `All permissions in this license are strictly conditioned and limited by LICENSE-NAL-ADDENDUM (${meta.spdxId}).`,
          "------------------------------------------------------------------------",
          "",
          "",
        ].join("\n");
        if (!baseOld.includes("LICENSE-NAL-ADDENDUM")) {
          edits.push({
            relPath: existingMain,
            action: "modify",
            oldContent: baseOld,
            newContent: notice + baseOld,
            reason: `Attach LICENSE-NAL-ADDENDUM precedence header to ${existingMain}`,
          });
        }
      }
    } else {
      primaryLicenseRel = "LICENSE";
      const licPath = path.join(root, primaryLicenseRel);
      const oldLic = fs.existsSync(licPath)
        ? fs.readFileSync(licPath, "utf8")
        : "";
      if (oldLic !== compiledText) {
        edits.push({
          relPath: primaryLicenseRel,
          action: fs.existsSync(licPath) ? "modify" : "create",
          oldContent: oldLic,
          newContent: compiledText,
          reason: `Upgrade root license to ${meta.spdxId}`,
        });
      }
      for (const rec of audit.licenseFiles) {
        if (rec.relPath !== primaryLicenseRel) {
          const sibPath = path.join(root, rec.relPath);
          if (fs.existsSync(sibPath)) {
            edits.push({
              relPath: rec.relPath,
              action: "delete",
              oldContent: fs.readFileSync(sibPath, "utf8"),
              newContent: "",
              reason: `Archive & remove ${rec.relPath} (closes dual-license bypass)`,
            });
          }
        }
      }
    }
  }

  const licenseFilesList = meta.isAddendum
    ? [primaryLicenseRel, "LICENSE-NAL-ADDENDUM"]
    : [primaryLicenseRel];

  if (options.updateManifests !== false) {
    for (const mrec of audit.manifests) {
      const mpath = path.join(root, mrec.relPath);
      if (!fs.existsSync(mpath)) continue;
      const oldTxt = fs.readFileSync(mpath, "utf8");
      let newTxt = oldTxt;

      if (mrec.kind === "cargo") {
        newTxt = patchCargoToml(oldTxt, meta, false, primaryLicenseRel);
      } else if (mrec.kind === "cargo_member") {
        const depth = mrec.relPath.split("/").length - 1;
        const relLic =
          depth > 0
            ? `${Array(depth).fill("..").join("/")}/${primaryLicenseRel}`
            : primaryLicenseRel;
        newTxt = patchCargoToml(oldTxt, meta, true, relLic);
      } else if (mrec.kind === "pyproject") {
        newTxt = patchPyprojectToml(oldTxt, meta, licenseFilesList);
      } else if (mrec.kind === "package_json") {
        const npmVal = meta.isStandardSpdx
          ? meta.spdxId
          : `SEE LICENSE IN ${primaryLicenseRel}`;
        newTxt = patchJsonLicenseField(oldTxt, npmVal);
      } else if (mrec.kind === "composer_json") {
        newTxt = patchJsonLicenseField(
          oldTxt,
          meta.isStandardSpdx ? meta.spdxId : "proprietary"
        );
      } else if (mrec.kind === "setup_cfg") {
        newTxt = patchSetupCfg(oldTxt, meta, licenseFilesList);
      } else if (mrec.kind === "go_mod" && oldTxt.includes("SPDX-License-Identifier:")) {
        newTxt = oldTxt.replace(
          /(SPDX-License-Identifier:\s*)[A-Za-z0-9.\-+]+/,
          `$1${meta.spdxId}`
        );
      }

      if (newTxt !== oldTxt) {
        edits.push({
          relPath: mrec.relPath,
          action: "modify",
          oldContent: oldTxt,
          newContent: newTxt,
          reason: `Sync manifest license metadata (${mrec.relPath})`,
        });
      }
    }
  }

  if (options.updateReadme !== false) {
    for (const rrel of audit.readmes) {
      const rpath = path.join(root, rrel);
      if (!fs.existsSync(rpath)) continue;
      const oldR = fs.readFileSync(rpath, "utf8");
      const newR = patchReadme(oldR, meta, primaryLicenseRel);
      if (newR !== oldR) {
        edits.push({
          relPath: rrel,
          action: "modify",
          oldContent: oldR,
          newContent: newR,
          reason: `Update ${rrel} license badge & section`,
        });
      }
    }
  }

  if (options.writeRobots) {
    const robPath = path.join(root, "robots.txt");
    const oldRob = fs.existsSync(robPath) ? fs.readFileSync(robPath, "utf8") : "";
    const newRob = buildRobotsTxt(oldRob, meta);
    if (newRob !== oldRob) {
      edits.push({
        relPath: "robots.txt",
        action: fs.existsSync(robPath) ? "modify" : "create",
        oldContent: oldRob,
        newContent: newRob,
        reason: "Write AI crawler disallow rules (robots.txt)",
      });
    }
  }

  if (options.writeTdmrep) {
    const tdmRel = ".well-known/tdmrep.json";
    const tdmPath = path.join(root, tdmRel);
    const oldTdm = fs.existsSync(tdmPath) ? fs.readFileSync(tdmPath, "utf8") : "";
    const newTdm = buildTdmrepJson(meta);
    if (newTdm !== oldTdm) {
      edits.push({
        relPath: tdmRel,
        action: fs.existsSync(tdmPath) ? "modify" : "create",
        oldContent: oldTdm,
        newContent: newTdm,
        reason: "Write W3C / EU DSM Art. 4(3) TDM reservation (.well-known/tdmrep.json)",
      });
    }
  }

  if (options.updateSpdxHeaders) {
    for (const srel of audit.spdxHeaderFiles) {
      const spath = path.join(root, srel);
      if (!fs.existsSync(spath)) continue;
      const oldS = fs.readFileSync(spath, "utf8");
      const newS = oldS.replace(
        /(SPDX-License-Identifier:\s*)[^\r\n*/]+/,
        `$1${meta.spdxId}`
      );
      if (newS !== oldS) {
        edits.push({
          relPath: srel,
          action: "modify",
          oldContent: oldS,
          newContent: newS,
          reason: `Sync source header SPDX-License-Identifier (${srel})`,
        });
      }
    }
  }

  return { meta, edits, compiledText };
}

/**
 * Compact LCS unified diff generator (zero external dependencies).
 */
function computeLineDiff(oldText, newText) {
  const a = oldText ? oldText.replace(/\r\n/g, "\n").split("\n") : [];
  const b = newText ? newText.replace(/\r\n/g, "\n").split("\n") : [];
  if (a.length > 0 && a[a.length - 1] === "") a.pop();
  if (b.length > 0 && b[b.length - 1] === "") b.pop();

  // Fast prefix/suffix trim for instant O(N) performance even on long files
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA--;
    endB--;
  }

  const out = [];
  const ctxBefore = Math.max(0, start - 2);
  for (let i = ctxBefore; i < start; i++) out.push(` ${a[i]}`);
  for (let i = start; i <= endA; i++) out.push(`-${a[i]}`);
  for (let i = start; i <= endB; i++) out.push(`+${b[i]}`);
  const ctxAfter = Math.min(a.length, endA + 3);
  for (let i = endA + 1; i < ctxAfter; i++) out.push(` ${a[i]}`);
  return out;
}

export function formatUnifiedDiff(edits, color = false) {
  if (!edits || edits.length === 0) {
    return "(No file changes needed)\n";
  }
  const chunks = [];
  for (const ed of edits) {
    const fromLabel = ed.action === "create" ? "/dev/null" : `a/${ed.relPath}`;
    const toLabel = ed.action === "delete" ? "/dev/null" : `b/${ed.relPath}`;
    const header = `# [${ed.action.toUpperCase()}] ${ed.relPath} — ${ed.reason}`;
    const lines = [
      header,
      `--- ${fromLabel}`,
      `+++ ${toLabel}`,
      ...computeLineDiff(ed.oldContent, ed.newContent),
    ];

    if (color) {
      chunks.push(
        lines
          .map((l) => {
            if (l.startsWith("# [")) return `\x1b[1;36m${l}\x1b[0m`;
            if (l.startsWith("---") || l.startsWith("+++")) return `\x1b[1m${l}\x1b[0m`;
            if (l.startsWith("+")) return `\x1b[32m${l}\x1b[0m`;
            if (l.startsWith("-")) return `\x1b[31m${l}\x1b[0m`;
            return l;
          })
          .join("\n")
      );
    } else {
      chunks.push(lines.join("\n"));
    }
  }
  return `${chunks.join("\n\n")}\n`;
}

export function atomicWriteText(destPath, content) {
  const dir = path.dirname(destPath);
  fs.mkdirSync(dir, { recursive: true });
  let mode = 0o644;
  if (fs.existsSync(destPath)) {
    try {
      mode = fs.statSync(destPath).mode;
    } catch {
      // keep 0o644
    }
  }
  const tmpName = path.join(
    dir,
    `.nclic_tmp_${process.pid}_${crypto.randomBytes(4).toString("hex")}`
  );
  try {
    fs.writeFileSync(tmpName, content, { encoding: "utf8", mode });
    fs.renameSync(tmpName, destPath);
  } catch (err) {
    if (fs.existsSync(tmpName)) fs.unlinkSync(tmpName);
    throw err;
  }
}

export function applyEdits(root, edits, createBackup = true) {
  if (!edits || edits.length === 0) return null;

  let latestDir = null;
  if (createBackup) {
    const now = new Date();
    const ts = now
      .toISOString()
      .replace(/[-:T]/g, "")
      .slice(0, 15);
    const bdir = path.join(root, BACKUP_DIRNAME, ts);
    const filesStore = path.join(bdir, "files");
    fs.mkdirSync(filesStore, { recursive: true });

    const entries = [];
    for (const ed of edits) {
      entries.push({ relPath: ed.relPath, action: ed.action });
      if (ed.action === "modify" || ed.action === "delete") {
        atomicWriteText(path.join(filesStore, ed.relPath), ed.oldContent);
      }
    }
    atomicWriteText(
      path.join(bdir, "manifest.json"),
      JSON.stringify({ timestamp: ts, entries }, null, 2)
    );
    latestDir = path.join(root, BACKUP_DIRNAME, "latest");
    fs.rmSync(latestDir, { recursive: true, force: true });
    fs.cpSync(bdir, latestDir, { recursive: true });
  }

  for (const ed of edits) {
    const target = path.join(root, ed.relPath);
    if (ed.action === "delete") {
      if (fs.existsSync(target)) fs.unlinkSync(target);
    } else {
      atomicWriteText(target, ed.newContent);
    }
  }
  return latestDir;
}

export function restoreBackup(root) {
  const absRoot = path.resolve(root);
  const latestDir = path.join(absRoot, BACKUP_DIRNAME, "latest");
  const manifestPath = path.join(latestDir, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    throw new Error("BACKUP_NOT_FOUND");
  }
  const meta = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const restored = [];
  for (const entry of meta.entries || []) {
    const target = path.join(absRoot, entry.relPath);
    const saved = path.join(latestDir, "files", entry.relPath);
    if (entry.action === "create") {
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
        const parent = path.dirname(target);
        if (parent !== absRoot && fs.existsSync(parent)) {
          try {
            if (fs.readdirSync(parent).length === 0) fs.rmdirSync(parent);
          } catch {
            // ignore
          }
        }
      }
      restored.push(`[DELETED created] ${entry.relPath}`);
    } else if (
      (entry.action === "modify" || entry.action === "delete") &&
      fs.existsSync(saved)
    ) {
      atomicWriteText(target, fs.readFileSync(saved, "utf8"));
      restored.push(`[RESTORED] ${entry.relPath}`);
    }
  }
  return restored;
}
