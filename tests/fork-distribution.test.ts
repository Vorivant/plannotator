/**
 * This fork (Vorivant/plannotator) publishes its own releases (FORK.md), so an
 * install or an update must never fetch upstream's builds: that would replace
 * the fork's binary, and its changes, with upstream's. The update check, the
 * update wrapper, the install scripts and every install or update command the
 * app shows name this repository. After a merge from upstream, a new line
 * that points an install or update back at upstream fails here.
 *
 * Nor does the fork run upstream's deploys: it has none of the sites or their
 * credentials, so a Deploy job that ran here would only fail at its login.
 */
import { describe, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { installScriptUrl } from "../packages/server/auto-update";
import { releaseDownloadUrl } from "../packages/server/update-prepare";
import { DEFAULT_RELEASE_API_URL, DEFAULT_RELEASE_PAGE_URL, installCommandFor, releaseUrlFor } from "../packages/shared/update-check";

const ROOT = resolve(import.meta.dir, "..");
const FORK = "Vorivant/plannotator";
const RAW = `https://raw.githubusercontent.com/${FORK}/main/scripts`;

describe("this fork's installs and updates come from this fork", () => {
  test("the update check reads this fork's releases", () => {
    expect(DEFAULT_RELEASE_API_URL).toBe(`https://api.github.com/repos/${FORK}/releases/latest`);
    expect(DEFAULT_RELEASE_PAGE_URL).toBe(`https://github.com/${FORK}/releases/latest`);
    expect(releaseUrlFor("0.29.12")).toBe(`https://github.com/${FORK}/releases/tag/v0.29.12`);
  });

  test("the update wrapper runs this fork's install scripts and downloads its binaries", () => {
    expect(installScriptUrl("linux", {})).toBe(`${RAW}/install.sh`);
    expect(installScriptUrl("darwin", {})).toBe(`${RAW}/install.sh`);
    expect(installScriptUrl("win32", {})).toBe(`${RAW}/install.ps1`);
    expect(releaseDownloadUrl({})).toBe(`https://github.com/${FORK}/releases/download`);
  });

  test("the install command a person copies runs this fork's install script", () => {
    expect(installCommandFor("linux")).toBe(`curl -fsSL ${RAW}/install.sh | bash`);
    expect(installCommandFor("win32")).toBe(`irm ${RAW}/install.ps1 | iex`);
    expect(installCommandFor("win32", ["skip-codex"])).toStartWith(`& ([scriptblock]::Create((irm ${RAW}/install.ps1)))`);
  });

  test("the three install scripts download from this fork", () => {
    const read = (name: string) => readFileSync(resolve(ROOT, "scripts", name), "utf-8");
    expect(read("install.sh")).toMatch(/^REPO="Vorivant\/plannotator"$/m);
    expect(read("install.ps1")).toMatch(/^\$repo = "Vorivant\/plannotator"\r?$/m);
    expect(read("install.cmd")).toMatch(/^set "REPO=Vorivant\/plannotator"\r?$/m);
  });

  test("no shipped source sends an install or an update to upstream", () => {
    // Upstream's installer one-liners, release pages and downloads, release
    // API, marketplace and skills source.
    const upstream =
      /plannotator\.ai\/install\.|github\.com\/backnotprop\/plannotator\/releases|api\.github\.com\/repos\/backnotprop\/plannotator|marketplace add backnotprop\/plannotator|skills add backnotprop\/plannotator/;
    // Docs, the marketing site and tests describe upstream or fake it. The two
    // Inbox feedback files link the upstream releases that fixed known issues.
    const skipped = (path: string) =>
      /\.(md|mdx)$/.test(path) ||
      path.startsWith("apps/marketing/") ||
      path.startsWith("tests/") ||
      /\.test\.[cm]?[jt]sx?$/.test(path) ||
      path === "packages/inbox/feedbackKnown.ts" ||
      path === "packages/inbox/feedbackSearch.data.json";
    const files = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf-8", maxBuffer: 64 * 1024 * 1024 })
      .split("\0")
      .filter((path) => path && !skipped(path) && /\.(ts|tsx|js|mjs|cjs|json|sh|ps1|cmd|yml|yaml|html)$/.test(path));
    const offenders: string[] = [];
    for (const path of files) {
      let text: string;
      try {
        text = readFileSync(resolve(ROOT, path), "utf-8");
      } catch {
        continue; // a file the checkout does not have (a sparse checkout)
      }
      text.split("\n").forEach((line, i) => {
        if (upstream.test(line)) offenders.push(`${path}:${i + 1}: ${line.trim().slice(0, 160)}`);
      });
    }
    expect(offenders).toEqual([]);
  });
});

describe("this fork never runs upstream's deploys", () => {
  test("Deploy's first jobs run only in the upstream repository, and every other job waits on them", () => {
    type Job = { if?: string; needs?: string | string[] };
    const { jobs } = Bun.YAML.parse(readFileSync(resolve(ROOT, ".github/workflows/deploy.yml"), "utf-8")) as { jobs: Record<string, Job> };
    const upstreamOnly = /(^|&& )github\.repository == 'backnotprop\/plannotator'( &&|$)/;
    for (const [id, job] of Object.entries(jobs)) {
      const condition = (job.if ?? "").replace(/\s+/g, " ").trim();
      if (job.needs === undefined) expect(condition, id).toMatch(upstreamOnly);
      else expect(condition, id).not.toContain("always()");
    }
  });
});
