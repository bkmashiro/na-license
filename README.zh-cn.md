# na-license — 开源仓库许可证审计与 NAL / NC 协议一键切换工具

[English](./README.md) | [简体中文](./README.zh-cn.md)

[![License: MITNAL-UseOnly-1.0-CC0Lock](https://img.shields.io/badge/License-MITNAL--UseOnly--1.0--CC0Lock-purple.svg)](LICENSE)

零依赖（`dependencies: {}`）Node.js 命令行工具与交互式 TUI，用于审计本地或 GitHub 仓库的许可证配置、修复多协议/双许可绕过漏洞，并一键切换至 **NAL（`No AnthropicPBC-Like`）**、**NC（`MITNC` / 非商业）** 或 **反闭源 AI** 协议——支持可选的 **焦土式 Springing-CC0 反圈地锁**。

## 快速开始（`npx` 免安装）

```bash
# 1. 默认极速模式：自动识别当前协议并一键升级
npx na-license

# 2. 零交互自动升级（如 MIT -> MITNAL-1.0，Apache/双许可 -> Apache-2.0-NAL-1.0）
npx na-license -y

# 3. 高级交互式协议选择器与焦土式 CC0 条款组合器
npx na-license config

# 4. 通过 `gh` CLI 远程扫描并批量切换你的 GitHub 仓库
npx na-license gh

# 5. 切换界面语言为中文（默认主语言为英文）
npx na-license --lang zh
```

*（如通过 `npm i -g na-license` 全局安装，可直接使用 `na-license` 或短别名 `nal`。）*

## 核心能力

- **两层交互体验（一键极速 + 模块化条款组合器）**：
  - **极速自动匹配**：自动识别仓库现有基础协议（`MIT` -> `MITNAL-1.0`，`Apache-2.0` 或双许可 `MIT OR Apache-2.0` -> `Apache-2.0-NAL-1.0`，`BSD` -> `BSD-3-Clause-NAL-1.0`，`GPL/MPL` -> 模块化 `NAL-Addendum-1.0`）。
  - **高级配置器（`npx na-license config`）**：自由组合 **基础授权**（`Auto`、`MIT`、`Apache-2.0`、`BSD-3-Clause`、`Addendum`）、**排除策略**（`NAL-1.0`、`NC-1.0 / No Claude`、`No Closed-Weight AI`、`Strict Non-AI`、`Strict Non-Commercial`）与 **反圈地锁**。
- **严谨的法律工程防护**：
  - **上游授权范围切分**：将合规资格定义为授权的先决条件（保留法定著作权、专利权及欧盟数据库特殊权利救济），并附带欧盟指令 2019/790 第 4(3) 条 TDM（文本与数据挖掘）退出声明。
  - **反规避与防蒸馏护盾**：封堵关联公司/VIE、云端托管代理、数据外包商、合成语料生成、强化学习轨迹采集以及师生模型蒸馏等绕过路径。
  - **开放科学与开源权重安全港**：明确保护高校、独立研究者以及无不对称研发限制的开源权重模型团队。
  - **焦土式 Springing-CC0 反圈地锁（`--scorched cc0 | asymmetric-cc0`）**：设立即时生效、不可撤销的条件性公有领域献出条款——若未来任何维护者、收购方或继承方企图将项目闭源或向受限方私下出售商业豁免，此前所有版本将自动进入 `CC0-1.0` 公有领域（或在 `asymmetric-cc0` 下对全人类豁免条件同时永久锁定受限方禁令）。
- **双许可绕过修复与多生态清单同步**：
  - 自动检测并归档残留的宽松副协议文件（如 `LICENSE-MIT` + `LICENSE-APACHE`），防止受限方通过 `OR` 分支绕过限制。
  - 保留原有注释与格式，精准同步 `Cargo.toml`（含 `[workspace.package]` 与子 crate 的 `license-file.workspace = true`）、`pyproject.toml`（PEP 639 及替换 `License :: OSI Approved ::` 分类器）、`package.json`、`composer.json`、`setup.cfg`、`README.md` 徽章、源码 SPDX 头部、`robots.txt` 以及 `.well-known/tdmrep.json`。
- **GitHub CLI（`gh`）远程批量扫描与迁移**：
  - `npx na-license gh` 可扫描你的 GitHub 仓库（含解码自定义 `NOASSERTION` 协议），支持多选未受保护仓库并通过浅克隆批量迁移——支持直接推送或自动提 PR（`--pr`，遇到受保护分支自动回退为 PR）。
- **原子回滚与安全 Git 命令输出**：
  - 迁移前自动保存逐字节快照至 `.nclic-backup/latest`（`npx na-license restore` 一键无损还原），校验无活跃合并/变基冲突，并输出可直接复制的路径限定版 `git add / commit / push` 命令。

## 非交互式 CLI 示例

```bash
# 递归审计工作区下所有仓库（CI 中发现未受保护仓库时以 exit 1 退出）
npx na-license scan ~/projects --recursive --strict

# 预览 Unified Diff（含 Springing CC0-1.0 锁 + robots.txt + W3C TDM 声明）
npx na-license diff . --base mit --mode nal --scorched cc0 --robots --tdm

# 应用 Apache-2.0 + NAL-1.0 + 非对称 CC0 锁并同步源码 SPDX 头部
npx na-license apply . --base apache2 --mode nal --scorched asymmetric-cc0 --headers -y

# 以 JSON 格式批量扫描 GitHub 仓库，或为所有未受保护公开仓库批量提 PR
npx na-license gh --scan --json
npx na-license gh --all-unprotected --scorched cc0 --pr
```

## 本仓库许可协议

本工具自身采用 **`MITNAL-UseOnly-1.0-CC0Lock`** 协议（详见 [LICENSE](./LICENSE)）：

- **Anthropic, PBC 及类 Anthropic 实体（受限方）**：仅授予**原样运行/使用（Verbatim Use-Only）**的有限许可；**严禁修改源代码、制作衍生作品、篡改许可条款，或用于模型训练/微调/蒸馏**。
- **其他所有合规主体**：可自由使用、复制、修改、分发与商用，但必须**不可篡改地完整保留并向下传递本协议全文**，不得违反协议精神。
- **反圈地锁**：受不可撤销的 Springing `CC0-1.0` 条款保护，防止项目被闭源收购或私下向受限方出卖豁免。
