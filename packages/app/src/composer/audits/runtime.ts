import AsyncStorage from "@react-native-async-storage/async-storage";
import type { DaemonClient } from "@getpaseo/client/internal/daemon-client";
import type { ComposerAttachment } from "@/attachments/types";
import { AuditModel, planAuditExpansion } from "./model";

const models = new Map<string, AuditModel>();
export function getAuditModel(host: string): AuditModel {
  const existing = models.get(host);
  if (existing) return existing;
  const key = `composer-audits:${host}`;
  const model = new AuditModel({
    read: async () => {
      const raw = await AsyncStorage.getItem(key);
      return raw ? JSON.parse(raw) : {};
    },
    write: async (records) => AsyncStorage.setItem(key, JSON.stringify(records)),
  });
  models.set(host, model);
  void model.load();
  return model;
}
export async function resolveAuditPrompt(input: {
  text: string;
  host: string;
  client: DaemonClient;
  model: AuditModel;
}) {
  const state = input.model.getSnapshot();
  if (!state.loaded || state.error) throw new Error(state.error ?? "Audit storage is loading.");
  const expansions = planAuditExpansion(input.text, state.records, input.host);
  let text = input.text;
  const attachments: ComposerAttachment[] = [];
  const replacements = new Map<string, string>();
  for (const item of expansions) {
    if (replacements.has(item.id)) continue;
    if (!item.file) {
      replacements.set(item.id, item.content);
      continue;
    }
    const response = await input.client.uploadFile({
      fileName: `audit-${item.id}.md`,
      mimeType: "text/markdown",
      bytes: new TextEncoder().encode(item.content),
    });
    if (!response.file || response.error)
      throw new Error(response.error ?? "Audit file upload failed.");
    attachments.push({ kind: "file", attachment: response.file });
    replacements.set(
      item.id,
      `Audit result: ${response.file.fileName}\nFile: ${response.file.path}`,
    );
  }
  // Replace only original document nodes: result text may itself mention audit syntax.
  text = text.replace(
    /\[\[audit:([a-zA-Z0-9_-]+)\]\]/g,
    (token, id: string) => replacements.get(id) ?? token,
  );
  return { text, attachments };
}
