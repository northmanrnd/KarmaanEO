import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { discover, fetchUsage } from "./usage.js";
import { inputSchema } from "../shared/input.js";
let home: string;
beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "hermes-usage-"));
});
afterEach(async () => {
  await rm(home, { recursive: true, force: true });
});
const token = (user: string, exp = 4000000000) =>
  `header.${Buffer.from(
    JSON.stringify({
      exp,
      "https://api.openai.com/auth": { chatgpt_account_id: "workspace", chatgpt_user_id: user },
      "https://api.openai.com/profile": { email: `${user}@example.test` },
    }),
  ).toString("base64url")}.signature`;
async function save(data: unknown, directory = join(home, ".hermes")) {
  await mkdir(directory, { recursive: true });
  const path = join(directory, "auth.json");
  await writeFile(path, JSON.stringify(data));
  return path;
}
const lookup = () => ({ home, env: {} });
test("discovers every live OAuth pool member, including exhausted quotas, without writing", async () => {
  const path = await save({
    credential_pool: {
      "openai-codex": [
        { id: "one", auth_type: "oauth", access_token: token("first"), last_status: "exhausted" },
        { id: "two", auth_type: "oauth", access_token: token("second") },
        { id: "dead", auth_type: "oauth", access_token: token("dead"), last_status: "dead" },
        { id: "key", auth_type: "api_key", access_token: "not-oauth" },
      ],
    },
  });
  const before = await readFile(path, "utf8");
  const accounts = await discover({ kind: "global" }, lookup());
  expect(accounts.map((a) => a.label)).toEqual(["first@example.test", "second@example.test"]);
  expect(new Set(accounts.map((a) => a.key)).size).toBe(2);
  for (const account of accounts) {
    expect(account.harness).toBe("Hermes");
    await fetchUsage(inputSchema.parse(account.input), async (_url, init) => {
      expect(new Headers(init?.headers).get("ChatGPT-Account-Id")).toBe("workspace");
      return Response.json({
        account_id: "workspace",
        rate_limit: { primary_window: { used_percent: 100, limit_window_seconds: 604800 } },
      });
    });
  }
  expect(await readFile(path, "utf8")).toBe(before);
});
test("reads legacy provider tokens and honors HERMES_HOME", async () => {
  const custom = join(home, "custom");
  await save(
    { providers: { "openai-codex": { tokens: { access_token: token("custom") } } } },
    custom,
  );
  const accounts = await discover({ kind: "global" }, { home, env: { HERMES_HOME: custom } });
  expect(accounts).toHaveLength(1);
  expect(accounts[0]?.label).toBe("custom@example.test");
});
test("does not resurrect a dead pool login from provider state", async () => {
  await save({
    providers: { "openai-codex": { tokens: { access_token: token("dead") } } },
    credential_pool: {
      "openai-codex": [
        { id: "dead", auth_type: "oauth", access_token: token("dead"), last_status: "dead" },
      ],
    },
  });
  expect(await discover({ kind: "global" }, lookup())).toEqual([]);
});
test("expired Hermes login reports Hermes as refresh owner without fetching", async () => {
  await save({ providers: { "openai-codex": { tokens: { access_token: token("expired", 1) } } } });
  const [account] = await discover({ kind: "global" }, lookup());
  const report = await fetchUsage(inputSchema.parse(account?.input), async () => {
    throw new Error("must not fetch");
  });
  expect(report).toMatchObject({
    status: "unavailable",
    problem: { kind: "expired", refreshedBy: "hermes" },
  });
});
test("missing or malformed Hermes stores do not break other discovery", async () => {
  expect(await discover({ kind: "global" }, lookup())).toEqual([]);
  const path = await save({});
  await writeFile(path, "not json");
  expect(await discover({ kind: "global" }, lookup())).toEqual([]);
});
