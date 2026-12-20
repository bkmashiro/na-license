import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN = path.resolve(__dirname, "../bin/nclic.mjs");

function runCli(args, opts = {}) {
  const res = spawnSync(process.execPath, [BIN, ...args], {
    cwd: opts.cwd || __dirname,
    env: { ...process.env, ...(opts.env || {}) },
    encoding: "utf8",
    timeout: 15000,
  });
  const expected = opts.expectCode ?? 0;
  assert.equal(
    res.status,
    expected,
    `CLI [${args.join(" ")}] exited ${res.status} != ${expected}\nSTDOUT:\n${res.stdout}\nSTDERR:\n${res.stderr}`
  );
  return res;
}

function runGit(cwd, args) {
  const res = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
  });
  assert.equal(res.status, 0, `git ${args.join(" ")} failed: ${res.stderr}`);
  return res.stdout.trim();
}

test("Default English primary i18n + Chinese --lang zh localization", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nclic_i18n_"));
  try {
    fs.writeFileSync(
      path.join(tmp, "LICENSE"),
      "MIT License\nCopyright (c) 2025 Acme Lab\nPermission is hereby granted, free of charge, without restriction...\n"
    );
    const enScan = runCli(["scan", tmp], { env: { NCLIC_LANG: "" } });
    assert.match(enScan.stdout, /Repository License Audit/);
    assert.match(enScan.stdout, /Auto-Matched Upgrade/);

    const zhScan = runCli(["scan", tmp, "--lang", "zh"]);
    assert.match(zhScan.stdout, /仓库协议与配置审计/);
    assert.match(zhScan.stdout, /自动匹配升级目标/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("Express auto-match on dual-licensed Rust Cargo workspace + byte-for-byte restore", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nclic_cargo_"));
  try {
    const subDir = path.join(tmp, "crates", "engine", "src");
    fs.mkdirSync(subDir, { recursive: true });

    const origMit =
      "MIT License\nCopyright (c) 2024-2025 Yuzhe\nPermission is hereby granted, free of charge, without restriction...\n";
    const origApache =
      "Apache License\nVersion 2.0, January 2004\nhttp://www.apache.org/licenses/\n";
    const origRootCargo = [
      "[workspace]",
      'members = ["crates/engine"]',
      "",
      "[workspace.package]",
      'version = "0.3.0"',
      "# Important workspace comment",
      'license = "MIT OR Apache-2.0"',
      "",
    ].join("\n");
    const origMemberCargo = [
      "[package]",
      'name = "engine"',
      "version.workspace = true",
      "license.workspace = true",
      "",
    ].join("\n");
    const origLibRs =
      "// SPDX-License-Identifier: MIT OR Apache-2.0\npub fn run() {}\n";

    fs.writeFileSync(path.join(tmp, "LICENSE-MIT"), origMit);
    fs.writeFileSync(path.join(tmp, "LICENSE-APACHE"), origApache);
    fs.writeFileSync(path.join(tmp, "Cargo.toml"), origRootCargo);
    fs.writeFileSync(
      path.join(tmp, "crates", "engine", "Cargo.toml"),
      origMemberCargo
    );
    fs.writeFileSync(path.join(subDir, "lib.rs"), origLibRs);

    runCli(["scan", tmp, "--strict"], { expectCode: 1 });

    const up = runCli(["-y", tmp, "--headers"]);
    assert.match(up.stdout, /LicenseRef-Apache-2\.0-NAL-1\.0/);
    assert.match(
      up.stdout,
      /knowledge belongs to all humankind and must never be monopolized/
    );

    assert.equal(fs.existsSync(path.join(tmp, "LICENSE")), true);
    assert.equal(fs.existsSync(path.join(tmp, "LICENSE-MIT")), false);
    assert.equal(fs.existsSync(path.join(tmp, "LICENSE-APACHE")), false);

    const newRootCargo = fs.readFileSync(path.join(tmp, "Cargo.toml"), "utf8");
    assert.match(newRootCargo, /# Important workspace comment/);
    assert.match(newRootCargo, /license-file = "LICENSE"/);
    assert.doesNotMatch(newRootCargo, /MIT OR Apache-2\.0/);

    const newMemCargo = fs.readFileSync(
      path.join(tmp, "crates", "engine", "Cargo.toml"),
      "utf8"
    );
    assert.match(newMemCargo, /license-file\.workspace = true/);

    const newLibRs = fs.readFileSync(path.join(subDir, "lib.rs"), "utf8");
    assert.match(newLibRs, /SPDX-License-Identifier: LicenseRef-Apache-2\.0-NAL-1\.0/);

    runCli(["scan", tmp, "--strict"], { expectCode: 0 });

    runCli(["restore", tmp]);
    assert.equal(fs.existsSync(path.join(tmp, "LICENSE")), false);
    assert.equal(fs.readFileSync(path.join(tmp, "LICENSE-MIT"), "utf8"), origMit);
    assert.equal(
      fs.readFileSync(path.join(tmp, "LICENSE-APACHE"), "utf8"),
      origApache
    );
    assert.equal(
      fs.readFileSync(path.join(tmp, "Cargo.toml"), "utf8"),
      origRootCargo
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("Scorched-Earth Springing CC0-1.0 & Asymmetric CC0 clause compilation + Python/TDM patching", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nclic_cc0_"));
  try {
    fs.writeFileSync(
      path.join(tmp, "pyproject.toml"),
      [
        "[project]",
        'name = "open-jepa"',
        'version = "1.0.0"',
        'license = { text = "MIT" }',
        'classifiers = ["License :: OSI Approved :: MIT License"]',
        "",
      ].join("\n")
    );
    fs.writeFileSync(path.join(tmp, "README.md"), "# Open JEPA\n");

    runCli([
      "apply",
      tmp,
      "--base",
      "mit",
      "--mode",
      "nal",
      "--scorched",
      "cc0",
      "--holder",
      "Open Science Collective",
      "--extra-excluded",
      "ClosedFrontier Corp.",
      "--robots",
      "--tdm",
      "-y",
    ]);

    const lic = fs.readFileSync(path.join(tmp, "LICENSE"), "utf8");
    assert.match(lic, /SPDX-License-Identifier: LicenseRef-MITNAL-1\.0-CC0Lock/);
    assert.match(lic, /Additional-Excluded-Entities: ClosedFrontier Corp\./);
    assert.match(lic, /IRREVOCABLE ANTI-ENCLOSURE LOCK \(SPRINGING CC0-1\.0 DEDICATION\)/);
    assert.match(lic, /SPDX-License-Identifier: CC0-1\.0/);
    assert.match(lic, /Anti-Circumvention, Cloud-Proxy & Synthetic-Distillation Shield/);

    const py = fs.readFileSync(path.join(tmp, "pyproject.toml"), "utf8");
    assert.match(py, /license = "LicenseRef-MITNAL-1\.0-CC0Lock"/);
    assert.match(py, /License :: Other\/Proprietary License/);

    const tdm = JSON.parse(
      fs.readFileSync(path.join(tmp, ".well-known", "tdmrep.json"), "utf8")
    );
    assert.equal(tdm[0]["tdm-reservation"], 1);
    assert.equal(tdm[0]["x-license-identifier"], "LicenseRef-MITNAL-1.0-CC0Lock");

    const asym = runCli([
      "show",
      "--base",
      "apache2",
      "--mode",
      "nal",
      "--scorched",
      "asymmetric-cc0",
    ]);
    assert.match(
      asym.stdout,
      /SPDX-License-Identifier: LicenseRef-Apache-2\.0-NAL-1\.0-AsymCC0Lock/
    );
    assert.match(asym.stdout, /IRREVOCABLE ASYMMETRIC ANTI-ENCLOSURE COMMONS LOCK/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("Git commit+push command execution, conflict guard, and PATH `claude` uninstall tip", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nclic_git_"));
  try {
    const bare = path.join(tmp, "origin.git");
    fs.mkdirSync(bare);
    runGit(bare, ["init", "--bare", "-b", "main"]);

    const repo = path.join(tmp, "app");
    fs.mkdirSync(repo);
    runGit(repo, ["init", "-b", "main"]);
    runGit(repo, ["config", "user.name", "Alice"]);
    runGit(repo, ["config", "user.email", "alice@example.com"]);
    runGit(repo, ["remote", "add", "origin", bare]);

    fs.writeFileSync(
      path.join(repo, "LICENSE"),
      "MIT License\nCopyright (c) 2026 Alice\nPermission is hereby granted, free of charge, without restriction...\n"
    );
    fs.writeFileSync(
      path.join(repo, "package.json"),
      '{\n  "name": "app",\n  "license": "MIT"\n}\n'
    );
    runGit(repo, ["add", "."]);
    runGit(repo, ["commit", "-m", "init"]);

    fs.writeFileSync(path.join(repo, "scratch.txt"), "wip");

    const brewBin = path.join(tmp, "homebrew", "bin");
    fs.mkdirSync(brewBin, { recursive: true });
    const fakeClaude = path.join(brewBin, "claude");
    fs.writeFileSync(fakeClaude, "#!/bin/sh\n", { mode: 0o755 });

    const res = runCli(["apply", repo, "-y", "--lang", "zh"], {
      env: { PATH: `${brewBin}${path.delimiter}${process.env.PATH}` },
    });
    assert.match(res.stdout, /brew uninstall --cask claude-code/);
    assert.match(res.stdout, /当前 Git 分支: main/);
    assert.match(res.stdout, /知识属于全人类，知识不应该被垄断/);

    const cmds = res.stdout
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => /^(git add |git commit |git push )/.test(l));
    assert.equal(cmds.length, 3);
    for (const c of cmds) {
      const r = spawnSync(c, { cwd: repo, shell: true, encoding: "utf8" });
      assert.equal(r.status, 0, `Command failed: ${c}\n${r.stderr}`);
    }

    const headFiles = runGit(repo, ["ls-tree", "-r", "--name-only", "HEAD"]).split(
      /\r?\n/
    );
    assert.ok(headFiles.includes("LICENSE"));
    assert.ok(!headFiles.includes("scratch.txt"));
    assert.ok(!headFiles.some((f) => f.includes(".nclic-backup")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("GitHub CLI (`gh`) remote repository scanning (including NOASSERTION decode), direct push & --pr workflow", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nclic_gh_e2e_"));
  try {
    const remoteAlpha = path.join(tmp, "remotes", "alice", "alpha.git");
    const remoteBeta = path.join(tmp, "remotes", "alice", "beta.git");
    fs.mkdirSync(remoteAlpha, { recursive: true });
    fs.mkdirSync(remoteBeta, { recursive: true });
    runGit(remoteAlpha, ["init", "--bare", "-b", "main"]);
    runGit(remoteBeta, ["init", "--bare", "-b", "main"]);

    const seedA = path.join(tmp, "seedA");
    fs.mkdirSync(seedA);
    runGit(seedA, ["init", "-b", "main"]);
    runGit(seedA, ["config", "user.name", "Alice"]);
    runGit(seedA, ["config", "user.email", "alice@example.com"]);
    fs.writeFileSync(
      path.join(seedA, "LICENSE"),
      "MIT License\nCopyright (c) 2026 Alice\nPermission is hereby granted, free of charge, without restriction...\n"
    );
    fs.writeFileSync(
      path.join(seedA, "package.json"),
      '{\n  "name": "alpha",\n  "license": "MIT"\n}\n'
    );
    runGit(seedA, ["add", "."]);
    runGit(seedA, ["commit", "-m", "init alpha"]);
    runGit(seedA, ["remote", "add", "origin", remoteAlpha]);
    runGit(seedA, ["push", "-u", "origin", "main"]);

    const betaLicText =
      "MIT + No AnthropicPBC-Like License (MITNAL-1.0)\nSPDX-License-Identifier: LicenseRef-MITNAL-1.0\nCopyright (c) 2026 Alice\n";
    const seedB = path.join(tmp, "seedB");
    fs.mkdirSync(seedB);
    runGit(seedB, ["init", "-b", "main"]);
    runGit(seedB, ["config", "user.name", "Alice"]);
    runGit(seedB, ["config", "user.email", "alice@example.com"]);
    fs.writeFileSync(path.join(seedB, "LICENSE"), betaLicText);
    runGit(seedB, ["add", "."]);
    runGit(seedB, ["commit", "-m", "init beta"]);
    runGit(seedB, ["remote", "add", "origin", remoteBeta]);
    runGit(seedB, ["push", "-u", "origin", "main"]);

    const mockGh = path.join(tmp, "mock-gh.mjs");
    const repoListJson = JSON.stringify([
      {
        nameWithOwner: "alice/alpha",
        name: "alpha",
        visibility: "PUBLIC",
        isFork: false,
        isArchived: false,
        licenseInfo: { spdxId: "MIT", name: "MIT License" },
        defaultBranchRef: { name: "main" },
        pushedAt: "2026-12-20T00:00:00Z",
        url: "https://github.com/alice/alpha",
      },
      {
        nameWithOwner: "alice/beta",
        name: "beta",
        visibility: "PUBLIC",
        isFork: false,
        isArchived: false,
        licenseInfo: { spdxId: "NOASSERTION", name: "Other" },
        defaultBranchRef: { name: "main" },
        pushedAt: "2026-12-20T00:00:00Z",
        url: "https://github.com/alice/beta",
      },
    ]);
    const betaBase64 = Buffer.from(betaLicText, "utf8").toString("base64");

    fs.writeFileSync(
      mockGh,
      `#!/usr/bin/env node
import { spawnSync } from "node:child_process";
const args = process.argv.slice(2);
if (args[0] === "--version") { console.log("gh version 2.65.0"); process.exit(0); }
if (args[0] === "auth" && args[1] === "status") { console.log("Logged in"); process.exit(0); }
if (args[0] === "repo" && args[1] === "list") { console.log(${JSON.stringify(
        repoListJson
      )}); process.exit(0); }
if (args[0] === "api" && args[1] === "repos/alice/beta/license") {
  console.log(${JSON.stringify(betaBase64)});
  process.exit(0);
}
if (args[0] === "repo" && args[1] === "clone") {
  const slug = args[2];
  const dest = args[3];
  const dashIdx = args.indexOf("--");
  const extraGitFlags = dashIdx !== -1 ? args.slice(dashIdx + 1) : ["--depth=1"];
  const remoteMap = {
    "alice/alpha": ${JSON.stringify(remoteAlpha)},
    "alice/beta": ${JSON.stringify(remoteBeta)},
  };
  const r = spawnSync("git", ["clone", ...extraGitFlags, remoteMap[slug], dest], { stdio: "inherit" });
  process.exit(r.status ?? 1);
}
if (args[0] === "pr" && args[1] === "create") {
  console.log("https://github.com/alice/alpha/pull/1");
  process.exit(0);
}
process.exit(1);
`,
      { mode: 0o755 }
    );

    const ghEnv = { NCLIC_GH_BIN: mockGh };

    const scanOut = runCli(["gh", "--scan", "--json"], { env: ghEnv });
    const scanned = JSON.parse(scanOut.stdout);
    assert.equal(scanned.length, 2);
    assert.equal(scanned[0].nameWithOwner, "alice/alpha");
    assert.equal(scanned[0].isProtected, false);
    assert.equal(scanned[1].nameWithOwner, "alice/beta");
    assert.equal(scanned[1].detectedLicense, "MITNAL-1.0 (Custom)");
    assert.equal(scanned[1].isProtected, true);

    const migOut = runCli(
      ["gh", "--all-unprotected", "--scorched", "cc0"],
      { env: ghEnv }
    );
    assert.match(migOut.stdout, /\[PUSHED\] alice\/alpha/);
    assert.match(migOut.stdout, /LicenseRef-MITNAL-1\.0-CC0Lock/);

    const verifyClone = path.join(tmp, "verifyAlpha");
    runGit(tmp, ["clone", "--branch", "main", remoteAlpha, verifyClone]);
    const pushedLic = fs.readFileSync(path.join(verifyClone, "LICENSE"), "utf8");
    assert.match(pushedLic, /LicenseRef-MITNAL-1\.0-CC0Lock/);
    const pushedPkg = JSON.parse(
      fs.readFileSync(path.join(verifyClone, "package.json"), "utf8")
    );
    assert.equal(pushedPkg.license, "SEE LICENSE IN LICENSE");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
