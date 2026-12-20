#!/usr/bin/env node
/**
 * nclic v2.0.0 — Zero-dependency npx CLI & TUI License Auditor and NAL / NC Switcher.
 */

import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  BASE_OPTIONS,
  MODE_OPTIONS,
  NAMED_PRESETS,
  SCORCHED_OPTIONS,
  compileLicense,
  resolveCompiledMetadata,
} from "../lib/clauses.mjs";
import { resolveLang, t } from "../lib/i18n.mjs";
import {
  detectClaudeInPath,
  discoverRepos,
  scanRepo,
} from "../lib/scanner.mjs";
import {
  applyEdits,
  formatUnifiedDiff,
  planMigration,
  restoreBackup,
} from "../lib/patcher.mjs";
import {
  checkGhStatus,
  listGithubRepos,
  migrateGithubRepo,
} from "../lib/gh.mjs";
import {
  formatPostApplyReport,
  printAuditHuman,
  printClaudeTip,
  runAdvancedSelectorTui,
  runExpressTui,
  runGithubSelectorTui,
} from "../lib/tui.mjs";

const VERSION = "2.0.0";

function printHelp(lang = "en") {
  if (lang === "zh") {
    console.log(`nclic v${VERSION} — 零依赖代码库协议检查与 NAL / NC 协议切换工具 (支持本地 & GitHub CLI)

用法:
  npx nclic [path]                   默认极速模式：自动识别当前协议并一键升级到匹配的 NAL/NC 版本
  npx nclic -y [path]                免确认直接自动升级当前仓库到匹配的 NAL/NC 版本
  npx nclic config [path]            打开进阶协议选择器与条款定制器 (可选基座、破釜沉舟自动 CC0 等)
  npx nclic gh [options]             通过 gh CLI 扫描你在 GitHub 上的仓库协议设置，多选并一键切换
  npx nclic scan [paths...] [-r]     检查本地一个或多个仓库的协议、配置与双协议绕过风险
  npx nclic diff [path] [options]    零写入预览所有待修改文件的 Unified Diff
  npx nclic apply [paths...] [-y]    按指定参数批量原子化切换协议与包管理器配置
  npx nclic restore [path]           从 .nclic-backup/latest 秒级无损回滚上次变更
  npx nclic list                     列出所有预设协议组合与模块化参数
  npx nclic show [preset] [options]  输出编译后的完整协议文本

核心协议定制参数:
  --preset <id>          使用命名预设 (如 mitnal-1.0, mitnal-cc0-1.0, apachenal-1.0, mitnc-1.0, non-ai-1.0, non-commercial-1.0)
  --base <type>          协议基座: auto (默认) | mit | apache2 | bsd3 | addendum
  --mode <policy>        排除策略: nal (默认) | nc-claude | no-closed-ai | non-ai | non-commercial
  --scorched <lock>      破釜沉舟锁: off (默认) | cc0 (若闭源招安自动转 CC0-1.0) | asymmetric-cc0 (公众零限制+被排除方永久锁死)
  --holder <name>        覆盖 Copyright 版权人署名
  --year <years>         覆盖版权年份 (如 2026 或 2024-2026)
  --extra-excluded <s>   追加点名排除实体 (分号分隔)
  --robots               同时生成/更新 robots.txt AI 爬虫拒止规则
  --tdm                  同时生成 .well-known/tdmrep.json (欧盟 DSM Art. 4(3) 机器可读 TDM 声明)
  --headers              同步更新源码文件头 SPDX-License-Identifier

GitHub (gh CLI) 专属参数:
  --scan                 仅列出 GitHub 仓库协议审计结果 (不进入交互切换)
  --repos <a/b,a/c>      非交互模式指定要切换的远端仓库列表
  --all-unprotected      非交互模式自动选中所有尚未受 NAL/NC 保护的公开仓库
  --owner <user|org>     指定 GitHub 用户名或组织名 (默认当前登录账号)
  --visibility <v>       过滤可见性: public | private | all (默认 all)
  --pr                   不直接推默认分支，而是自动创建分支并发起 Pull Request
  --limit <n>            扫描仓库数量上限 (默认 50)

通用参数:
  --lang <en|zh|auto>    界面语言 (默认首选 en 英文，支持 zh 中文或 auto 自动识别)
  -r, --recursive        递归发现并处理子目录中的所有代码库
  --json                 输出 JSON 结构化结果
  --strict               若存在未受保护仓库或配置冲突警告则返回退出码 1 (适用于 CI)
  --dry-run              仅展示计划变更，不落盘或推送
  -y, --yes              免交互确认直接执行
`);
    return;
  }

  console.log(`nclic v${VERSION} — Zero-dependency Repository License Auditor & NAL / NC Switcher (Local + GitHub CLI)

Usage:
  npx nclic [path]                   Express Mode: auto-detect current license & 1-step upgrade to matching NAL/NC
  npx nclic -y [path]                Zero-prompt instant auto-upgrade to matching NAL/NC license
  npx nclic config [path]            Advanced Interactive License Selector & Scorched-Earth CC0 Clause Builder
  npx nclic gh [options]             Scan your GitHub repositories via \`gh\` CLI, multi-select & switch licenses
  npx nclic scan [paths...] [-r]     Audit local repository licenses, manifests & dual-license bypass risks
  npx nclic diff [path] [options]    Preview Unified Diff of all planned file updates (zero disk writes)
  npx nclic apply [paths...] [-y]    Atomically apply license & package manifest updates
  npx nclic restore [path]           Roll back the last migration byte-for-byte from .nclic-backup/latest
  npx nclic list                     List all built-in presets and modular clause options
  npx nclic show [preset] [options]  Print compiled watertight license text to stdout

Modular Clause Options:
  --preset <id>          Named preset (mitnal-1.0, mitnal-cc0-1.0, apachenal-1.0, mitnc-1.0, non-ai-1.0, non-commercial-1.0, ...)
  --base <type>          Base grant: auto (default) | mit | apache2 | bsd3 | addendum
  --mode <policy>        Exclusion scope: nal (default) | nc-claude | no-closed-ai | non-ai | non-commercial
  --scorched <lock>      Scorched-Earth lock: off (default) | cc0 (auto-CC0-1.0 on enclosure/buyout) | asymmetric-cc0
  --holder <name>        Override copyright holder name
  --year <years>         Override copyright year(s) (e.g. 2026 or 2024-2026)
  --extra-excluded <s>   Additional named excluded entities (semicolon-separated)
  --robots               Generate/update robots.txt AI crawler disallow rules
  --tdm                  Generate .well-known/tdmrep.json (W3C / EU DSM Art. 4(3) TDM reservation)
  --headers              Update existing SPDX-License-Identifier source file headers

GitHub (\`gh\` CLI) Options:
  --scan                 Scan & print GitHub repo license table without modifying
  --repos <a/b,a/c>      Non-interactive comma-separated list of GitHub repos to migrate
  --all-unprotected      Non-interactive batch select all unprotected public repos
  --owner <user|org>     Target GitHub user or organization (defaults to authenticated user)
  --visibility <v>       Filter visibility: public | private | all (default: all)
  --pr                   Create a branch and open a Pull Request instead of pushing to default branch
  --limit <n>            Maximum repositories to fetch (default: 50)

General Options:
  --lang <en|zh|auto>    UI language (default: en; supports zh or auto)
  -r, --recursive        Recursively discover repositories under target directories
  --json                 Emit machine-readable JSON output
  --strict               Exit with code 1 if any repo is unprotected or has manifest warnings (CI mode)
  --dry-run              Preview planned changes without writing or pushing
  -y, --yes              Execute non-interactively without confirmation prompts
`);
}

function buildMigrationOpts(values) {
  let presetCfg = NAMED_PRESETS["auto-nal"];
  if (values.preset) {
    if (!NAMED_PRESETS[values.preset]) {
      throw new Error(
        `Unknown --preset '${values.preset}'. Run \`nclic list\` to see available presets.`
      );
    }
    presetCfg = NAMED_PRESETS[values.preset];
  }

  const base = values.base || presetCfg.base;
  const mode = values.mode || presetCfg.mode;
  const scorchedEarth = values.scorched || presetCfg.scorchedEarth;

  if (!BASE_OPTIONS.includes(base)) {
    throw new Error(`Invalid --base '${base}'. Choices: ${BASE_OPTIONS.join(", ")}`);
  }
  if (!MODE_OPTIONS.includes(mode)) {
    throw new Error(`Invalid --mode '${mode}'. Choices: ${MODE_OPTIONS.join(", ")}`);
  }
  if (!SCORCHED_OPTIONS.includes(scorchedEarth)) {
    throw new Error(
      `Invalid --scorched '${scorchedEarth}'. Choices: ${SCORCHED_OPTIONS.join(", ")}`
    );
  }

  return {
    base,
    mode,
    scorchedEarth,
    antiCircumvention: !values["no-anti-circumvention"],
    safeHarbor: !values["no-safe-harbor"],
    holder: values.holder || "",
    year: values.year || "",
    extraExcluded: values["extra-excluded"] || "",
    updateLicense: !values["no-license"],
    updateManifests: !values["no-manifests"],
    updateReadme: !values["no-readme"],
    writeRobots: Boolean(values.robots),
    writeTdmrep: Boolean(values.tdm),
    updateSpdxHeaders: Boolean(values.headers),
    createBackup: !values["no-backup"],
  };
}

async function main() {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h", default: false },
      version: { type: "boolean", short: "v", default: false },
      lang: { type: "string", default: "" },
      advanced: { type: "boolean", default: false },
      preset: { type: "string", default: "" },
      base: { type: "string", default: "" },
      mode: { type: "string", default: "" },
      scorched: { type: "string", default: "" },
      holder: { type: "string", default: "" },
      year: { type: "string", default: "" },
      "extra-excluded": { type: "string", default: "" },
      robots: { type: "boolean", default: false },
      tdm: { type: "boolean", default: false },
      headers: { type: "boolean", default: false },
      "no-manifests": { type: "boolean", default: false },
      "no-readme": { type: "boolean", default: false },
      "no-license": { type: "boolean", default: false },
      "no-backup": { type: "boolean", default: false },
      "no-anti-circumvention": { type: "boolean", default: false },
      "no-safe-harbor": { type: "boolean", default: false },
      recursive: { type: "boolean", short: "r", default: false },
      json: { type: "boolean", default: false },
      strict: { type: "boolean", default: false },
      "dry-run": { type: "boolean", default: false },
      yes: { type: "boolean", short: "y", default: false },
      // gh options
      scan: { type: "boolean", default: false },
      repos: { type: "string", default: "" },
      "all-unprotected": { type: "boolean", default: false },
      owner: { type: "string", default: "" },
      visibility: { type: "string", default: "all" },
      pr: { type: "boolean", default: false },
      limit: { type: "string", default: "50" },
      "include-forks": { type: "boolean", default: false },
      "include-archived": { type: "boolean", default: false },
    },
  });

  const lang = resolveLang(values.lang);
  const tr = t(lang);

  if (values.version) {
    console.log(`nclic ${VERSION}`);
    return 0;
  }
  if (values.help) {
    printHelp(lang);
    return 0;
  }

  const KNOWN_CMDS = new Set([
    "express",
    "config",
    "tui",
    "gh",
    "scan",
    "diff",
    "apply",
    "up",
    "restore",
    "list",
    "show",
  ]);

  let cmd = "express";
  let restPos = [...positionals];
  if (restPos.length > 0 && KNOWN_CMDS.has(restPos[0])) {
    cmd = restPos.shift();
  } else if (values.advanced) {
    cmd = "config";
  } else if (values.yes || values["dry-run"]) {
    // `npx nclic -y` -> instant non-interactive auto-upgrade!
    cmd = "apply";
  }

  if (cmd === "express") {
    const targetDir = restPos[0] || ".";
    return await runExpressTui(targetDir, lang);
  }

  if (cmd === "config" || cmd === "tui") {
    const targetDir = restPos[0] || ".";
    return await runAdvancedSelectorTui(targetDir, lang);
  }

  if (cmd === "list") {
    console.log("=== Built-in Presets (--preset <id>) ===");
    for (const [id, cfg] of Object.entries(NAMED_PRESETS)) {
      const m = resolveCompiledMetadata(cfg, "MIT", false);
      console.log(
        `  * ${id.padEnd(22)} -> ${m.spdxId.padEnd(36)} (base=${cfg.base}, mode=${cfg.mode}, scorched=${cfg.scorchedEarth})`
      );
    }
    console.log("\n=== Combinable Clause Axes ===");
    console.log(`  --base     : ${BASE_OPTIONS.join(" | ")}`);
    console.log(`  --mode     : ${MODE_OPTIONS.join(" | ")}`);
    console.log(`  --scorched : ${SCORCHED_OPTIONS.join(" | ")}`);
    return 0;
  }

  if (cmd === "show") {
    const presetArg = restPos[0] || values.preset || "";
    const migOpts = buildMigrationOpts({
      ...values,
      preset: presetArg || values.preset,
    });
    process.stdout.write(
      compileLicense(migOpts, {
        holder: values.holder || "The Copyright Holders",
        year: values.year || String(new Date().getFullYear()),
      })
    );
    return 0;
  }

  if (cmd === "scan") {
    const targets = restPos.length > 0 ? restPos : ["."];
    const repoDirs = targets.flatMap((p) => discoverRepos(p, values.recursive));
    const audits = repoDirs.map((d) => scanRepo(d, lang));
    if (values.json) {
      console.log(JSON.stringify(audits, null, 2));
    } else {
      audits.forEach((aud, idx) => {
        if (idx > 0) console.log("");
        printAuditHuman(aud, lang);
      });
    }
    if (values.strict) {
      const hasIssues = audits.some(
        (a) => !a.isNcOrNal || a.warningKeys.length > 0
      );
      return hasIssues ? 1 : 0;
    }
    return 0;
  }

  if (cmd === "diff") {
    const targetDir = restPos[0] || ".";
    const audit = scanRepo(targetDir, lang);
    const migOpts = buildMigrationOpts(values);
    const { edits } = planMigration(audit, migOpts);
    process.stdout.write(formatUnifiedDiff(edits, Boolean(process.stdout.isTTY)));
    return 0;
  }

  if (cmd === "apply" || cmd === "up") {
    const targets = restPos.length > 0 ? restPos : ["."];
    const repoDirs = targets.flatMap((p) => discoverRepos(p, values.recursive));
    const migOpts = buildMigrationOpts(values);
    const useColor = Boolean(process.stdout.isTTY);

    const claudeInfo = detectClaudeInPath();
    if (claudeInfo && !values["dry-run"]) {
      printClaudeTip(claudeInfo, lang, useColor);
    }

    for (const dir of repoDirs) {
      const audit = scanRepo(dir, lang);
      const { meta, edits } = planMigration(audit, migOpts);
      if (edits.length === 0) {
        console.log(tr.skippedUpToDate(audit.root, meta.spdxId));
        continue;
      }
      if (values["dry-run"]) {
        console.log(`[DRY-RUN] ${audit.root}: ${edits.length} file(s) -> ${meta.spdxId}`);
        process.stdout.write(formatUnifiedDiff(edits, useColor));
        continue;
      }
      applyEdits(audit.root, edits, migOpts.createBackup);
      console.log(`\n${tr.appliedOk(audit.root, edits.length, meta.spdxId)}`);
      console.log(
        formatPostApplyReport(
          audit.root,
          meta.spdxId,
          edits.map((e) => e.relPath),
          lang,
          useColor
        )
      );
    }
    return 0;
  }

  if (cmd === "restore") {
    const targetDir = restPos[0] || ".";
    try {
      const restored = restoreBackup(targetDir);
      for (const line of restored) console.log(line);
      console.log(tr.restoredOk(restored.length));
      return 0;
    } catch {
      console.error(tr.restoreMissing);
      return 1;
    }
  }

  if (cmd === "gh") {
    const ghQueryOpts = {
      owner: values.owner,
      visibility: values.visibility,
      limit: Number(values.limit || 50),
      includeForks: values["include-forks"],
      includeArchived: values["include-archived"],
      usePr: values.pr,
    };

    // Non-interactive gh scan or batch migration
    if (
      values.scan ||
      values.json ||
      values.repos ||
      values["all-unprotected"] ||
      values["dry-run"]
    ) {
      const st = checkGhStatus();
      if (!st.installed || !st.authenticated) {
        console.error(lang === "zh" ? st.messageZh : st.message);
        return 1;
      }
      const repos = listGithubRepos(ghQueryOpts);

      if (values.scan || (values.json && !values.repos && !values["all-unprotected"])) {
        if (values.json) {
          console.log(JSON.stringify(repos, null, 2));
        } else {
          for (const r of repos) {
            const statusTag = r.isProtected ? "[NAL/NC Protected]" : "[Unprotected]";
            console.log(
              `${r.nameWithOwner.padEnd(36)} ${r.visibility.padEnd(8)} ${r.detectedLicense.padEnd(
                28
              )} ${statusTag}`
            );
          }
        }
        return 0;
      }

      const migOpts = buildMigrationOpts(values);
      let selectedRepos = [];
      if (values.repos) {
        const wanted = new Set(
          values.repos
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        );
        selectedRepos = repos.filter(
          (r) => wanted.has(r.nameWithOwner) || wanted.has(r.name)
        );
      } else if (values["all-unprotected"]) {
        selectedRepos = repos.filter(
          (r) => !r.isProtected && r.visibility === "PUBLIC"
        );
      }

      const results = [];
      for (const r of selectedRepos) {
        const res = migrateGithubRepo(r, {
          ...migOpts,
          usePr: values.pr,
          dryRun: values["dry-run"],
          lang,
        });
        results.push(res);
        if (!values.json) {
          console.log(`[${res.status.toUpperCase()}] ${res.repo}: ${res.message}`);
        }
      }
      if (values.json) {
        console.log(JSON.stringify(results, null, 2));
      } else if (results.length > 0 && !values["dry-run"]) {
        console.log(`\n${tr.manifesto}`);
      }
      return results.some((r) => r.status === "error") ? 1 : 0;
    }

    return await runGithubSelectorTui(ghQueryOpts, lang);
  }

  printHelp(lang);
  return 1;
}

main()
  .then((code) => {
    process.exitCode = code ?? 0;
  })
  .catch((err) => {
    console.error(`[ERROR] ${err.message || err}`);
    process.exitCode = 1;
  });
