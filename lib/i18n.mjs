/**
 * Multilingual i18n dictionary for nclic.
 * Primary / default language is English ('en'), with full Chinese ('zh') support
 * and live toggling in TUI ('L') or via `--lang en|zh|auto` / `NCLIC_LANG`.
 */

export const SUPPORTED_LANGS = ["en", "zh"];

export function resolveLang(explicitFlag = "") {
  const raw = (explicitFlag || process.env.NCLIC_LANG || "en").trim().toLowerCase();
  if (raw === "zh" || raw.startsWith("zh-") || raw.startsWith("zh_")) {
    return "zh";
  }
  if (raw === "auto") {
    const sys = (
      process.env.LC_ALL ||
      process.env.LC_MESSAGES ||
      process.env.LANG ||
      ""
    ).toLowerCase();
    return sys.startsWith("zh") ? "zh" : "en";
  }
  return "en";
}

export const STRINGS = {
  en: {
    appTitle: "nclic — Repository License Auditor & NAL / NC Switcher",
    manifesto:
      "Thank you for supporting open source and the future of humanity — knowledge belongs to all humankind and must never be monopolized.",
    statusProtected: "[NAL/NC Protected]",
    statusStandard: "[Standard / Unprotected]",
    unlicensed: "Unlicensed (No LICENSE file detected)",
    manifestOnlySuffix: "(manifest-only; missing root LICENSE file)",
    auditHeader: "Repository License Audit",
    detectedLicense: "Current License",
    recommendedTarget: "Auto-Matched Upgrade",
    inferredCopyright: "Inferred Copyright",
    licenseFilesLabel: "License Files",
    noLicenseFiles: "(No LICENSE file found)",
    manifestsLabel: "Package & Build Configs",
    noManifests: "(No package manifests detected)",
    undeclared: "undeclared",
    associatedAssets: "Associated Assets",
    spdxHeadersCount: (n) => `SPDX headers (${n} files)`,
    backupAvailable: "Rollback snapshot (.nclic-backup/latest)",

    warnDualLicense:
      "Dual-license setup detected (e.g. MIT OR Apache-2.0): leaving a sibling permissive LICENSE file intact allows Excluded Parties to bypass restrictions via the alternate branch.",
    warnOsiClassifier:
      "Python manifest contains 'License :: OSI Approved ::' classifier: switching to a source-available NAL/NC license requires updating it to 'License :: Other/Proprietary License'.",
    warnCopyleft:
      "Copyleft license detected (GPL/AGPL/LGPL/MPL): only relicense if you hold 100% of copyrights, or attach NAL-Addendum-1.0 as a compatible additional restriction (e.g. under GPLv3 §7).",
    warnThirdPartyNotice:
      "Multiple copyright notices or NOTICE file detected: ensure upstream third-party notices remain intact and apply NAL/NC terms only to your own original contributions.",

    claudeTipHeader: (exe, method) =>
      `Friendly Tip: \`claude\` detected in your PATH (${exe} | ${method})`,
    claudeTipLead:
      "If you would like to uninstall Claude Code locally, run the matching command below:",
    claudeTipCleanup:
      "Optional config/cache cleanup (back up custom prompts first):",
    claudeTipAlternatives:
      "Open-source terminal coding agent alternatives include OpenCode (MIT), Gemini CLI / Codex CLI (Apache-2.0), and Aider.",

    expressHeader: "Express License Upgrade (Default Auto-Match Mode)",
    expressPlannedFiles: (n) => `Planned updates: ${n} file(s)`,
    expressAlreadyUpToDate: "Repository already matches the target license configuration.",
    expressPrompt:
      "[Enter/y] Quick Upgrade   [c] Advanced License Selector   [d] View Diff   [l] 中文   [u] Restore Backup   [q] Quit",
    expressChoiceAsk: "Select action [Y/c/d/l/u/q]: ",

    advHeader: "Advanced License Selector & Watertight Clause Builder",
    advKeys:
      "↑↓/jk:Move  ←→/Space:Change  e/Enter:Edit  d:Diff  p:Preview License  l:中文  a:Apply  u:Undo  q:Quit",
    rowBase: "1. Base License Grant",
    rowMode: "2. Exclusion Policy",
    rowScorched: "3. Scorched-Earth CC0 Lock",
    rowAntiCirc: "4. Anti-Circumvention & Distillation Shield",
    rowSafeHarbor: "5. Open-Weight & Academic Safe Harbor",
    rowHolder: "6. Copyright Holder",
    rowYear: "7. Copyright Year(s)",
    rowExtra: "8. Extra Named Excluded Entities",
    rowManifests: "9. Sync Package Configs & README Badge",
    rowWebTdm: "10. Generate robots.txt & .well-known/tdmrep.json",
    rowHeaders: "11. Sync Source SPDX-License-Identifier Headers",
    rowApplyBtn: ">>> [ APPLY & GENERATE LICENSE ] <<<",

    noneDefault: "(none — standard rules only)",
    on: "[ON]",
    off: "[OFF]",
    compiledSpdx: "Compiled SPDX ID",
    pressQReturn: "Press any key to return to the configurator...",

    gitBranchLabel: "Current Git Branch",
    gitCleanNote: "no merge/rebase conflicts",
    gitDetachedNote: "detached HEAD — switch to a branch before pushing",
    gitConflictWarn: (branch, reason) =>
      `Git Notice: branch \`${branch}\` has ${reason}. Resolve conflicts before committing license changes.`,
    gitCopyLead: "Copy-pasteable Git commit + push commands:",
    gitNoRemoteNote: (branch) =>
      `# No git remote configured yet; once added, run: git push -u origin ${branch}`,
    gitNotRepo: "Current directory is not a Git repository yet (run `git init` when ready).",

    appliedOk: (root, count, spdx) =>
      `[OK] ${root}: updated ${count} file(s) -> ${spdx}`,
    skippedUpToDate: (root, spdx) =>
      `[SKIP] ${root}: already up to date (${spdx})`,
    restoredOk: (count) => `[OK] Restored ${count} file(s) from .nclic-backup/latest.`,
    restoreMissing: "No backup snapshot found at .nclic-backup/latest.",
    cancelled: "Cancelled. No files were modified.",

    baseDesc: {
      auto: "Auto-Match Current Repo Base (MIT->MIT, Apache/Dual->Apache-2.0, GPL->Addendum)",
      mit: "MIT-Style Permissive Base (concise copyright & commercial grant)",
      apache2: "Apache-2.0 Base (express patent grant + offensive patent-litigation termination)",
      bsd3: "BSD 3-Clause Base (source/binary redistribution + non-endorsement protection)",
      addendum: "Modular Precedence Addendum (attaches onto existing GPLv3 §7 / MPL / BSD LICENSE)",
    },
    modeDesc: {
      nal: "NAL-1.0 (No AnthropicPBC-Like: excludes Anthropic + closed frontier labs blocking public AI R&D)",
      "nc-claude": "NC-1.0 (No Claude / MITNC style: excludes solely Anthropic, PBC, affiliates & pipelines)",
      "no-closed-ai": "No Closed-Weight AI (bars proprietary closed-weight model training; open-weight exempt)",
      "non-ai": "Strict Non-AI (bars all AI/ML dataset ingestion, training, fine-tuning & distillation)",
      "non-commercial": "Strict Non-Commercial (free for personal, academic & nonprofit use; bars commercial use)",
    },
    scorchedDesc: {
      off: "Disabled (standard license termination & enforcement)",
      cc0: "Pure Scorched-Earth -> Auto CC0-1.0 (if closed-sourced or privately sold to Excluded Party, vests in Public Domain)",
      "asymmetric-cc0":
        "Asymmetric CC0 Lock (if closed-sourced or sold out, waives all conditions for public while locking Excluded Party ban)",
    },
  },

  zh: {
    appTitle: "nclic — 代码库协议审计与 NAL / NC 协议切换器",
    manifesto:
      "感谢你支持开源与人类的未来——知识属于全人类，知识不应该被垄断。",
    statusProtected: "[已受 NAL/NC 保护]",
    statusStandard: "[常规宽松协议 / 未设防]",
    unlicensed: "未检测到协议 (无 LICENSE 文件)",
    manifestOnlySuffix: "(仅配置文件声明，缺少根目录 LICENSE 文件)",
    auditHeader: "仓库协议与配置审计",
    detectedLicense: "当前识别协议",
    recommendedTarget: "自动匹配升级目标",
    inferredCopyright: "推断版权署名",
    licenseFilesLabel: "协议文件",
    noLicenseFiles: "(未找到 LICENSE 文件)",
    manifestsLabel: "包管理与工程配置",
    noManifests: "(未检测到 Cargo.toml / pyproject.toml / package.json 等配置)",
    undeclared: "未声明",
    associatedAssets: "关联工程资产",
    spdxHeadersCount: (n) => `SPDX 源码头 (${n} 个文件)`,
    backupAvailable: "可回滚快照 (.nclic-backup/latest)",

    warnDualLicense:
      "检测到双协议并存 (如 MIT OR Apache-2.0)：若仅替换单一文件而保留另一宽松协议，被排除方可通过另一分支合法绕过限制。",
    warnOsiClassifier:
      "检测到 Python 配置包含 'License :: OSI Approved ::' 分类器：切换至 NC/NAL (Source-Available) 时将自动替换为 'License :: Other/Proprietary License'。",
    warnCopyleft:
      "检测到 Copyleft 协议 (GPL/AGPL/LGPL/MPL)：仅当你拥有 100% 原创版权时方可整体替换，否则建议使用兼容 GPLv3 §7 的 Addendum 附加模式。",
    warnThirdPartyNotice:
      "检测到多版权人声明或 NOTICE 文件：请勿剥离第三方上游版权声明，仅对自有版权部分应用新协议。",

    claudeTipHeader: (exe, method) =>
      `温馨提示：在你的 PATH 中检测到 \`claude\` (${exe} | ${method})`,
    claudeTipLead: "如果你希望顺手卸载本地 Claude Code，可使用以下对应命令：",
    claudeTipCleanup: "可选清理本地配置与缓存 (建议先备份自定义提示词)：",
    claudeTipAlternatives:
      "开源终端编码代理替代方案可考虑 OpenCode (MIT)、Gemini CLI / Codex CLI (Apache-2.0)、Aider 等。",

    expressHeader: "极速一键升级模式 (默认自动匹配当前仓库基座)",
    expressPlannedFiles: (n) => `计划同步更新: ${n} 个文件`,
    expressAlreadyUpToDate: "当前仓库已处于目标协议状态，无需修改。",
    expressPrompt:
      "[Enter/y] 一键升级   [c] 进阶协议选择器与破釜沉舟定制   [d] 查看 Diff   [l] English   [u] 回滚备份   [q] 退出",
    expressChoiceAsk: "请选择操作 [Y/c/d/l/u/q]: ",

    advHeader: "进阶协议选择器 & 滴水不漏条款定制器",
    advKeys:
      "↑↓/jk:移动  ←→/Space:切换  e/Enter:编辑  d:Diff  p:预览协议全文  l:EN  a:应用生效  u:回滚  q:退出",
    rowBase: "1. 基础协议架构 (Base)",
    rowMode: "2. 排除范围策略 (Mode)",
    rowScorched: "3. 破釜沉舟自毁锁 (CC0 Lock)",
    rowAntiCirc: "4. 反壳公司/云代理/合成蒸馏洗白条款",
    rowSafeHarbor: "5. 开放权重与高校科研安全港",
    rowHolder: "6. 版权人署名 (Holder)",
    rowYear: "7. 版权年份 (Year)",
    rowExtra: "8. 额外点名排除实体",
    rowManifests: "9. 同步包管理器配置 & README 徽章",
    rowWebTdm: "10. 生成 robots.txt 与 .well-known/tdmrep.json",
    rowHeaders: "11. 同步源码文件头 SPDX-License-Identifier",
    rowApplyBtn: ">>> [ 确认生成并应用协议变更 ] <<<",

    noneDefault: "(无 — 仅使用标准规则)",
    on: "[开启]",
    off: "[关闭]",
    compiledSpdx: "编译生成 SPDX 标识",
    pressQReturn: "按任意键返回协议选择器...",

    gitBranchLabel: "当前 Git 分支",
    gitCleanNote: "工作区无合并/变基冲突",
    gitDetachedNote: "游离 HEAD 状态，建议切回分支后再推送",
    gitConflictWarn: (branch, reason) =>
      `Git 状态提示：当前分支 \`${branch}\` 存在${reason}，已跳过自动生成 push 命令（请先解决冲突后再提交）。`,
    gitCopyLead: "可直接复制执行的 Git commit + push 命令：",
    gitNoRemoteNote: (branch) =>
      `# 当前仓库尚未配置 git remote，添加远端后执行: git push -u origin ${branch}`,
    gitNotRepo: "当前目录尚未初始化 Git 仓库 (执行 `git init` 后即可提交新协议)。",

    appliedOk: (root, count, spdx) =>
      `[OK] ${root}: 已原子化更新 ${count} 个文件 -> ${spdx}`,
    skippedUpToDate: (root, spdx) =>
      `[SKIP] ${root}: 已是目标状态 (${spdx})`,
    restoredOk: (count) => `[OK] 已从 .nclic-backup/latest 无损恢复 ${count} 个文件。`,
    restoreMissing: "未找到可回滚的备份快照 (.nclic-backup/latest)。",
    cancelled: "已取消操作，未修改任何文件。",

    baseDesc: {
      auto: "自动匹配当前仓库基座 (MIT->MIT, Apache/双协议->Apache-2.0, GPL->附加条款)",
      mit: "MIT 宽松基座 (简洁授权使用、修改、分发与商用)",
      apache2: "Apache-2.0 基座 (含显式专利授权与恶意专利诉讼自动终止保护)",
      bsd3: "BSD 3-Clause 基座 (源码/二进制分发 + 禁止未经授权的品牌背书)",
      addendum: "模块化冲突优先附加条款 (保留原协议正文，兼容 GPLv3 §7 / MPL / BSD)",
    },
    modeDesc: {
      nal: "NAL-1.0 (No AnthropicPBC-Like: 排除 Anthropic 及一切封锁公众预训练/科研的闭源前沿实验室)",
      "nc-claude": "NC-1.0 (No Claude / MITNC 风格: 仅点名排除 Anthropic, PBC 及其关联方与管线)",
      "no-closed-ai": "禁止闭源商业大模型训练 (凡未开放完整训练权重的商业模型均禁止训练/蒸馏，开放权重豁免)",
      "non-ai": "全量禁止 AI/ML 训练 (无差别禁止任何机构纳入机器学习数据集、训练或蒸馏)",
      "non-commercial": "纯粹非商业协议 (允许个人学习、高校科研与公益机构免费使用，禁止一切商业变现与商用)",
    },
    scorchedDesc: {
      off: "关闭 (使用常规违约终止与维权机制)",
      cc0: "纯粹破釜沉舟 -> 自动 CC0-1.0 (若版权方/收购方试图闭源化或向被排除方私售豁免，自动不可撤销献入公有领域)",
      "asymmetric-cc0":
        "非对称破釜沉舟锁 (若试图闭源化或私售豁免，自动对公众免除一切条件近似 CC0，但对被排除方禁令永久锁死)",
    },
  },
};

export function t(lang) {
  return STRINGS[lang === "zh" ? "zh" : "en"];
}
