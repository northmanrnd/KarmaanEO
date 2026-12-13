const { spawnSync } = require("node:child_process");
const { readdirSync } = require("node:fs");
const path = require("node:path");

const APP_ID = "com.karmaan.karmaaneo";

function run(command, args) {
  const result = spawnSync(command, args, { encoding: "utf8" });
  if (result.error || result.status !== 0) {
    throw new Error(
      `${command} failed: ${result.error?.message || result.stderr || result.stdout}`,
    );
  }
  return `${result.stdout || ""}\n${result.stderr || ""}`;
}

function inspect(app, execute = run) {
  execute("/usr/bin/codesign", ["--verify", "--deep", "--strict", "--all-architectures", app]);
  const details = execute("/usr/bin/codesign", ["-d", "-r-", "--verbose=4", app]);
  const field = (name) => details.match(new RegExp(`^${name}=(.+)$`, "m"))?.[1];
  const requirement = details.match(/^(?:# )?designated => (.+)$/m)?.[1];
  if (!requirement) throw new Error(`Missing designated requirement: ${app}`);
  return {
    id: field("Identifier"),
    team: field("TeamIdentifier"),
    developerId: /^Authority=Developer ID Application:/m.test(details),
    runtime: /flags=.*\bruntime\b/.test(details),
    requirement,
  };
}

function requireDistribution(identity, app, expectedTeam) {
  if (
    !identity.developerId ||
    !identity.runtime ||
    !identity.team ||
    identity.team === "not set" ||
    /\bcdhash\b/.test(identity.requirement)
  ) {
    throw new Error(
      `Not a stable Developer ID / hardened-runtime build: ${app}. Do not install ad-hoc builds over KarmaanEO.`,
    );
  }
  if (expectedTeam && identity.team !== expectedTeam)
    throw new Error(`Signing team changed: ${app}`);
}

function verifyIdentity(
  candidate,
  { installed, expectedTeam, migrate = false, execute = run, list = readdirSync } = {},
) {
  const next = inspect(candidate, execute);
  requireDistribution(next, candidate, expectedTeam);
  if (next.id !== APP_ID) throw new Error(`Wrong bundle identity: ${next.id}`);
  const frameworks = path.join(candidate, "Contents/Frameworks");
  const helpers = list(frameworks).filter((name) => name.endsWith(".app"));
  if (!helpers.includes("KarmaanEO Helper.app")) throw new Error("Missing daemon helper app");
  for (const helper of helpers) {
    const identity = inspect(path.join(frameworks, helper), execute);
    requireDistribution(identity, helper, next.team);
  }
  if (installed) {
    const previous = inspect(installed, execute);
    if (previous.id !== APP_ID) throw new Error("Installed app has an unexpected bundle identity");
    if (migrate) {
      if (previous.developerId)
        throw new Error(
          "Migration is only for an existing ad-hoc build, not a signing-team change",
        );
      if (!expectedTeam)
        throw new Error(
          "Set APPLE_TEAM_ID to the verified publisher team for the one-time ad-hoc migration",
        );
      if (!/\bcdhash\b/.test(previous.requirement))
        throw new Error("Installed app is not a recognized ad-hoc build");
    } else {
      requireDistribution(previous, installed, next.team);
      for (const relative of [
        "",
        ...helpers.map((name) => path.join("Contents/Frameworks", name)),
      ]) {
        const old = inspect(path.join(installed, relative), execute);
        execute("/usr/bin/codesign", [
          "--verify",
          "--strict",
          "--all-architectures",
          "-R",
          `=${old.requirement}`,
          path.join(candidate, relative),
        ]);
      }
    }
  }
  return next;
}

module.exports = { inspect, requireDistribution, verifyIdentity, run };
