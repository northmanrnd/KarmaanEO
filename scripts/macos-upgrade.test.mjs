import assert from "node:assert/strict";
import test from "node:test";
import { verifyIdentity } from "../packages/desktop/scripts/verify-macos-identity.cjs";
import {
  assertStopped,
  replaceBundles,
  assertNoOpenExecutables,
} from "./install-macos-upgrade.mjs";

const candidate = "/staged/KarmaanEO.app";
const installed = "/Applications/KarmaanEO.app";
const helper = "KarmaanEO Helper.app";
const stable = (id = "com.karmaan.karmaaneo", team = "TEAM123") =>
  `Identifier=${id}\nTeamIdentifier=${team}\nAuthority=Developer ID Application: Example (${team})\nCodeDirectory flags=0x10000(runtime)\ndesignated => identifier "${id}" and anchor apple generic and certificate leaf[subject.OU] = "${team}"`;
const adhoc =
  'Identifier=com.karmaan.karmaaneo\nTeamIdentifier=not set\nSignature=adhoc\n# designated => cdhash H"abcd"';
function fixture({
  next = stable(),
  old = stable(),
  nested = stable("com.karmaan.karmaaneo.helper"),
  failRequirement = false,
  invalid = false,
} = {}) {
  const calls = [];
  return {
    installed,
    list: () => [helper, "Electron Framework.framework"],
    execute(command, args) {
      calls.push([command, args]);
      if (invalid && args.includes("--deep")) throw new Error("invalid signature");
      if (args.includes("-R") && failRequirement) throw new Error("requirement mismatch");
      if (!args.includes("-d")) return "";
      const app = args.at(-1);
      if (app.includes("/Frameworks/")) return nested;
      return app === installed ? old : next;
    },
    calls,
  };
}

test("matching signed builds verify app and daemon-helper requirements across architectures", () => {
  const options = fixture();
  verifyIdentity(candidate, options);
  const matches = options.calls.filter(([, args]) => args.includes("-R"));
  assert.equal(matches.length, 2);
  assert.ok(matches.every(([, args]) => args.includes("--all-architectures")));
  // codesign treats requirements without '=' as paths, not inline expressions.
  assert.deepEqual(
    matches.map(([, args]) => args[args.indexOf("-R") + 1]),
    [
      '=identifier "com.karmaan.karmaaneo" and anchor apple generic and certificate leaf[subject.OU] = "TEAM123"',
      '=identifier "com.karmaan.karmaaneo.helper" and anchor apple generic and certificate leaf[subject.OU] = "TEAM123"',
    ],
  );
});
test("ad-hoc candidate cannot replace a signed or ad-hoc installation", () => {
  for (const migrate of [false, true])
    assert.throws(
      () => verifyIdentity(candidate, { ...fixture({ next: adhoc }), migrate }),
      /stable Developer ID/,
    );
});
test("old ad-hoc identity requires explicit one-time migration", () => {
  assert.throws(() => verifyIdentity(candidate, fixture({ old: adhoc })), /stable Developer ID/);
  assert.throws(
    () => verifyIdentity(candidate, { ...fixture({ old: adhoc }), migrate: true }),
    /Set APPLE_TEAM_ID/,
  );
  verifyIdentity(candidate, { ...fixture({ old: adhoc }), migrate: true, expectedTeam: "TEAM123" });
});
test("migration cannot bypass a developer signing-team change", () => {
  assert.throws(
    () =>
      verifyIdentity(candidate, { ...fixture({ old: stable(undefined, "OTHER") }), migrate: true }),
    /Migration is only/,
  );
});
test("team changes, helper changes, invalid signatures and failed requirements block replacement", () => {
  for (const options of [
    fixture({ next: stable(undefined, "OTHER") }),
    fixture({ nested: adhoc }),
    fixture({ invalid: true }),
    fixture({ failRequirement: true }),
  ]) {
    assert.throws(() => verifyIdentity(candidate, options));
  }
});
test("unexpected bundle ID, missing daemon helper and absent signing team are rejected", () => {
  assert.throws(
    () => verifyIdentity(candidate, fixture({ next: stable("com.other.app") })),
    /Wrong bundle/,
  );
  assert.throws(
    () => verifyIdentity(candidate, { ...fixture(), list: () => [] }),
    /Missing daemon/,
  );
  assert.throws(
    () => verifyIdentity(candidate, { ...fixture(), expectedTeam: "OTHER" }),
    /Signing team/,
  );
});
test("running app or nested helper blocks replacement but unrelated processes do not", () => {
  for (const executable of [
    "MacOS/KarmaanEO",
    "Frameworks/KarmaanEO Helper.app/Contents/MacOS/KarmaanEO Helper",
  ]) {
    assert.throws(
      () => assertStopped(`  ${installed}/Contents/${executable}\n`, [installed]),
      /still running/,
    );
  }
  assertStopped("/usr/bin/node\n/Applications/Another.app/Contents/MacOS/Another", [installed]);
});

test("failed replacement restores the old bundle and reports failure", () => {
  const files = new Set(["staged", "installed"]);
  const rename = (from, to) => {
    if (from === "staged") throw new Error("disk failure");
    assert.ok(files.delete(from));
    files.add(to);
  };
  assert.throws(() => replaceBundles("staged", "installed", "backup", rename), /disk failure/);
  assert.deepEqual([...files].sort(), ["installed", "staged"]);
});
test("failed rollback retains the backup for manual recovery", () => {
  const files = new Set(["staged", "installed"]);
  const rename = (from, to) => {
    if (from !== "installed") throw new Error("rename failure");
    files.delete(from);
    files.add(to);
  };
  assert.throws(() => replaceBundles("staged", "installed", "backup", rename), /rename failure/);
  assert.ok(files.has("backup"));
});

test("mapped executables catch renamed daemons and inspection errors fail closed", () => {
  const list = (directory) => (directory.endsWith("Frameworks") ? [helper] : ["KarmaanEO"]);
  let checked;
  const spawn = (command, args) => {
    checked = [command, args];
    return { status: 0, stdout: "1234\n", stderr: "" };
  };
  assert.throws(() => assertNoOpenExecutables([installed], spawn, list), /still in use/);
  assert.equal(checked[0], "/usr/sbin/lsof");
  assert.ok(
    checked[1].includes(`${installed}/Contents/Frameworks/${helper}/Contents/MacOS/KarmaanEO`),
  );
  for (const result of [
    { status: 1, stderr: "access denied" },
    { status: null, error: new Error("missing tool") },
  ]) {
    assert.throws(() => assertNoOpenExecutables([installed], () => result, list), /Cannot verify/);
  }
  assertNoOpenExecutables([installed], () => ({ status: 1, stdout: "", stderr: "" }), list);
});
