import readline from "node:readline";
import {
  BASE_OPTIONS,
  MODE_OPTIONS,
  SCORCHED_OPTIONS,
  compileLicense,
  resolveCompiledMetadata,
} from "./clauses.mjs";
import { t } from "./i18n.mjs";
import { inspectGitPostApply, scanRepo } from "./scanner.mjs";
import {
  applyEdits,
  formatUnifiedDiff,
  planMigration,
  restoreBackup,
} from "./patcher.mjs";
import {
  checkGhStatus,
  listGithubRepos,
  migrateGithubRepo,
} from "./gh.mjs";

const ANSI = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  rev: "\x1b[7m",
  cyan: "\x1b[36m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  magenta: "\x1b[35m",
  clear: "\x1b[2J\x1b[H",
  hideCursor: "\x1b[?25l",
  showCursor: "\x1b[?25h",
};

export function printClaudeTip(claudeInfo, lang = "en", useColor = true) {
  if (!claudeInfo) return;
  const tr = t(lang);
  const c = useColor ? ANSI : { reset: "", bold: "", cyan: "", green: "", dim: "" };
  console.log(
    `\n  ${c.cyan}${c.bold}* ${tr.claudeTipHeader(
      claudeInfo.exePath,
      claudeInfo.installMethod
    )}${c.reset}`
  );
  console.log(`    ${tr.claudeTipLead}`);
  console.log(`      ${c.green}${claudeInfo.primaryCmd}${c.reset}`);
  console.log(`    ${tr.claudeTipCleanup}`);
  console.log(`      ${c.dim}${claudeInfo.cleanupCmd}${c.reset}`);
  console.log(`    ${c.dim}${tr.claudeTipAlternatives}${c.reset}`);
}

export function formatPostApplyReport(
  root,
  spdxId,
  changedRelPaths,
  lang = "en",
  useColor = true
) {
  const tr = t(lang);
  const c = useColor
    ? ANSI
    : { reset: "", bold: "", cyan: "", green: "", yellow: "" };
  const git = inspectGitPostApply(root, changedRelPaths, spdxId);
  const lines = [];

  if (git.isGitRepo) {
    if (git.hasConflicts) {
      lines.push(
        `  ${c.yellow}${tr.gitConflictWarn(git.branch, git.conflictReason)}${c.reset}`
      );
    } else {
      const note = git.isDetached ? tr.gitDetachedNote : tr.gitCleanNote;
      lines.push(
        `  ${tr.gitBranchLabel}: ${c.cyan}${c.bold}${git.branch}${c.reset} (${note})`
      );
      lines.push(`  ${tr.gitCopyLead}`);
      for (const cmd of git.commands) {
        lines.push(`    ${c.green}${cmd}${c.reset}`);
      }
      if (!git.remote && !git.isDetached) {
        lines.push(`    ${tr.gitNoRemoteNote(git.branch)}`);
      }
    }
  } else {
    lines.push(`  ${tr.gitNotRepo}`);
  }

  lines.push(`\n  ${c.bold}${c.cyan}${tr.manifesto}${c.reset}`);
  return lines.join("\n");
}

export function printAuditHuman(audit, lang = "en") {
  const tr = t(lang);
  const useColor = Boolean(process.stdout.isTTY);
  const c = useColor
    ? ANSI
    : { reset: "", bold: "", cyan: "", green: "", yellow: "" };

  const badge = audit.isNcOrNal
    ? `${c.green}${tr.statusProtected}${c.reset}`
    : `${c.yellow}${tr.statusStandard}${c.reset}`;
  const autoMeta = resolveCompiledMetadata(
    { base: "auto", mode: "nal", scorchedEarth: "off" },
    audit.primaryLicense,
    audit.isDualLicensed
  );

  console.log(`${c.bold}=== ${tr.auditHeader}: ${audit.root} ===${c.reset} ${badge}`);
  console.log(`  ${tr.detectedLicense}    : ${c.cyan}${audit.primaryLicense}${c.reset}`);
  console.log(
    `  ${tr.recommendedTarget} : ${c.green}${autoMeta.spdxId}${c.reset} (${autoMeta.title})`
  );
  console.log(
    `  ${tr.inferredCopyright} : Copyright (c) ${audit.inferredYear} ${audit.inferredHolder}`
  );

  if (audit.licenseFiles.length > 0) {
    console.log(`  ${tr.licenseFilesLabel}       :`);
    for (const lf of audit.licenseFiles) {
      console.log(
        `    - ${lf.relPath.padEnd(22)} -> ${lf.detectedType} (© ${lf.year || "?"} ${
          lf.holder || "?"
        })`
      );
    }
  } else {
    console.log(`  ${tr.licenseFilesLabel}       : ${c.yellow}${tr.noLicenseFiles}${c.reset}`);
  }

  if (audit.manifests.length > 0) {
    console.log(`  ${tr.manifestsLabel}:`);
    for (const mf of audit.manifests) {
      const flags = [];
      if (mf.hasOsiClassifier) flags.push("OSI-Classifier");
      if (mf.isCargoWorkspaceRoot) flags.push("Cargo-Workspace");
      if (mf.usesCargoWorkspaceInheritance) flags.push("Workspace-Inherited");
      const flagStr = flags.length > 0 ? ` [${flags.join(", ")}]` : "";
      console.log(
        `    - ${mf.relPath.padEnd(24)} (${mf.kind}) -> ${
          mf.currentLicense || tr.undeclared
        }${flagStr}`
      );
    }
  }

  const assets = [];
  if (audit.readmes.length > 0) assets.push(`README(${audit.readmes.join(", ")})`);
  if (audit.spdxHeaderFiles.length > 0) {
    assets.push(tr.spdxHeadersCount(audit.spdxHeaderFiles.length));
  }
  if (audit.hasRobotsTxt) assets.push("robots.txt");
  if (audit.hasTdmrepJson) assets.push(".well-known/tdmrep.json");
  if (audit.hasBackup) assets.push(tr.backupAvailable);
  if (assets.length > 0) {
    console.log(`  ${tr.associatedAssets}   : ${assets.join(", ")}`);
  }

  for (const wkey of audit.warningKeys) {
    console.log(`  ${c.yellow}! ${tr[wkey]}${c.reset}`);
  }

  if (audit.claudeInPath) {
    printClaudeTip(audit.claudeInPath, lang, useColor);
  }
}

/**
 * Low-level single-keypress reader & line editor using Node's built-in readline.
 */
function createKeyController() {
  readline.emitKeypressEvents(process.stdin);
  const canRaw = Boolean(process.stdin.isTTY && process.stdin.setRawMode);
  if (canRaw) process.stdin.setRawMode(true);
  process.stdin.resume();

  function waitKey() {
    return new Promise((resolve) => {
      const onKey = (str, key) => {
        process.stdin.removeListener("keypress", onKey);
        if (key && key.ctrl && key.name === "c") {
          cleanup();
          process.exit(130);
        }
        resolve({ str: str || "", key: key || {} });
      };
      process.stdin.once("keypress", onKey);
    });
  }

  async function askLine(promptText, initial = "") {
    if (canRaw) process.stdin.setRawMode(false);
    process.stdout.write(ANSI.showCursor);
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    const answer = await new Promise((resolve) => {
      rl.question(`${promptText}`, (ans) => {
        rl.close();
        resolve(ans);
      });
      if (initial) rl.write(initial);
    });
    if (canRaw) process.stdin.setRawMode(true);
    process.stdin.resume();
    return answer;
  }

  function cleanup() {
    if (canRaw) {
      try {
        process.stdin.setRawMode(false);
      } catch {
        // ignore
      }
    }
    process.stdout.write(ANSI.showCursor);
    process.stdin.pause();
  }

  return { waitKey, askLine, cleanup, canRaw };
}

async function showScrollablePager(kc, title, bodyText, lang) {
  const tr = t(lang);
  const lines = bodyText.replace(/\r\n/g, "\n").split("\n");
  let offset = 0;

  while (true) {
    const rows = Math.max(12, (process.stdout.rows || 28) - 4);
    const maxOffset = Math.max(0, lines.length - rows);
    offset = Math.max(0, Math.min(offset, maxOffset));

    process.stdout.write(ANSI.clear + ANSI.hideCursor);
    process.stdout.write(
      `${ANSI.rev}${ANSI.bold} ${title} (${offset + 1}-${Math.min(
        lines.length,
        offset + rows
      )}/${lines.length}) ${ANSI.reset}\n`
    );
    for (let i = 0; i < rows; i++) {
      const line = lines[offset + i];
      if (line === undefined) break;
      process.stdout.write(`${line}\n`);
    }
    process.stdout.write(
      `\n${ANSI.cyan}[↑/↓/PgUp/PgDn] Scroll   [q / Esc / Enter] ${tr.pressQReturn}${ANSI.reset}`
    );

    const { str, key } = await kc.waitKey();
    if (key.name === "up" || str === "k") offset -= 1;
    else if (key.name === "down" || str === "j") offset += 1;
    else if (key.name === "pageup" || str === "K") offset -= Math.floor(rows / 2);
    else if (key.name === "pagedown" || str === "J" || str === " ") {
      offset += Math.floor(rows / 2);
    } else if (
      str === "q" ||
      str === "Q" ||
      key.name === "escape" ||
      key.name === "return"
    ) {
      return;
    }
  }
}

/**
 * Advanced Interactive License Selector & Watertight Clause Builder TUI.
 */
export async function runAdvancedSelectorTui(repoPath, initialLang = "en", sharedOpts = null) {
  let lang = initialLang;
  let audit = scanRepo(repoPath, lang);
  const opts = sharedOpts || {
    base: "auto",
    mode: "nal",
    scorchedEarth: "off",
    antiCircumvention: true,
    safeHarbor: true,
    holder: audit.inferredHolder,
    year: audit.inferredYear,
    extraExcluded: "",
    updateLicense: true,
    updateManifests: true,
    updateReadme: audit.readmes.length > 0,
    writeRobots: audit.hasRobotsTxt,
    writeTdmrep: audit.hasTdmrepJson,
    updateSpdxHeaders: audit.spdxHeaderFiles.length > 0,
    createBackup: true,
  };

  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    // Non-TTY clean fallback: apply auto/configured settings only when explicitly requested
    printAuditHuman(audit, lang);
    return 0;
  }

  const kc = createKeyController();
  let cursor = 0;
  let flashMsg = "";

  function cycle(arr, current, delta) {
    const idx = arr.indexOf(current);
    const next = (idx + delta + arr.length) % arr.length;
    return arr[next];
  }

  try {
    while (true) {
      const tr = t(lang);
      const { meta, edits, compiledText } = planMigration(audit, opts);

      const rows = [
        {
          id: "base",
          label: tr.rowBase,
          val: `< ${opts.base.toUpperCase()} >`,
          desc: tr.baseDesc[opts.base],
        },
        {
          id: "mode",
          label: tr.rowMode,
          val: `< ${opts.mode.toUpperCase()} >`,
          desc: tr.modeDesc[opts.mode],
        },
        {
          id: "scorched",
          label: tr.rowScorched,
          val: `< ${opts.scorchedEarth.toUpperCase()} >`,
          desc: tr.scorchedDesc[opts.scorchedEarth],
        },
        {
          id: "antiCirc",
          label: tr.rowAntiCirc,
          val: opts.antiCircumvention ? tr.on : tr.off,
          desc: "",
        },
        {
          id: "safeHarbor",
          label: tr.rowSafeHarbor,
          val: opts.mode === "non-ai" ? `${tr.off} (N/A in Strict Non-AI)` : opts.safeHarbor ? tr.on : tr.off,
          desc: "",
        },
        {
          id: "holder",
          label: tr.rowHolder,
          val: opts.holder,
          desc: "",
        },
        {
          id: "year",
          label: tr.rowYear,
          val: opts.year,
          desc: "",
        },
        {
          id: "extra",
          label: tr.rowExtra,
          val: opts.extraExcluded || tr.noneDefault,
          desc: "",
        },
        {
          id: "manifests",
          label: tr.rowManifests,
          val: opts.updateManifests ? tr.on : tr.off,
          desc: "",
        },
        {
          id: "webTdm",
          label: tr.rowWebTdm,
          val: opts.writeRobots && opts.writeTdmrep ? tr.on : tr.off,
          desc: "",
        },
        {
          id: "headers",
          label: tr.rowHeaders,
          val: opts.updateSpdxHeaders ? tr.on : tr.off,
          desc: "",
        },
        {
          id: "apply",
          label: tr.rowApplyBtn,
          val: `(${edits.length} files -> ${meta.spdxId})`,
          desc: "",
        },
      ];

      process.stdout.write(ANSI.clear + ANSI.hideCursor);
      process.stdout.write(
        `${ANSI.rev}${ANSI.bold} ${tr.advHeader} | ${audit.root} ${ANSI.reset}\n`
      );
      process.stdout.write(
        ` ${tr.detectedLicense}: ${ANSI.cyan}${audit.primaryLicense}${ANSI.reset}   ` +
          `${tr.compiledSpdx}: ${ANSI.green}${ANSI.bold}${meta.spdxId}${ANSI.reset}\n`
      );
      process.stdout.write(` ${ANSI.dim}${meta.title}${ANSI.reset}\n\n`);

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const sel = i === cursor;
        const ptr = sel ? `${ANSI.cyan}${ANSI.bold}▸${ANSI.reset}` : " ";
        const lineStyle = sel ? `${ANSI.rev}${ANSI.bold}` : "";
        const valColor =
          r.id === "scorched" && opts.scorchedEarth !== "off"
            ? ANSI.magenta
            : ANSI.green;
        process.stdout.write(
          ` ${ptr} ${lineStyle} ${r.label.padEnd(43)} ${
            sel ? "" : valColor
          }${r.val} ${ANSI.reset}\n`
        );
        if (sel && r.desc) {
          process.stdout.write(`      ${ANSI.cyan}↳ ${r.desc}${ANSI.reset}\n`);
        }
      }

      if (audit.claudeInPath) {
        process.stdout.write(
          `\n ${ANSI.yellow}* ${tr.claudeTipHeader(
            audit.claudeInPath.exePath,
            audit.claudeInPath.installMethod
          )}${ANSI.reset}\n` +
            `   ${ANSI.dim}Uninstall: ${audit.claudeInPath.primaryCmd}${ANSI.reset}\n`
        );
      }

      if (flashMsg) {
        process.stdout.write(`\n ${ANSI.green}${ANSI.bold}${flashMsg}${ANSI.reset}\n`);
      }

      process.stdout.write(`\n${ANSI.rev} ${tr.advKeys} ${ANSI.reset}`);

      const { str, key } = await kc.waitKey();
      flashMsg = "";
      const activeId = rows[cursor].id;

      if (str === "q" || str === "Q" || key.name === "escape") {
        if (sharedOpts) return opts;
        kc.cleanup();
        console.log(`\n${tr.cancelled}`);
        return 0;
      } else if (key.name === "up" || str === "k") {
        cursor = (cursor - 1 + rows.length) % rows.length;
      } else if (key.name === "down" || str === "j") {
        cursor = (cursor + 1) % rows.length;
      } else if (str === "l" || str === "L") {
        lang = lang === "en" ? "zh" : "en";
        audit = scanRepo(repoPath, lang);
      } else if (str === "d" || str === "D") {
        await showScrollablePager(
          kc,
          `Unified Diff (${edits.length} files)`,
          formatUnifiedDiff(edits, true),
          lang
        );
      } else if (str === "p" || str === "P") {
        await showScrollablePager(kc, meta.title, compiledText, lang);
      } else if (key.name === "left" || key.name === "right" || str === " ") {
        const delta = key.name === "left" ? -1 : 1;
        if (activeId === "base") opts.base = cycle(BASE_OPTIONS, opts.base, delta);
        else if (activeId === "mode") opts.mode = cycle(MODE_OPTIONS, opts.mode, delta);
        else if (activeId === "scorched") {
          opts.scorchedEarth = cycle(SCORCHED_OPTIONS, opts.scorchedEarth, delta);
        } else if (activeId === "antiCirc") {
          opts.antiCircumvention = !opts.antiCircumvention;
        } else if (activeId === "safeHarbor") {
          opts.safeHarbor = !opts.safeHarbor;
        } else if (activeId === "manifests") {
          opts.updateManifests = !opts.updateManifests;
          opts.updateReadme = opts.updateManifests;
        } else if (activeId === "webTdm") {
          const next = !(opts.writeRobots && opts.writeTdmrep);
          opts.writeRobots = next;
          opts.writeTdmrep = next;
        } else if (activeId === "headers") {
          opts.updateSpdxHeaders = !opts.updateSpdxHeaders;
        }
      } else if (str === "e" || str === "E" || key.name === "return") {
        if (activeId === "holder") {
          process.stdout.write("\n\n");
          const v = await kc.askLine(`${tr.rowHolder}: `, opts.holder);
          if (v.trim()) opts.holder = v.trim();
        } else if (activeId === "year") {
          process.stdout.write("\n\n");
          const v = await kc.askLine(`${tr.rowYear}: `, opts.year);
          if (v.trim()) opts.year = v.trim();
        } else if (activeId === "extra") {
          process.stdout.write("\n\n");
          const v = await kc.askLine(
            `${tr.rowExtra} (semicolon-separated): `,
            opts.extraExcluded
          );
          opts.extraExcluded = v.trim();
        } else if (activeId === "apply") {
          if (sharedOpts) {
            kc.cleanup();
            return opts;
          }
          kc.cleanup();
          process.stdout.write(ANSI.clear);
          if (edits.length === 0) {
            console.log(tr.skippedUpToDate(audit.root, meta.spdxId));
            return 0;
          }
          applyEdits(audit.root, edits, opts.createBackup);
          console.log(tr.appliedOk(audit.root, edits.length, meta.spdxId));
          if (audit.claudeInPath) printClaudeTip(audit.claudeInPath, lang, true);
          console.log(
            formatPostApplyReport(
              audit.root,
              meta.spdxId,
              edits.map((e) => e.relPath),
              lang,
              true
            )
          );
          return 0;
        } else if (activeId === "base") {
          opts.base = cycle(BASE_OPTIONS, opts.base, 1);
        } else if (activeId === "mode") {
          opts.mode = cycle(MODE_OPTIONS, opts.mode, 1);
        } else if (activeId === "scorched") {
          opts.scorchedEarth = cycle(SCORCHED_OPTIONS, opts.scorchedEarth, 1);
        }
      } else if (str === "a" || str === "A") {
        if (sharedOpts) {
          kc.cleanup();
          return opts;
        }
        kc.cleanup();
        process.stdout.write(ANSI.clear);
        if (edits.length === 0) {
          console.log(tr.skippedUpToDate(audit.root, meta.spdxId));
          return 0;
        }
        applyEdits(audit.root, edits, opts.createBackup);
        console.log(tr.appliedOk(audit.root, edits.length, meta.spdxId));
        if (audit.claudeInPath) printClaudeTip(audit.claudeInPath, lang, true);
        console.log(
          formatPostApplyReport(
            audit.root,
            meta.spdxId,
            edits.map((e) => e.relPath),
            lang,
            true
          )
        );
        return 0;
      } else if (str === "u" || str === "U") {
        try {
          const res = restoreBackup(audit.root);
          audit = scanRepo(repoPath, lang);
          flashMsg = tr.restoredOk(res.length);
        } catch {
          flashMsg = tr.restoreMissing;
        }
      }
    }
  } finally {
    kc.cleanup();
  }
}

/**
 * Interactive GitHub Multi-Repository Scanner & Batch Switcher (`npx nclic gh`).
 */
export async function runGithubSelectorTui(ghOpts = {}, initialLang = "en") {
  let lang = initialLang;
  const status = checkGhStatus();
  if (!status.installed || !status.authenticated) {
    console.error(lang === "zh" ? status.messageZh : status.message);
    return 1;
  }

  const repos = listGithubRepos(ghOpts);
  if (repos.length === 0) {
    console.log(
      lang === "zh"
        ? "未在当前 GitHub 账号下找到符合条件的仓库。"
        : "No matching GitHub repositories found."
    );
    return 0;
  }

  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    for (const r of repos) {
      const badge = r.isProtected ? "[Protected]" : "[Standard]";
      console.log(
        `${r.nameWithOwner.padEnd(36)} ${r.visibility.padEnd(8)} ${r.detectedLicense.padEnd(
          28
        )} ${badge}`
      );
    }
    return 0;
  }

  const selected = new Set();
  let cursor = 0;
  let usePr = Boolean(ghOpts.usePr);
  const migConfig = {
    base: "auto",
    mode: "nal",
    scorchedEarth: "off",
    antiCircumvention: true,
    safeHarbor: true,
    extraExcluded: "",
    updateLicense: true,
    updateManifests: true,
    updateReadme: true,
    writeRobots: false,
    writeTdmrep: false,
    updateSpdxHeaders: false,
  };

  let kc = createKeyController();
  try {
    while (true) {
      const isZh = lang === "zh";
      const previewMeta = resolveCompiledMetadata(migConfig, "MIT", false);
      const maxRows = Math.max(8, (process.stdout.rows || 26) - 10);
      const start = Math.max(
        0,
        Math.min(cursor - maxRows + 1, repos.length - maxRows)
      );

      process.stdout.write(ANSI.clear + ANSI.hideCursor);
      process.stdout.write(
        `${ANSI.rev}${ANSI.bold} ${
          isZh
            ? "nclic GitHub 仓库协议扫描与批量切换器 (gh CLI)"
            : "nclic GitHub Repository License Scanner & Batch Switcher (gh CLI)"
        } ${ANSI.reset}\n`
      );
      process.stdout.write(
        ` ${isZh ? "目标策略" : "Target Policy"}: ${ANSI.green}${ANSI.bold}${
          migConfig.base === "auto" ? "Auto-Match -> " : ""
        }${previewMeta.spdxId}${ANSI.reset}   ` +
          `${isZh ? "推送模式" : "Delivery Mode"}: ${ANSI.cyan}${
            usePr
              ? isZh
                ? "创建 Pull Request (--pr)"
                : "Open Pull Request (--pr)"
              : isZh
              ? "直接推送默认分支 (受保护自动转 PR)"
              : "Direct Push (auto-PR if branch protected)"
          }${ANSI.reset}\n`
      );
      process.stdout.write(
        ` ${isZh ? "已选仓库" : "Selected"}: ${ANSI.bold}${selected.size}/${
          repos.length
        }${ANSI.reset}\n\n`
      );

      for (let i = start; i < Math.min(repos.length, start + maxRows); i++) {
        const r = repos[i];
        const isCur = i === cursor;
        const mark = selected.has(r.nameWithOwner)
          ? `${ANSI.green}[x]${ANSI.reset}`
          : "[ ]";
        const ptr = isCur ? `${ANSI.cyan}▸${ANSI.reset}` : " ";
        const licColor = r.isProtected ? ANSI.green : ANSI.yellow;
        const rowStyle = isCur ? ANSI.rev : "";
        process.stdout.write(
          ` ${ptr} ${mark} ${rowStyle}${r.nameWithOwner.padEnd(34)} ${r.visibility.padEnd(
            8
          )} ${isCur ? "" : licColor}${r.detectedLicense.padEnd(26)}${ANSI.reset} ${
            ANSI.dim
          }(${r.defaultBranch})${ANSI.reset}\n`
        );
      }

      const keyHelp = isZh
        ? "↑↓/jk:移动  Space:勾选  a:全选未保护公开库  p:切换直推/PR  c:定制协议&破釜沉舟  l:EN  Enter:执行迁移  q:退出"
        : "↑↓/jk:Move  Space:Select  a:Select All Unprotected Public  p:Toggle Push/PR  c:Customize Clauses  l:中文  Enter:Execute  q:Quit";
      process.stdout.write(`\n${ANSI.rev} ${keyHelp} ${ANSI.reset}`);

      const { str, key } = await kc.waitKey();
      if (str === "q" || str === "Q" || key.name === "escape") {
        kc.cleanup();
        return 0;
      } else if (key.name === "up" || str === "k") {
        cursor = (cursor - 1 + repos.length) % repos.length;
      } else if (key.name === "down" || str === "j") {
        cursor = (cursor + 1) % repos.length;
      } else if (str === " ") {
        const id = repos[cursor].nameWithOwner;
        if (selected.has(id)) selected.delete(id);
        else selected.add(id);
      } else if (str === "a" || str === "A") {
        const candidates = repos.filter(
          (r) => !r.isProtected && r.visibility === "PUBLIC"
        );
        const allPicked =
          candidates.length > 0 &&
          candidates.every((r) => selected.has(r.nameWithOwner));
        for (const r of candidates) {
          if (allPicked) selected.delete(r.nameWithOwner);
          else selected.add(r.nameWithOwner);
        }
      } else if (str === "p" || str === "P") {
        usePr = !usePr;
      } else if (str === "l" || str === "L") {
        lang = lang === "en" ? "zh" : "en";
      } else if (str === "c" || str === "C") {
        kc.cleanup();
        await runAdvancedSelectorTui(process.cwd(), lang, migConfig);
        kc = createKeyController();
      } else if (key.name === "return" || str === "x" || str === "X") {
        if (selected.size === 0) {
          // If nothing checked yet, toggle current row or prompt
          selected.add(repos[cursor].nameWithOwner);
        }
        kc.cleanup();
        process.stdout.write(ANSI.clear);
        const targets = repos.filter((r) => selected.has(r.nameWithOwner));
        for (const r of targets) {
          process.stdout.write(
            `${ANSI.cyan}[gh] Migrating ${r.nameWithOwner}...${ANSI.reset}\n`
          );
          const res = migrateGithubRepo(r, {
            ...migConfig,
            usePr,
            lang,
          });
          const color =
            res.status === "pushed" || res.status === "pr-created"
              ? ANSI.green
              : res.status === "skipped"
              ? ANSI.yellow
              : ANSI.red;
          console.log(`  ${color}[${res.status.toUpperCase()}] ${res.repo}: ${res.message}${ANSI.reset}`);
        }
        console.log(`\n${ANSI.bold}${ANSI.cyan}${t(lang).manifesto}${ANSI.reset}`);
        return 0;
      }
    }
  } finally {
    kc.cleanup();
  }
}

/**
 * Default Express 1-Step Mode (`npx nclic`):
 * Automatically matches the current repo's license to its NAL upgrade,
 * offering 1-key instant upgrade OR jumping into the Advanced Clause Selector / GitHub Scanner.
 */
export async function runExpressTui(repoPath, initialLang = "en") {
  let lang = initialLang;

  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    const audit = scanRepo(repoPath, lang);
    printAuditHuman(audit, lang);
    return 0;
  }

  let kc = createKeyController();
  try {
    while (true) {
      const tr = t(lang);
      const audit = scanRepo(repoPath, lang);
      const autoOpts = {
        base: "auto",
        mode: "nal",
        scorchedEarth: "off",
        antiCircumvention: true,
        safeHarbor: true,
        holder: audit.inferredHolder,
        year: audit.inferredYear,
        updateLicense: true,
        updateManifests: true,
        updateReadme: audit.readmes.length > 0,
        writeRobots: audit.hasRobotsTxt,
        writeTdmrep: audit.hasTdmrepJson,
        updateSpdxHeaders: audit.spdxHeaderFiles.length > 0,
        createBackup: true,
      };
      const { meta, edits } = planMigration(audit, autoOpts);

      process.stdout.write(ANSI.clear + ANSI.hideCursor);
      printAuditHuman(audit, lang);

      console.log(`\n${ANSI.bold}--- ${tr.expressHeader} ---${ANSI.reset}`);
      if (edits.length === 0) {
        console.log(`  ${ANSI.green}${tr.expressAlreadyUpToDate}${ANSI.reset}`);
      } else {
        console.log(
          `  ${tr.expressPlannedFiles(edits.length)}: ${edits
            .map((e) => `${e.relPath} (${e.action})`)
            .join(", ")}`
        );
      }

      const ghHint = lang === "zh" ? "   [g] GitHub批量切换(gh)" : "   [g] GitHub Repos (gh)";
      console.log(`\n${ANSI.rev} ${tr.expressPrompt}${ghHint} ${ANSI.reset}`);

      const { str, key } = await kc.waitKey();
      if (str === "q" || str === "Q" || key.name === "escape") {
        kc.cleanup();
        console.log(`\n${tr.cancelled}`);
        return 0;
      } else if (str === "l" || str === "L") {
        lang = lang === "en" ? "zh" : "en";
      } else if (str === "d" || str === "D") {
        await showScrollablePager(
          kc,
          `Unified Diff (${edits.length} files)`,
          formatUnifiedDiff(edits, true),
          lang
        );
      } else if (str === "c" || str === "C") {
        kc.cleanup();
        return await runAdvancedSelectorTui(repoPath, lang);
      } else if (str === "g" || str === "G") {
        kc.cleanup();
        return await runGithubSelectorTui({}, lang);
      } else if (str === "u" || str === "U") {
        try {
          const res = restoreBackup(audit.root);
          kc.cleanup();
          console.log(`\n${tr.restoredOk(res.length)}`);
          return 0;
        } catch {
          // stay in loop
        }
      } else if (key.name === "return" || str === "y" || str === "Y") {
        kc.cleanup();
        process.stdout.write("\n");
        if (edits.length === 0) {
          console.log(tr.skippedUpToDate(audit.root, meta.spdxId));
          return 0;
        }
        applyEdits(audit.root, edits, true);
        console.log(tr.appliedOk(audit.root, edits.length, meta.spdxId));
        console.log(
          formatPostApplyReport(
            audit.root,
            meta.spdxId,
            edits.map((e) => e.relPath),
            lang,
            true
          )
        );
        return 0;
      }
    }
  } finally {
    kc.cleanup();
  }
}
