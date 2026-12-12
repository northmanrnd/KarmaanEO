import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, renameSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { verifyIdentity, run } from "../packages/desktop/scripts/verify-macos-identity.cjs";

export function assertStopped(processes, paths) {
  if (
    processes
      .split("\n")
      .some((line) => paths.some((app) => line.trimStart().startsWith(`${app}/Contents/`)))
  ) {
    throw new Error(
      "KarmaanEO or its helpers are still running. Finish active work, stop the managed daemon in Settings, then quit the app and retry.",
    );
  }
}

export function assertNoOpenExecutables(apps, spawn = spawnSync, list = readdirSync) {
  const executables = [];
  for (const app of apps) {
    const frameworks = join(app, "Contents/Frameworks");
    const bundles = [
      app,
      ...list(frameworks)
        .filter((name) => name.endsWith(".app"))
        .map((name) => join(frameworks, name)),
    ];
    for (const bundle of bundles) {
      const directory = join(bundle, "Contents/MacOS");
      executables.push(...list(directory).map((name) => join(directory, name)));
    }
  }
  // process.title renames the daemon/supervisor in ps; mapped executable files
  // still identify the bundle they are running from.
  const result = spawn("/usr/sbin/lsof", ["-n", "-P", "-t", "--", ...executables], {
    encoding: "utf8",
  });
  if (result.error || ![0, 1].includes(result.status) || result.stderr?.trim()) {
    throw new Error(
      `Cannot verify stopped helpers: ${result.error?.message || result.stderr || result.status}`,
    );
  }
  if (result.status === 0 || result.stdout?.trim()) {
    throw new Error(
      "KarmaanEO executables are still in use, including a possible renamed daemon/supervisor. Stop the managed daemon and quit the app before retrying.",
    );
  }
}

export function replaceBundles(staged, destination, backup, rename = renameSync) {
  rename(destination, backup);
  try {
    rename(staged, destination);
  } catch (error) {
    rename(backup, destination);
    throw error;
  }
}

export function install(candidate, { migrate = false, check = false } = {}) {
  if (process.platform !== "darwin") throw new Error("macOS is required");
  const destination = "/Applications/KarmaanEO.app";
  candidate = resolve(candidate);
  if (candidate === destination || candidate.startsWith(`${destination}/`))
    throw new Error("Choose a staged app outside the installed bundle");
  if (!existsSync(destination)) throw new Error("This command upgrades an existing installation");
  const options = { installed: destination, migrate, expectedTeam: process.env.APPLE_TEAM_ID };
  // Verify before copying, and again on the exact staged bytes before replacement.
  verifyIdentity(candidate, options);
  run("/usr/sbin/spctl", ["--assess", "--type", "execute", "--verbose=2", candidate]);
  run("/usr/bin/xcrun", ["stapler", "validate", candidate]);
  if (check) return;
  assertStopped(run("/bin/ps", ["-axo", "comm="]), [destination, candidate]);
  assertNoOpenExecutables([destination, candidate]);
  const staging = mkdtempSync(join(dirname(destination), ".karmaaneo-upgrade-"));
  const staged = join(staging, "KarmaanEO.app");
  const backup = join(staging, "previous.app");
  let replaced = false;
  try {
    run("/usr/bin/ditto", [candidate, staged]);
    verifyIdentity(staged, options);
    run("/usr/sbin/spctl", ["--assess", "--type", "execute", "--verbose=2", staged]);
    run("/usr/bin/xcrun", ["stapler", "validate", staged]);
    assertStopped(run("/bin/ps", ["-axo", "comm="]), [destination, candidate]);
    assertNoOpenExecutables([destination, candidate]);
    replaceBundles(staged, destination, backup);
    replaced = true;
    console.log(
      `Installed verified app. Previous bundle retained at ${backup}. Open /Applications/KarmaanEO.app and verify workspace access before resuming agents.`,
    );
    if (migrate)
      console.log(
        "One-time identity migration: macOS may require fresh folder/Full Disk Access approval. See docs/macos-upgrades.md.",
      );
  } finally {
    // Never remove the only remaining old bundle if rollback itself failed.
    if (!replaced && !existsSync(backup)) rmSync(staging, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const args = process.argv.slice(2);
    const paths = args.filter((arg) => !arg.startsWith("--"));
    if (
      paths.length !== 1 ||
      args.some((arg) => arg.startsWith("--") && !["--check", "--migrate-from-adhoc"].includes(arg))
    ) {
      throw new Error(
        "Usage: node scripts/install-macos-upgrade.mjs <candidate.app> [--check] [--migrate-from-adhoc]",
      );
    }
    install(paths[0], {
      check: args.includes("--check"),
      migrate: args.includes("--migrate-from-adhoc"),
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
