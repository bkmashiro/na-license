import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { t } from "./i18n.mjs";

export const BACKUP_DIRNAME = ".nclic-backup";

export const LICENSE_FILENAMES = [
  "LICENSE",
  "LICENSE.txt",
  "LICENSE.md",
  "LICENCE",
  "LICENCE.txt",
  "LICENCE.md",
  "COPYING",
  "COPYING.txt",
  "LICENSE-MIT",
  "LICENSE-MIT.txt",
  "LICENSE-MIT.md",
  "LICENSE-APACHE",
  "LICENSE-APACHE.txt",
  "LICENSE-APACHE.md",
  "LICENSE-NAL-ADDENDUM",
];

export const README_FILENAMES = [
  "README.md",
  "readme.md",
  "README.zh-CN.md",
  "README_zh.md",
  "README_CN.md",
];

export const SOURCE_EXTENSIONS = new Set([
  ".py",
  ".sh",
  ".rb",
  ".rs",
  ".go",
  ".js",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".jsx",
  ".c",
  ".cc",
  ".cpp",
  ".h",
  ".hpp",
  ".java",
  ".kt",
  ".swift",
]);

export const SKIP_DIRS = new Set([
  ".git",
  ".hg",
  ".svn",
  BACKUP_DIRNAME,
  "node_modules",
  "target",
  "dist",
  "build",
  "vendor",
  "third_party",
  "3rdparty",
  "external",
  ".venv",
  "venv",
  "__pycache__",
]);

function shellQuote(arg) {
  if (/^[A-Za-z0-9_./:-]+$/.test(arg)) return arg;
  return `'${arg.replace(/'/g, `'\\''`)}'`;
}

export function runGit(root, args) {
  const res = spawnSync("git", ["-C", root, ...args], {
    encoding: "utf8",
    timeout: 3000,
  });
  return {
    code: res.status ?? 1,
    stdout: (res.stdout || "").trim(),
  };
}

/**
 * Cross-platform `which` lookup for `claude` in PATH + friendly uninstall commands.
 */
export function detectClaudeInPath() {
  const pathEnv = process.env.PATH || "";
  if (!pathEnv) return null;
  const isWin = process.platform === "win32";
  const exts = isWin
    ? (process.env.PATHEXT || ".EXE;.CMD;.BAT;.PS1").split(";")
    : [""];

  let foundExe = null;
  for (const dir of pathEnv.split(path.delimiter)) {
    if (!dir) continue;
    for (const ext of exts) {
      const candidate = path.join(dir, `claude${ext}`);
      try {
        const st = fs.statSync(candidate);
        if (st.isFile()) {
          if (!isWin) {
            fs.accessSync(candidate, fs.constants.X_OK);
          }
          foundExe = candidate;
          break;
        }
      } catch {
        // continue scanning PATH
      }
    }
    if (foundExe) break;
  }

  if (!foundExe) return null;

  let realPath = foundExe;
  try {
    realPath = fs.realpathSync(foundExe);
  } catch {
    // ignore broken symlink targets
  }

  const probe = `${foundExe} ${realPath}`.toLowerCase();
  let installMethod = "Native Installer / Standalone Binary";
  let primaryCmd = `rm -f ${shellQuote(foundExe)} && rm -rf ~/.claude/local ~/.local/share/claude`;

  if (
    probe.includes("/homebrew/") ||
    probe.includes("/cellar/") ||
    probe.includes("/caskroom/") ||
    probe.includes("/linuxbrew/")
  ) {
    installMethod = "Homebrew";
    primaryCmd = "brew uninstall --cask claude-code || brew uninstall claude-code";
  } else if (probe.includes("pnpm")) {
    installMethod = "pnpm Global";
    primaryCmd = "pnpm remove -g @anthropic-ai/claude-code";
  } else if (probe.includes(".bun") || probe.includes("/bun/")) {
    installMethod = "Bun Global";
    primaryCmd = "bun remove -g @anthropic-ai/claude-code";
  } else if (probe.includes("yarn")) {
    installMethod = "Yarn Global";
    primaryCmd = "yarn global remove @anthropic-ai/claude-code";
  } else if (
    probe.includes("node_modules") ||
    probe.includes(".nvm") ||
    probe.includes("fnm") ||
    probe.includes("volta") ||
    probe.includes("/npm/")
  ) {
    installMethod = "npm Global";
    primaryCmd = "npm uninstall -g @anthropic-ai/claude-code";
  } else if (
    isWin ||
    probe.includes("winget") ||
    probe.includes("\\appdata\\") ||
    probe.endsWith(".cmd") ||
    probe.endsWith(".exe")
  ) {
    installMethod = "Windows (WinGet / npm)";
    primaryCmd = "winget uninstall Anthropic.ClaudeCode";
  }

  return {
    exePath: foundExe,
    realPath,
    installMethod,
    primaryCmd,
    cleanupCmd: isWin
      ? 'Remove-Item -Recurse -Force "$HOME\\.claude", "$HOME\\.claude.json"'
      : "rm -rf ~/.claude ~/.claude.json",
  };
}

/**
 * Inspect Git repository branch, remote, and active merge/rebase conflicts after migration.
 */
export function inspectGitPostApply(root, changedRelPaths, spdxId) {
  const inside = runGit(root, ["rev-parse", "--is-inside-work-tree"]);
  if (inside.code !== 0 || inside.stdout !== "true") {
    return { isGitRepo: false };
  }

  const brRes = runGit(root, ["symbolic-ref", "--short", "-q", "HEAD"]);
  let isDetached = false;
  let branch = brRes.stdout;
  if (brRes.code !== 0 || !branch) {
    isDetached = true;
    const sha = runGit(root, ["rev-parse", "--short", "HEAD"]).stdout || "unknown";
    branch = `HEAD (detached at ${sha})`;
  }

  let conflictReason = "";
  const gitDirRes = runGit(root, ["rev-parse", "--git-dir"]);
  if (gitDirRes.code === 0 && gitDirRes.stdout) {
    const gitDir = path.resolve(root, gitDirRes.stdout);
    const sentinels = [
      ["MERGE_HEAD", "in-progress git merge / 正在进行的 git merge"],
      ["rebase-merge", "in-progress git rebase / 正在进行的 git rebase"],
      ["rebase-apply", "in-progress git rebase / 正在进行的 git rebase"],
      ["CHERRY_PICK_HEAD", "in-progress cherry-pick"],
      ["REVERT_HEAD", "in-progress git revert"],
    ];
    for (const [fname, label] of sentinels) {
      if (fs.existsSync(path.join(gitDir, fname))) {
        conflictReason = label;
        break;
      }
    }
  }

  const stRes = runGit(root, ["status", "--porcelain"]);
  if (stRes.code === 0 && stRes.stdout) {
    const conflictCodes = ["UU ", "AA ", "DD ", "AU ", "UA ", "DU ", "UD "];
    const conflicted = stRes.stdout
      .split(/\r?\n/)
      .filter((l) => conflictCodes.some((p) => l.startsWith(p)))
      .map((l) => l.slice(3));
    if (conflicted.length > 0) {
      conflictReason = `unmerged conflict files (${conflicted.slice(0, 3).join(", ")})`;
    }
  }

  if (conflictReason) {
    return {
      isGitRepo: true,
      branch,
      isDetached,
      hasConflicts: true,
      conflictReason,
      commands: [],
    };
  }

  const upRes = runGit(root, [
    "rev-parse",
    "--abbrev-ref",
    "--symbolic-full-name",
    "@{u}",
  ]);
  const hasUpstream = upRes.code === 0 && Boolean(upRes.stdout);
  let remote = "";
  if (hasUpstream && upRes.stdout.includes("/")) {
    remote = upRes.stdout.split("/")[0];
  } else {
    if (!isDetached) {
      const cfgRem = runGit(root, ["config", "--get", `branch.${branch}.remote`]);
      if (cfgRem.code === 0 && cfgRem.stdout) remote = cfgRem.stdout;
    }
    if (!remote) {
      const remList = runGit(root, ["remote"]);
      if (remList.code === 0 && remList.stdout) {
        const rems = remList.stdout
          .split(/\r?\n/)
          .map((r) => r.trim())
          .filter(Boolean);
        remote = rems.includes("origin") ? "origin" : rems[0] || "";
      }
    }
  }

  const uniquePaths = [...new Set(changedRelPaths)];
  const quotedPaths =
    uniquePaths.length > 0
      ? uniquePaths.map((p) => shellQuote(p)).join(" ")
      : "LICENSE";

  const commands = [
    `git add -A -- ${quotedPaths}`,
    `git commit -m "chore(license): switch license to ${spdxId}"`,
  ];
  if (!isDetached && remote) {
    commands.push(
      hasUpstream
        ? `git push ${shellQuote(remote)} ${shellQuote(branch)}`
        : `git push -u ${shellQuote(remote)} ${shellQuote(branch)}`
    );
  }

  return {
    isGitRepo: true,
    branch,
    isDetached,
    hasConflicts: false,
    remote,
    hasUpstream,
    commands,
  };
}

export function detectLicenseText(text) {
  const spdxMatch = text.match(/SPDX-License-Identifier:\s*([A-Za-z0-9.\-+]+)/);
  const spdxHint = spdxMatch ? spdxMatch[1] : null;
  const low = text.toLowerCase();

  if (spdxHint && spdxHint.startsWith("LicenseRef-")) {
    return { detectedType: spdxHint.replace(/^LicenseRef-/, ""), spdxHint };
  }
  if (low.includes("no anthropicpbc-like")) {
    return { detectedType: "MITNAL-1.0", spdxHint: "LicenseRef-MITNAL-1.0" };
  }
  if (low.includes("mit + no claude license")) {
    return { detectedType: "MITNC-1.0", spdxHint: "LicenseRef-MITNC-1.0" };
  }
  if (
    low.includes("mit non-ai license") ||
    low.includes("categorical prohibition of machine-learning")
  ) {
    return { detectedType: "NON-AI-1.0", spdxHint: "LicenseRef-NonAI-1.0" };
  }
  if (low.includes("polyform noncommercial")) {
    return {
      detectedType: "PolyForm-Noncommercial-1.0.0",
      spdxHint: "PolyForm-Noncommercial-1.0.0",
    };
  }
  if (low.includes("commons clause") && low.includes("license condition")) {
    return { detectedType: "Commons-Clause", spdxHint: "LicenseRef-Commons-Clause" };
  }
  if (low.includes("gnu affero general public license")) {
    return { detectedType: "AGPL-3.0", spdxHint: "AGPL-3.0-or-later" };
  }
  if (low.includes("gnu general public license")) {
    return {
      detectedType: low.includes("version 3") ? "GPL-3.0" : "GPL-2.0",
      spdxHint: low.includes("version 3") ? "GPL-3.0-or-later" : "GPL-2.0-or-later",
    };
  }
  if (low.includes("gnu lesser general public license")) {
    return { detectedType: "LGPL-3.0", spdxHint: "LGPL-3.0-or-later" };
  }
  if (low.includes("mozilla public license") && low.includes("2.0")) {
    return { detectedType: "MPL-2.0", spdxHint: "MPL-2.0" };
  }
  if (low.includes("apache license") && low.includes("version 2.0")) {
    return { detectedType: "Apache-2.0", spdxHint: "Apache-2.0" };
  }
  if (
    low.includes("permission is hereby granted, free of charge") &&
    low.includes("without restriction")
  ) {
    return { detectedType: "MIT", spdxHint: "MIT" };
  }
  if (low.includes("redistribution and use in source and binary forms")) {
    const is3 =
      low.includes("neither the name of") ||
      low.includes("nor the names of its contributors");
    return {
      detectedType: is3 ? "BSD-3-Clause" : "BSD-2-Clause",
      spdxHint: is3 ? "BSD-3-Clause" : "BSD-2-Clause",
    };
  }
  if (
    low.includes(
      "permission to use, copy, modify, and/or distribute this software for any purpose"
    )
  ) {
    return { detectedType: "ISC", spdxHint: "ISC" };
  }
  if (low.includes("dedicate any and all copyright interest")) {
    return { detectedType: "Unlicense", spdxHint: "Unlicense" };
  }
  if (low.includes("cc0 1.0")) {
    return { detectedType: "CC0-1.0", spdxHint: "CC0-1.0" };
  }
  return { detectedType: spdxHint || "Custom/Unknown", spdxHint };
}

export function extractCopyrightInfo(text) {
  const re =
    /(?:Required Notice:\s*)?Copyright\s*(?:\([cC]\)|©)?\s*(\d{4}(?:\s*[-–,]\s*\d{4})*)\s*[,\s]+([^\r\n]+)/gi;
  const matches = [...text.matchAll(re)];
  if (matches.length === 0) {
    return { year: null, holder: null, hasMultiple: false };
  }
  const year = matches[0][1].trim();
  const holder = matches[0][2].trim().replace(/\.$/, "");
  const holders = new Set(
    matches.map((m) => m[2].trim().replace(/\.$/, "").toLowerCase())
  );
  return { year, holder, hasMultiple: holders.size > 1 };
}

function parseTomlSectionLicense(text, sectionNames) {
  const targets = new Set(sectionNames);
  let inTarget = false;
  let licVal = null;
  let usesWs = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const stripped = rawLine.trim();
    if (!stripped || stripped.startsWith("#")) continue;
    if (stripped.startsWith("[") && stripped.endsWith("]")) {
      const sec = stripped.slice(1, -1).trim();
      inTarget = targets.has(sec);
      continue;
    }
    if (!inTarget) continue;
    if (/^license(?:-file)?\.workspace\s*=\s*true\b/.test(stripped)) {
      usesWs = true;
      licVal = licVal || "workspace=true";
      continue;
    }
    const mFile = stripped.match(/^license-file\s*=\s*["']([^"']+)["']/);
    if (mFile) {
      licVal = `file:${mFile[1]}`;
      continue;
    }
    const mStr = stripped.match(/^license\s*=\s*["']([^"']+)["']/);
    if (mStr) {
      licVal = mStr[1];
      continue;
    }
    const mTbl = stripped.match(/^license\s*=\s*\{(.+)\}/);
    if (mTbl) {
      const mt = mTbl[1].match(/text\s*=\s*["']([^"']+)["']/);
      const mf = mTbl[1].match(/file\s*=\s*["']([^"']+)["']/);
      if (mt) licVal = mt[1];
      else if (mf) licVal = `file:${mf[1]}`;
    }
  }
  return { licVal, usesWs };
}

function extractManifestAuthor(root) {
  const pkgPath = path.join(root, "package.json");
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
      if (typeof pkg.author === "string" && pkg.author.trim()) {
        return pkg.author.replace(/\s*<[^>]+>.*$/, "").trim();
      }
      if (pkg.author && typeof pkg.author.name === "string") {
        return pkg.author.name.trim();
      }
    } catch {
      // ignore malformed JSON
    }
  }
  for (const fname of ["Cargo.toml", "pyproject.toml"]) {
    const fpath = path.join(root, fname);
    if (fs.existsSync(fpath)) {
      const txt = fs.readFileSync(fpath, "utf8");
      const m1 = txt.match(/authors\s*=\s*\[\s*["']([^"'<>]+)/);
      if (m1 && m1[1].trim()) return m1[1].trim();
      const idx = txt.indexOf("authors");
      if (idx !== -1) {
        const sub = txt.slice(idx, idx + 300);
        const m2 = sub.match(/name\s*=\s*["']([^"']+)["']/);
        if (m2 && m2[1].trim()) return m2[1].trim();
      }
    }
  }
  return null;
}

function walkCargoMembers(root, dir, depth, acc) {
  if (depth > 3) return;
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const ent of entries) {
    if (ent.isDirectory()) {
      if (!SKIP_DIRS.has(ent.name)) {
        walkCargoMembers(root, path.join(dir, ent.name), depth + 1, acc);
      }
    } else if (ent.isFile() && ent.name === "Cargo.toml" && dir !== root) {
      acc.push(path.join(dir, ent.name));
    }
  }
}

export function scanRepo(repoPath, lang = "en") {
  const tr = t(lang);
  const root = path.resolve(repoPath);
  const licenseFiles = [];
  const manifests = [];
  const readmes = [];
  const spdxHeaderFiles = [];
  const warningKeys = [];

  let rootEntries = new Set();
  try {
    rootEntries = new Set(
      fs
        .readdirSync(root, { withFileTypes: true })
        .filter((e) => e.isFile())
        .map((e) => e.name)
    );
  } catch {
    // directory may not exist
  }

  for (const fname of LICENSE_FILENAMES) {
    if (!rootEntries.has(fname)) continue;
    const content = fs.readFileSync(path.join(root, fname), "utf8");
    const { detectedType, spdxHint } = detectLicenseText(content);
    const { year, holder, hasMultiple } = extractCopyrightInfo(content);
    licenseFiles.push({
      relPath: fname,
      detectedType,
      spdxHint,
      holder,
      year,
      hasMultipleCopyrights: hasMultiple,
    });
  }

  const cargoRoot = path.join(root, "Cargo.toml");
  if (rootEntries.has("Cargo.toml")) {
    const txt = fs.readFileSync(cargoRoot, "utf8");
    const isWs = /^\s*\[workspace(?:\.package)?\]\s*$/m.test(txt);
    const { licVal, usesWs } = parseTomlSectionLicense(txt, [
      "package",
      "workspace.package",
    ]);
    manifests.push({
      relPath: "Cargo.toml",
      kind: "cargo",
      currentLicense: licVal,
      hasOsiClassifier: false,
      isCargoWorkspaceRoot: isWs,
      usesCargoWorkspaceInheritance: usesWs,
    });
    if (txt.includes("[workspace]")) {
      const subPaths = [];
      walkCargoMembers(root, root, 0, subPaths);
      for (const sp of subPaths.sort()) {
        const stxt = fs.readFileSync(sp, "utf8");
        const subParsed = parseTomlSectionLicense(stxt, ["package"]);
        manifests.push({
          relPath: path.relative(root, sp).split(path.sep).join("/"),
          kind: "cargo_member",
          currentLicense: subParsed.licVal,
          hasOsiClassifier: false,
          isCargoWorkspaceRoot: false,
          usesCargoWorkspaceInheritance: subParsed.usesWs,
        });
      }
    }
  }

  if (rootEntries.has("pyproject.toml")) {
    const txt = fs.readFileSync(path.join(root, "pyproject.toml"), "utf8");
    const { licVal } = parseTomlSectionLicense(txt, ["project", "tool.poetry"]);
    const hasOsi = /License\s*::\s*OSI Approved\s*::/.test(txt);
    manifests.push({
      relPath: "pyproject.toml",
      kind: "pyproject",
      currentLicense: licVal,
      hasOsiClassifier: hasOsi,
    });
  }

  if (rootEntries.has("package.json")) {
    const txt = fs.readFileSync(path.join(root, "package.json"), "utf8");
    let licVal = null;
    try {
      const data = JSON.parse(txt);
      if (typeof data.license === "string") licVal = data.license;
    } catch {
      // ignore
    }
    manifests.push({
      relPath: "package.json",
      kind: "package_json",
      currentLicense: licVal,
    });
  }

  if (rootEntries.has("composer.json")) {
    const txt = fs.readFileSync(path.join(root, "composer.json"), "utf8");
    let licVal = null;
    try {
      const data = JSON.parse(txt);
      if (data.license) licVal = String(data.license);
    } catch {
      // ignore
    }
    manifests.push({
      relPath: "composer.json",
      kind: "composer_json",
      currentLicense: licVal,
    });
  }

  if (rootEntries.has("setup.cfg")) {
    const txt = fs.readFileSync(path.join(root, "setup.cfg"), "utf8");
    const m = txt.match(/^\s*license\s*=\s*(.+)$/m);
    const hasOsi = /License\s*::\s*OSI Approved\s*::/.test(txt);
    manifests.push({
      relPath: "setup.cfg",
      kind: "setup_cfg",
      currentLicense: m ? m[1].trim() : null,
      hasOsiClassifier: hasOsi,
    });
  }

  if (rootEntries.has("go.mod")) {
    const txt = fs.readFileSync(path.join(root, "go.mod"), "utf8");
    const m = txt.match(/SPDX-License-Identifier:\s*([A-Za-z0-9.\-+]+)/);
    manifests.push({
      relPath: "go.mod",
      kind: "go_mod",
      currentLicense: m ? m[1] : "(root LICENSE)",
    });
  }

  for (const rname of README_FILENAMES) {
    if (rootEntries.has(rname)) readmes.push(rname);
  }

  // Fast source SPDX header walk (capped at 400 files)
  let scanned = 0;
  function walkSources(dir) {
    if (scanned > 400) return;
    let ents = [];
    try {
      ents = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of ents.sort((a, b) => a.name.localeCompare(b.name))) {
      if (scanned > 400) break;
      if (ent.isDirectory()) {
        if (!SKIP_DIRS.has(ent.name)) walkSources(path.join(dir, ent.name));
      } else if (ent.isFile()) {
        const ext = path.extname(ent.name).toLowerCase();
        if (!SOURCE_EXTENSIONS.has(ext)) continue;
        scanned += 1;
        const fp = path.join(dir, ent.name);
        try {
          const fd = fs.openSync(fp, "r");
          const buf = Buffer.alloc(1024);
          const bytes = fs.readSync(fd, buf, 0, 1024, 0);
          fs.closeSync(fd);
          const head = buf.subarray(0, bytes).toString("utf8");
          if (head.includes("SPDX-License-Identifier:")) {
            spdxHeaderFiles.push(path.relative(root, fp).split(path.sep).join("/"));
          }
        } catch {
          // ignore unreadable files
        }
      }
    }
  }
  walkSources(root);

  const detectedTypes = licenseFiles.map((r) => r.detectedType);
  const manifestLics = manifests.map((m) => m.currentLicense || "").filter(Boolean);

  const nonAddendumFiles = licenseFiles.filter(
    (r) => !r.relPath.endsWith("ADDENDUM")
  );
  const isDualLicensed =
    nonAddendumFiles.length > 1 ||
    manifestLics.some(
      (ml) => !ml.startsWith("file:") && (/\s+OR\s+/i.test(ml) || ml.includes("/"))
    );

  let primaryLicense;
  if (licenseFiles.length > 1) {
    primaryLicense = licenseFiles
      .map((r) => `${r.detectedType} (${r.relPath})`)
      .join(" + ");
  } else if (licenseFiles.length === 1) {
    primaryLicense = licenseFiles[0].detectedType;
  } else if (manifestLics.length > 0) {
    primaryLicense = `${manifestLics[0]} ${tr.manifestOnlySuffix}`;
  } else {
    primaryLicense = tr.unlicensed;
  }

  const isNcOrNal = detectedTypes.some(
    (dt) =>
      dt.includes("NAL") ||
      dt.includes("MITNC") ||
      dt.includes("NC-1.0") ||
      dt.includes("NoClosedAI") ||
      dt.includes("NonAI") ||
      dt.includes("NON-AI") ||
      dt.includes("Noncommercial") ||
      dt.includes("NonCommercial") ||
      dt.includes("Commons-Clause")
  );

  const copyleftSet = new Set(["GPL-3.0", "GPL-2.0", "AGPL-3.0", "LGPL-3.0", "MPL-2.0"]);
  const hasCopyleftRisk = detectedTypes.some((dt) => copyleftSet.has(dt));
  const hasThirdPartyNotice =
    rootEntries.has("NOTICE") ||
    rootEntries.has("NOTICE.txt") ||
    licenseFiles.some((r) => r.hasMultipleCopyrights);

  if (isDualLicensed) warningKeys.push("warnDualLicense");
  if (manifests.some((m) => m.hasOsiClassifier)) warningKeys.push("warnOsiClassifier");
  if (hasCopyleftRisk) warningKeys.push("warnCopyleft");
  if (hasThirdPartyNotice) warningKeys.push("warnThirdPartyNotice");

  const gitUser = runGit(root, ["config", "user.name"]);
  const inferredHolder =
    licenseFiles.find((r) => r.holder)?.holder ||
    extractManifestAuthor(root) ||
    (gitUser.code === 0 && gitUser.stdout ? gitUser.stdout : null) ||
    os.userInfo().username ||
    "The Authors";

  const curYr = String(new Date().getFullYear());
  const rawYr = licenseFiles.find((r) => r.year)?.year || null;
  let inferredYear = curYr;
  if (rawYr) {
    if (rawYr.includes(curYr)) {
      inferredYear = rawYr;
    } else {
      const mFirst = rawYr.match(/^(\d{4})/);
      inferredYear = mFirst ? `${mFirst[1]}-${curYr}` : curYr;
    }
  }

  return {
    root,
    primaryLicense,
    inferredHolder,
    inferredYear,
    isNcOrNal,
    isDualLicensed,
    hasCopyleftRisk,
    hasThirdPartyNotice,
    licenseFiles,
    manifests,
    readmes,
    spdxHeaderFiles,
    hasRobotsTxt: rootEntries.has("robots.txt"),
    hasTdmrepJson: fs.existsSync(path.join(root, ".well-known", "tdmrep.json")),
    hasBackup: fs.existsSync(
      path.join(root, BACKUP_DIRNAME, "latest", "manifest.json")
    ),
    claudeInPath: detectClaudeInPath(),
    warningKeys,
    warnings: warningKeys.map((k) => tr[k]),
  };
}

export function discoverRepos(basePath, recursive = false) {
  const base = path.resolve(basePath);
  if (!recursive) return [base];

  const repos = [];
  const markers = new Set([
    ".git",
    "Cargo.toml",
    "pyproject.toml",
    "package.json",
    "go.mod",
    "LICENSE",
  ]);

  function walk(dir) {
    let ents = [];
    try {
      ents = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    const names = new Set(ents.map((e) => e.name));
    if (names.has(".git") || (dir === base && [...markers].some((m) => names.has(m)))) {
      repos.push(dir);
      if (names.has(".git")) return;
    }
    for (const ent of ents.sort((a, b) => a.name.localeCompare(b.name))) {
      if (ent.isDirectory() && !SKIP_DIRS.has(ent.name)) {
        walk(path.join(dir, ent.name));
      }
    }
  }
  walk(base);
  return repos.length > 0 ? repos : [base];
}
