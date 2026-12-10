import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import type { Route, StoreLookup } from "./stores.js";

const tokensSchema = z.object({
  access_token: z.string().min(1),
  account_id: z.string().optional(),
});
const rowSchema = z.object({
  id: z.string().min(1),
  auth_type: z.literal("oauth"),
  access_token: z.string().min(1),
  account_id: z.string().optional(),
  last_status: z.string().nullish(),
});
const storeSchema = z.object({
  providers: z.record(z.string(), z.unknown()).optional(),
  credential_pool: z.record(z.string(), z.unknown()).optional(),
});

async function readStore(path: string) {
  try {
    return storeSchema.parse(JSON.parse(await readFile(path, "utf8")));
  } catch {
    return null;
  }
}

function poolRows(store: NonNullable<Awaited<ReturnType<typeof readStore>>>) {
  const raw = store.credential_pool?.["openai-codex"];
  return Array.isArray(raw)
    ? raw.flatMap((value) => {
        const row = rowSchema.safeParse(value);
        return row.success && row.data.last_status !== "dead" ? [row.data] : [];
      })
    : [];
}

export async function discoverHermes(lookup: StoreLookup): Promise<Route[]> {
  const env = lookup.env ?? process.env;
  const home = lookup.home ?? homedir();
  const path = join(env.HERMES_HOME || join(home, ".hermes"), "auth.json");
  const store = await readStore(path);
  if (!store) return [];
  const rows = poolRows(store);
  // A configured pool is authoritative, including exhausted accounts whose usage
  // is exactly what the reader needs. Never resurrect dead entries via provider state.
  const rawPool = store.credential_pool?.["openai-codex"];
  if (Array.isArray(rawPool) && rawPool.length)
    return rows.map((row) => ({ store: "hermes", path, credentialId: row.id }));
  return [{ store: "hermes", path }];
}

export async function readHermes(route: Extract<Route, { store: "hermes" }>) {
  const store = await readStore(route.path);
  if (!store) return null;
  let raw: unknown;
  if (route.credentialId) {
    raw = poolRows(store).find((row) => row.id === route.credentialId);
  } else {
    const provider = z
      .object({ tokens: tokensSchema })
      .safeParse(store.providers?.["openai-codex"]);
    if (!provider.success) return null;
    raw = provider.data.tokens;
  }
  const tokens = tokensSchema.safeParse(raw);
  if (!tokens?.success) return null;
  let expires: number | undefined;
  try {
    const payload = JSON.parse(
      Buffer.from(tokens.data.access_token.split(".")[1]!, "base64url").toString(),
    );
    if (typeof payload.exp === "number" && Number.isFinite(payload.exp))
      expires = payload.exp * 1000;
  } catch {
    /* Opaque tokens may be validated by the usage endpoint. */
  }
  return { access: tokens.data.access_token, accountId: tokens.data.account_id, expires };
}
