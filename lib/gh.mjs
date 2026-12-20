import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { detectLicenseText, scanRepo } from "./scanner.mjs";
import { applyEdits, planMigration } from "./patcher.mjs";

function ghBin() {
  return process.env.NCLIC_GH_BIN || "gh";
}

function runCmd(bin, args, opts = {}) {
  const res = spawnSync(bin, args, {
    encoding: "utf8",
    timeout: opts.timeout ?? 30000,
    cwd: opts.cwd,
  });
  return {
    error: res.error || null,
    code: res.status ?? 1,
    stdout: (res.stdout || "").trim(),
    stderr: (res.stderr || "").trim(),
  };
}

/**
 * Verify `gh` CLI installation and active authentication status.
 */
export function checkGhStatus() {
  const bin = ghBin();
  const ver = runCmd(bin, ["--version"], { timeout: 5000 });
  if (ver.error || ver.code !== 0) {
    return {
      installed: false,
      authenticated: false,
      message:
        "GitHub CLI (`gh`) is not installed or not in PATH. Install from https://cli.github.com/ and run `gh auth login`.",
      messageZh:
        "未检测到 GitHub CLI (`gh`)。请先安装 https://cli.github.com/ 并执行 `gh auth login` 登录。",
    };
  }
  const auth = runCmd(bin, ["auth", "status"], { timeout: 8000 });
  if (auth.code !== 0) {
    return {
      installed: true,
      authenticated: false,
      message:
        "GitHub CLI (`gh`) is not authenticated. Run `gh auth login` first.",
      messageZh:
        "GitHub CLI (`gh`) 尚未登录授权，请先在终端运行 `gh auth login`。",
    };
  }
  return {
    installed: true,
    authenticated: true,
    version: ver.stdout.split(/\r?\n/)[0],
  };
}

/**
 * Inspect custom `NOASSERTION` GitHub license content via `gh api` so repos
 * already using MITNAL / MITNC / Non-AI licenses are accurately identified.
 */
function probeCustomRemoteLicense(nameWithOwner) {
  const bin = ghBin();
  const res = runCmd(
    bin,
    ["api", `repos/${nameWithOwner}/license`, "--jq", ".content"],
    { timeout: 8000 }
  );
  if (res.code !== 0 || !res.stdout) return null;
  try {
    const decoded = Buffer.from(
      res.stdout.replace(/\s+/g, ""),
      "base64"
    ).toString("utf8");
    return detectLicenseText(decoded).detectedType;
  } catch {
    return null;
  }
}

/**
 * List the authenticated user's (or specified owner's) GitHub repositories
 * and inspect their current license settings via `gh repo list`.
 */
export function listGithubRepos(opts = {}) {
  const bin = ghBin();
  const limit = Number(opts.limit || 50);
  const args = ["repo", "list"];
  if (opts.owner) {
    args.push(opts.owner);
  }
  args.push(
    "--limit",
    String(limit),
    "--json",
    "nameWithOwner,name,visibility,isFork,isArchived,licenseInfo,defaultBranchRef,pushedAt,url"
  );
  if (!opts.includeForks) {
    args.push("--source");
  }
  if (!opts.includeArchived) {
    args.push("--no-archived");
  }
  if (opts.visibility === "public" || opts.visibility === "private") {
    args.push("--visibility", opts.visibility);
  }

  const res = runCmd(bin, args, { timeout: 20000 });
  if (res.code !== 0) {
    throw new Error(res.stderr || res.stdout || "Failed to run `gh repo list`");
  }

  const rawList = JSON.parse(res.stdout || "[]");
  return rawList.map((item) => {
    const spdx = item.licenseInfo?.spdxId || null;
    const licName = item.licenseInfo?.name || null;
    let detectedLicense = spdx || licName || "Unlicensed";

    if (spdx === "NOASSERTION" || licName === "Other") {
      const probed = probeCustomRemoteLicense(item.nameWithOwner);
      detectedLicense = probed ? `${probed} (Custom)` : "Custom / Other";
    }

    const low = detectedLicense.toLowerCase();
    const isProtected =
      low.includes("nal") ||
      low.includes("mitnc") ||
      low.includes("nc-1.0") ||
      low.includes("noclosedai") ||
      low.includes("nonai") ||
      low.includes("non-ai") ||
      low.includes("noncommercial");

    return {
      nameWithOwner: item.nameWithOwner,
      name: item.name,
      visibility: (item.visibility || "PUBLIC").toUpperCase(),
      isFork: Boolean(item.isFork),
      isArchived: Boolean(item.isArchived),
      defaultBranch: item.defaultBranchRef?.name || "main",
      pushedAt: item.pushedAt || "",
      url: item.url || `https://github.com/${item.nameWithOwner}`,
      githubSpdx: spdx,
      detectedLicense,
      isProtected,
    };
  });
}

/**
 * Shallow-clone a GitHub repository into a clean temporary directory, apply
 * full license + manifest + dual-license-cleanup patches, and commit & push
 * (either directly to default branch or via Pull Request when `usePr` is true).
 */
export function migrateGithubRepo(repoInfo, migrationOpts = {}) {
  const bin = ghBin();
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), "nclic_gh_"));

  try {
    const cloneDir = path.join(tmpBase, repoInfo.name || "repo");
    const defaultBranch = repoInfo.defaultBranch || "main";
    const gitCloneFlags = ["--depth=1", "--branch", defaultBranch];
    const cloneRes = runCmd(
      bin,
      ["repo", "clone", repoInfo.nameWithOwner, cloneDir, "--", ...gitCloneFlags],
      { timeout: 60000 }
    );
    if (cloneRes.code !== 0) {
      return {
        repo: repoInfo.nameWithOwner,
        status: "error",
        message: `Clone failed: ${cloneRes.stderr || cloneRes.stdout}`,
      };
    }

    const audit = scanRepo(cloneDir, migrationOpts.lang || "en");
    const { meta, edits } = planMigration(audit, migrationOpts);

    if (edits.length === 0) {
      return {
        repo: repoInfo.nameWithOwner,
        status: "skipped",
        spdxId: meta.spdxId,
        changedFiles: [],
        message: `Already up to date (${meta.spdxId})`,
      };
    }

    if (migrationOpts.dryRun) {
      return {
        repo: repoInfo.nameWithOwner,
        status: "dry-run",
        spdxId: meta.spdxId,
        changedFiles: edits.map((e) => e.relPath),
        edits,
        message: `Dry-run: ${edits.length} file(s) would be updated to ${meta.spdxId}`,
      };
    }

    applyEdits(cloneDir, edits, false);

    const uName = runCmd("git", ["-C", cloneDir, "config", "user.name"]);
    if (uName.code !== 0 || !uName.stdout) {
      runCmd("git", [
        "-C",
        cloneDir,
        "config",
        "user.name",
        audit.inferredHolder || "nclic",
      ]);
    }
    const uMail = runCmd("git", ["-C", cloneDir, "config", "user.email"]);
    if (uMail.code !== 0 || !uMail.stdout) {
      runCmd("git", [
        "-C",
        cloneDir,
        "config",
        "user.email",
        "noreply@users.noreply.github.com",
      ]);
    }

    const prBranch = `chore/license-${meta.slug.toLowerCase()}`;
    if (migrationOpts.usePr) {
      const co = runCmd("git", ["-C", cloneDir, "checkout", "-b", prBranch]);
      if (co.code !== 0) {
        return {
          repo: repoInfo.nameWithOwner,
          status: "error",
          message: `Branch creation failed: ${co.stderr}`,
        };
      }
    }

    const changedPaths = [...new Set(edits.map((e) => e.relPath))];
    const addRes = runCmd("git", ["-C", cloneDir, "add", "-A", "--", ...changedPaths]);
    if (addRes.code !== 0) {
      return {
        repo: repoInfo.nameWithOwner,
        status: "error",
        message: `git add failed: ${addRes.stderr}`,
      };
    }

    const commitMsg = `chore(license): switch license to ${meta.spdxId}`;
    const commitRes = runCmd("git", ["-C", cloneDir, "commit", "-m", commitMsg]);
    if (commitRes.code !== 0) {
      return {
        repo: repoInfo.nameWithOwner,
        status: "error",
        message: `git commit failed: ${commitRes.stderr || commitRes.stdout}`,
      };
    }

    const targetBranch = migrationOpts.usePr ? prBranch : defaultBranch;
    let pushRes = runCmd(
      "git",
      ["-C", cloneDir, "push", "-u", "origin", `HEAD:refs/heads/${targetBranch}`],
      { timeout: 45000 }
    );

    let fellBackToPr = false;
    if (pushRes.code !== 0 && !migrationOpts.usePr) {
      const coFallback = runCmd("git", ["-C", cloneDir, "checkout", "-b", prBranch]);
      if (coFallback.code === 0) {
        pushRes = runCmd(
          "git",
          ["-C", cloneDir, "push", "-u", "origin", `HEAD:refs/heads/${prBranch}`],
          { timeout: 45000 }
        );
        if (pushRes.code === 0) {
          fellBackToPr = true;
        }
      }
    }

    if (pushRes.code !== 0) {
      return {
        repo: repoInfo.nameWithOwner,
        status: "error",
        message: `git push failed: ${pushRes.stderr || pushRes.stdout}`,
      };
    }

    if (migrationOpts.usePr || fellBackToPr) {
      const prBody = [
        `## Summary`,
        `Automated license & manifest migration to **${meta.title}** (\`${meta.spdxId}\`) via \`nclic\`.`,
        "",
        `### Updated Files`,
        ...changedPaths.map((p) => `- \`${p}\``),
      ].join("\n");
      const prRes = runCmd(
        bin,
        [
          "pr",
          "create",
          "--repo",
          repoInfo.nameWithOwner,
          "--head",
          prBranch,
          "--title",
          commitMsg,
          "--body",
          prBody,
        ],
        { cwd: cloneDir, timeout: 20000 }
      );
      return {
        repo: repoInfo.nameWithOwner,
        status: "pr-created",
        spdxId: meta.spdxId,
        branch: prBranch,
        prUrl: prRes.code === 0 ? prRes.stdout : "",
        changedFiles: changedPaths,
        message:
          prRes.code === 0
            ? `Opened PR (${prRes.stdout})`
            : `Pushed branch ${prBranch} (run \`gh pr create\` to open PR)`,
      };
    }

    return {
      repo: repoInfo.nameWithOwner,
      status: "pushed",
      spdxId: meta.spdxId,
      branch: targetBranch,
      changedFiles: changedPaths,
      message: `Pushed ${changedPaths.length} file(s) to ${targetBranch} -> ${meta.spdxId}`,
    };
  } finally {
    fs.rmSync(tmpBase, { recursive: true, force: true });
  }
}
