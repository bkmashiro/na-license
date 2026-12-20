# na-license — Repository License Auditor & NAL / NC License Switcher

[English](./README.md) | [简体中文](./README.zh-cn.md)

[![License: MITNAL-UseOnly-1.0-CC0Lock](https://img.shields.io/badge/License-MITNAL--UseOnly--1.0--CC0Lock-purple.svg)](LICENSE)

Zero-dependency (`dependencies: {}`) Node.js CLI & interactive TUI to audit local or GitHub repositories, fix package manifest / dual-license bypass issues, and switch cleanly to **NAL (`No AnthropicPBC-Like`)**, **NC (`MITNC` / `Non-Commercial`)**, or **Anti-Closed-AI** licenses — with optional **Scorched-Earth Springing-CC0** anti-enclosure locks.

## Quick Start (`npx` — Zero Install)

```bash
# 1. Default Express Mode: auto-detect current license & upgrade in 1 keypress
npx na-license

# 2. Zero-prompt instant auto-upgrade (e.g. MIT -> MITNAL-1.0, Apache/Dual -> Apache-2.0-NAL-1.0)
npx na-license -y

# 3. Advanced Interactive License Selector & Scorched-Earth CC0 Clause Builder
npx na-license config

# 4. Scan & batch-switch your GitHub repositories remotely via `gh` CLI
npx na-license gh

# 5. Switch UI language to Chinese (default primary language is English)
npx na-license --lang zh
```

*(When installed globally via `npm i -g na-license`, both `na-license` and the short alias `nal` are available.)*

## Key Capabilities

- **Two-Tier UX (1-Key Express + Modular Clause Configurator)**:
  - **Express Auto-Match**: Automatically matches your repo's existing base (`MIT` -> `MITNAL-1.0`, `Apache-2.0` or dual `MIT OR Apache-2.0` -> `Apache-2.0-NAL-1.0`, `BSD` -> `BSD-3-Clause-NAL-1.0`, `GPL/MPL` -> modular `NAL-Addendum-1.0`).
  - **Advanced Configurator (`npx na-license config`)**: Freely combine **Base Grant** (`Auto`, `MIT`, `Apache-2.0`, `BSD-3-Clause`, `Addendum`), **Exclusion Policy** (`NAL-1.0`, `NC-1.0 / No Claude`, `No Closed-Weight AI`, `Strict Non-AI`, `Strict Non-Commercial`), and **Scorched-Earth Anti-Enclosure Locks**.
- **Watertight Legal-Engineering Protections**:
  - **Upstream Scope Carve-Out**: Defines eligibility as an express condition precedent on the license grant (preserving statutory copyright, patent, and *sui generis* database remedies) plus EU Directive 2019/790 Art. 4(3) TDM opt-out.
  - **Anti-Circumvention & Distillation Shield**: Closes corporate Affiliate/VIE, cloud-hosted proxy, data-broker contractor, synthetic-corpus generation, RL rollout trace harvesting, and teacher-student distillation loopholes.
  - **Open-Science & Open-Weight Safe Harbor**: Protects universities, independent researchers, and teams releasing open-weight models free of asymmetric R&D restrictions.
  - **Scorched-Earth Springing-CC0 Lock (`--scorched cc0 | asymmetric-cc0`)**: Enacts a present, self-executing, irrevocable conditional dedication — if a maintainer, acquirer, or successor ever attempts to close-source the project or sell a private bilateral waiver to an Excluded Party, all prior releases automatically vest in `CC0-1.0` (or waive all conditions for humanity while keeping the Excluded Party ban permanently locked under `asymmetric-cc0`).
- **Dual-License Bypass & Multi-Ecosystem Manifest Sync**:
  - Detects and archives leftover sibling permissive files (`LICENSE-MIT` + `LICENSE-APACHE`) so Excluded Parties cannot bypass restrictions via an `OR` branch.
  - Preserves comments and formatting across `Cargo.toml` (including `[workspace.package]` and child crates' `license-file.workspace = true`), `pyproject.toml` (PEP 639 + replacing `License :: OSI Approved ::` Trove classifiers), `package.json`, `composer.json`, `setup.cfg`, `README.md` badges, source SPDX headers, `robots.txt`, and `.well-known/tdmrep.json`.
- **GitHub CLI (`gh`) Batch Remote Scanner & Switcher**:
  - `npx na-license gh` scans your GitHub repositories (including decoding custom `NOASSERTION` licenses), lets you multi-select unprotected repos, and migrates them via shallow temporary clones — pushing directly or opening a Pull Request (`--pr`, with automatic PR fallback on protected branches).
- **Atomic Rollback & Safe Git Snippet Output**:
  - Saves pre-migration snapshots to `.nclic-backup/latest` (`npx na-license restore` rolls back byte-for-byte), verifies the repo has no active Git merge/rebase conflicts, and prints pathspec-scoped `git add / commit / push` commands ready to copy-paste.

## Non-Interactive CLI Examples

```bash
# Audit all repositories recursively under a workspace (exit 1 in CI if unprotected)
npx na-license scan ~/projects --recursive --strict

# Preview Unified Diff with Springing CC0-1.0 Lock + robots.txt + W3C TDM reservation
npx na-license diff . --base mit --mode nal --scorched cc0 --robots --tdm

# Apply Apache-2.0 + NAL-1.0 + Asymmetric CC0 Lock + source header sync
npx na-license apply . --base apache2 --mode nal --scorched asymmetric-cc0 --headers -y

# Batch-scan your GitHub repos as JSON or open PRs for all unprotected public repos
npx na-license gh --scan --json
npx na-license gh --all-unprotected --scorched cc0 --pr
```

## License of This Repository

This tool itself is licensed under **`MITNAL-UseOnly-1.0-CC0Lock`** ([LICENSE](./LICENSE)):

- **Anthropic, PBC and AnthropicPBC-Like Entities (Restricted Parties)**: Granted a strictly limited **verbatim use-only** license to run unmodified copies of this tool; **source code modification, derivative works, license tampering, and AI model training/distillation are strictly prohibited**.
- **All Other Eligible Licensees**: Free to use, copy, modify, distribute, and commercialize, subject to **immutable license preservation and binding flow-down** — downstream forks may not strip, weaken, or violate the spirit of this License.
- **Anti-Enclosure Lock**: Protected by an irrevocable Springing `CC0-1.0` dedication against closed-source buyouts or private bilateral waivers.
