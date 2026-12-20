# na-license

[English](./README.md) | [简体中文](./README.zh-cn.md)

[![License: MITNAL-UseOnly-1.0-CC0Lock](https://img.shields.io/badge/License-MITNAL--UseOnly--1.0--CC0Lock-purple.svg)](LICENSE)

**一行命令把你的开源仓库切换为 NAL（No AnthropicPBC-Like）或 NC 协议，同时堵住双许可和包配置漏洞。**

## 一键使用

```bash
# 自动识别当前协议并一键升级
npx na-license

# 跳过确认直接升级
npx na-license -y

# 通过 gh 批量扫描并切换你的 GitHub 仓库
npx na-license gh

# 手动选择基础协议、排除策略和反圈地锁
npx na-license config

# 使用中文界面
npx na-license --lang zh

# 无损回滚上一次修改
npx na-license restore
```

*（如果用 `npm i -g na-license` 全局安装，可以直接运行 `na-license` 或短命令 `nal`。）*

## 一键复制给 AI Agent 的 Prompt

把下面这段直接粘贴给你的 Coding Agent，它就会自动用 `na-license` 帮你审计并迁移当前仓库：

```text
请使用 `npx na-license`（https://github.com/bkmashiro/na-license）审计当前仓库的许可证和包配置清单（先运行 `npx na-license scan .`），再用 `npx na-license diff . --mode nal` 预览切换到 NAL 协议的改动（包括残留双许可文件和清单字段），把改动摘要列给我确认；我确认后再执行 `npx na-license -y` 完成迁移并检查结果。
```

## 为什么做这个工具

大多数开源项目默认挂了 MIT 或 Apache-2.0，这意味着封闭前沿 AI 公司（如 Anthropic 及同类闭源守门公司）可以免费拿你的代码、论文和数据集去训练闭源模型——同时反过来限制外部研究者做底层研发，或者游说打压开源权重模型。

想给仓库换协议，手动改非常麻烦且容易留后门：
- 仓库里残留的 `LICENSE-MIT` / `LICENSE-APACHE` 会形成 `OR` 绕过分支，受限方可以直接选旧协议。
- `Cargo.toml`、`pyproject.toml`、`package.json`、`composer.json`、`setup.cfg` 里往往还写着旧的 `MIT` / `Apache-2.0` 和 OSI 分类标签。
- GitHub 上几十个仓库一个个改太费时间。

## 它能帮你做什么

1. **审计仓库现状**：自动识别当前协议、残留的副协议文件，以及 Rust / Python / JS / PHP 项目的清单配置。
2. **自动匹配并升级协议**：按现有基础协议一键升级（`MIT` -> `MITNAL-1.0`、`Apache-2.0` 或双许可 -> `Apache-2.0-NAL-1.0`、`BSD` -> `BSD-3-Clause-NAL-1.0`、`GPL/MPL` -> `NAL-Addendum-1.0`）；也可以手动自由组合排除策略（`NAL`、`NC / No Claude`、`禁止闭源权重 AI`、`严格非 AI`、`非商业`）和可选的 **Springing CC0-1.0 反圈地锁**（若未来有人试图闭源或私下卖豁免，此前版本自动进入公有领域）。
3. **自动堵漏洞**：归档残留的宽松副协议文件，无损更新包清单（保留原注释和格式），并可选写入 `robots.txt`、`.well-known/tdmrep.json` 爬虫/TDM 退出声明及源码 SPDX 头部。
4. **批量迁移 GitHub 仓库**：直接调用本机 `gh` CLI 扫描名下仓库，批量推送或自动提 PR。
5. **随时无损回滚**：改动前自动备份到 `.nclic-backup/latest`，执行 `npx na-license restore` 即可逐字节还原。

## 更多命令示例

```bash
# 递归检查目录下所有仓库（发现未受保护仓库时返回 exit 1，适合接入 CI）
npx na-license scan ~/projects --recursive --strict

# 预览 diff（含 Springing CC0 锁 + robots.txt + W3C TDM 退出声明）
npx na-license diff . --base mit --mode nal --scorched cc0 --robots --tdm

# 给名下所有未受保护的公开 GitHub 仓库批量提 PR
npx na-license gh --all-unprotected --scorched cc0 --pr
```

## 本仓库协议

本仓库自身采用 **`MITNAL-UseOnly-1.0-CC0Lock`**（详见 [LICENSE](./LICENSE)）：

- **Anthropic, PBC 及同类闭源守门公司**：可以原样运行使用本工具，但**禁止修改源代码、制作衍生品，或用于模型训练/蒸馏**。
- **其他所有人**：可以自由使用、修改、分发和商用，但必须完整保留本协议且不得违反协议精神（禁止删改条款或换壳重许可）。
- **反圈地锁**：如果未来任何人试图将本项目闭源或私下向受限方出卖豁免，此前所有版本自动进入 `CC0-1.0` 公有领域。
