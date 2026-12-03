/**
 * The plannotator plugin installs its own program: a SessionStart `startup` hook (apps/hook/hooks/ensure-cli.sh,
 * ensure-cli.ps1 on Windows) starts the fork installer in binary-only mode when `plannotator` is missing, so
 * `claude plugin install plannotator@plannotator` is the whole setup on a fresh computer.
 *
 * What can regress: the hook running on every event instead of startup only; it touching an existing install;
 * the opt-out; its one JSON line no longer parsing (Claude Code would show it as text); it installing more than
 * the binary or from upstream instead of this fork; a second session starting a second download.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const pluginRoot = join(root, "apps/hook");
const hooks = JSON.parse(readFileSync(join(pluginRoot, "hooks/hooks.json"), "utf8"));
const startup = (hooks.hooks.SessionStart as Array<{ matcher?: string; hooks: Array<{ command: string; timeout?: number }> }>).filter(
  (entry) => entry.matcher === "startup",
);
const command = startup[0]?.hooks[0]?.command ?? "";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A sandbox HOME and plugin data folder, plus a PATH folder for stand-in programs. */
function sandbox() {
  const dir = mkdtempSync(join(tmpdir(), "plannotator-auto-install-"));
  dirs.push(dir);
  const bin = join(dir, "bin");
  mkdirSync(bin);
  return { dir, home: join(dir, "home"), data: join(dir, "data"), bin };
}

function stub(path: string, body: string) {
  writeFileSync(path, `#!/bin/sh\n${body}\n`);
  chmodSync(path, 0o755);
}

/** Runs the hook command the way Claude Code does on macOS and Linux (`sh -c`), with a clean environment. */
function run(box: ReturnType<typeof sandbox>, extraEnv: Record<string, string> = {}) {
  mkdirSync(box.home, { recursive: true });
  return spawnSync("/bin/sh", ["-c", command], {
    env: { PATH: `${box.bin}:/usr/bin:/bin`, HOME: box.home, CLAUDE_PLUGIN_ROOT: pluginRoot, CLAUDE_PLUGIN_DATA: box.data, ...extraEnv },
    encoding: "utf8",
    timeout: 10_000,
  });
}

/** Waits for the detached installer stand-in to leave its marker. */
async function waitFor(path: string) {
  for (let i = 0; i < 100 && !existsSync(path); i++) await Bun.sleep(50);
  return existsSync(path);
}

describe("the plugin's startup hook that installs a missing plannotator", () => {
  test("one command hook, on startup only, with a short timeout, beside the compact one", () => {
    expect(startup).toHaveLength(1);
    expect(startup[0]?.hooks).toHaveLength(1);
    expect(startup[0]?.hooks[0]?.timeout).toBeLessThanOrEqual(15);
    expect(command).toContain("ensure-cli.sh");
    expect(command).toContain("ensure-cli.ps1");
  });

  test("both scripts install from this fork, binary only", () => {
    const sh = readFileSync(join(pluginRoot, "hooks/ensure-cli.sh"), "utf8");
    const ps1 = readFileSync(join(pluginRoot, "hooks/ensure-cli.ps1"), "utf8");
    expect(sh).toContain("https://raw.githubusercontent.com/Vorivant/plannotator/main/scripts/install.sh");
    expect(sh).toContain("--minimal --non-interactive");
    expect(ps1).toContain("https://raw.githubusercontent.com/Vorivant/plannotator/main/scripts/install.ps1");
    expect(ps1).toContain("-Minimal -NonInteractive");
    for (const text of [sh, ps1]) expect(text).not.toContain("backnotprop");
  });

  const unix = process.platform === "win32" ? test.skip : test;

  unix("does nothing when plannotator is already on PATH", () => {
    const box = sandbox();
    stub(join(box.bin, "plannotator"), "exit 0");
    stub(join(box.bin, "curl"), `touch "${box.dir}/curl-ran"`);
    const result = run(box);
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("");
    expect(existsSync(join(box.dir, "curl-ran"))).toBe(false);
  });

  unix("does nothing when PLANNOTATOR_AUTO_INSTALL=0", () => {
    const box = sandbox();
    stub(join(box.bin, "curl"), `touch "${box.dir}/curl-ran"`);
    const result = run(box, { PLANNOTATOR_AUTO_INSTALL: "0" });
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("");
    expect(existsSync(join(box.dir, "curl-ran"))).toBe(false);
  });

  unix("missing: starts the installer once in the background and says so in one JSON line", async () => {
    const box = sandbox();
    // The curl stand-in "downloads" an installer that records its arguments.
    stub(
      join(box.bin, "curl"),
      `out=""; while [ $# -gt 0 ]; do [ "$1" = -o ] && out="$2"; shift; done
printf '%s\\n' 'echo "$@" > "${box.dir}/installer-args"' > "$out"`,
    );
    const first = run(box);
    expect(first.status).toBe(0);
    expect(JSON.parse(first.stdout).systemMessage).toContain("installing its program in the background");
    expect(await waitFor(join(box.dir, "installer-args"))).toBe(true);
    expect(readFileSync(join(box.dir, "installer-args"), "utf8").trim()).toBe("--minimal --non-interactive");

    rmSync(join(box.dir, "installer-args"));
    const second = run(box);
    expect(JSON.parse(second.stdout).systemMessage).toContain("still installing");
    await Bun.sleep(300);
    expect(existsSync(join(box.dir, "installer-args"))).toBe(false);
  });

  unix("installed in ~/.local/bin but not on PATH: says how to fix it, installs nothing", () => {
    const box = sandbox();
    mkdirSync(join(box.home, ".local/bin"), { recursive: true });
    stub(join(box.home, ".local/bin/plannotator"), "exit 0");
    stub(join(box.bin, "curl"), `touch "${box.dir}/curl-ran"`);
    const result = run(box);
    expect(JSON.parse(result.stdout).systemMessage).toContain("not on PATH");
    expect(existsSync(join(box.dir, "curl-ran"))).toBe(false);
  });
});
