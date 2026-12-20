# na-license

[English](./README.md) | [简体中文](./README.zh-cn.md)

[![License: MITNAL-UseOnly-1.0-CC0Lock](https://img.shields.io/badge/License-MITNAL--UseOnly--1.0--CC0Lock-purple.svg)](LICENSE)

**One command to switch your open-source repos to NAL (No AnthropicPBC-Like) or NC licenses — without leaving dual-license loopholes behind.**

## One-Command Usage

```bash
# Auto-detect your repo's current license and upgrade in one step
npx na-license

# Upgrade immediately without prompts
npx na-license -y

# Batch-scan and switch your GitHub repositories via `gh`
npx na-license gh

# Pick base license, exclusion policy, and anti-enclosure lock manually
npx na-license config

# Chinese UI
npx na-license --lang zh

# Roll back the last migration byte-for-byte
npx na-license restore
```

*(Install globally with `npm i -g na-license` to use `na-license` or the short alias `nal`.)*

## Copy-Paste Prompt for Your AI Agent

Paste this directly into your coding agent to audit and migrate the current repo (or your GitHub repos) using `na-license`:

```text
Use `npx na-license` (https://github.com/bkmashiro/na-license) to audit this repository's license and package manifests (`npx na-license scan .`), preview the NAL migration diff (`npx na-license diff . --mode nal`), and show me what will change (including any dual-license leftovers or manifest files). Once I confirm, apply the migration with `npx na-license -y` and verify the repo is clean.
```

## Why

Most open-source projects default to MIT or Apache-2.0. That lets closed-weight frontier AI companies (such as Anthropic and similar gatekeepers) freely ingest your code, papers, and datasets into proprietary models — even while they restrict external researchers from doing pretraining/architecture R&D or lobby against open-weight models.

Manually switching a repository's license is tedious and error-prone:
- Leaving a sibling `LICENSE-MIT` or `LICENSE-APACHE` file creates an `OR` loophole that lets excluded parties bypass your new license.
- Package manifests (`Cargo.toml`, `pyproject.toml`, `package.json`, `composer.json`, `setup.cfg`) still declare `MIT` / `Apache-2.0` and OSI Trove classifiers.
- Updating dozens of repos on GitHub one by one takes forever.

## What `na-license` Does

1. **Audits your repo** — detects your current license, dual-license leftovers, and manifest files across Rust, Python, JS/TS, and PHP.
2. **Matches & upgrades your license** — automatically maps your existing base license (`MIT` -> `MITNAL-1.0`, `Apache-2.0` / dual `MIT OR Apache-2.0` -> `Apache-2.0-NAL-1.0`, `BSD` -> `BSD-3-Clause-NAL-1.0`, `GPL/MPL` -> `NAL-Addendum-1.0`), or lets you mix and match base grants, exclusion policies (`NAL`, `NC / No Claude`, `No Closed-Weight AI`, `Strict Non-AI`, `Non-Commercial`), and an optional **Springing CC0-1.0** anti-enclosure lock (which releases prior versions into the public domain if anyone ever tries to close-source the project or sell a private waiver).
3. **Closes loopholes automatically** — archives leftover permissive `LICENSE-*` files, updates manifest metadata without wrecking comments/formatting, and optionally adds `robots.txt` / `.well-known/tdmrep.json` TDM opt-outs and SPDX headers.
4. **Batch-migrates your GitHub repos** — uses your local `gh` CLI to scan all your repos and push changes or open PRs in one pass.
5. **Reversible** — saves a snapshot to `.nclic-backup/latest` before touching anything, so `npx na-license restore` rolls back byte-for-byte.

## More CLI Examples

```bash
# Check all repos under a folder (exits 1 in CI if any repo is unprotected)
npx na-license scan ~/projects --recursive --strict

# Preview diff with Springing CC0 lock + robots.txt + W3C TDM opt-out
npx na-license diff . --base mit --mode nal --scorched cc0 --robots --tdm

# Open PRs for all unprotected public repos on your GitHub account
npx na-license gh --all-unprotected --scorched cc0 --pr
```

## License

This repository uses **`MITNAL-UseOnly-1.0-CC0Lock`** ([LICENSE](./LICENSE)):

- **Anthropic, PBC and similar closed-weight gatekeepers**: may run unmodified copies of this tool as-is, but **cannot modify the source code, make derivatives, or use it for model training/distillation**.
- **Everyone else**: free to use, modify, distribute, and commercialize, as long as you keep this license intact and do not violate its spirit (no stripping terms or re-licensing away protections).
- **Anti-enclosure lock**: if anyone ever tries to close-source this project or sell a private exception to a restricted party, all prior versions automatically vest in `CC0-1.0`.
