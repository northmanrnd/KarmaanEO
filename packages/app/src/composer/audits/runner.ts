import type { DaemonClient } from "@getpaseo/client/internal/daemon-client";
import { AgentProviderSchema } from "@getpaseo/protocol/provider-manifest";
import { buildAuditPrompt, type AuditRunner } from "./model";

export function createAuditRunner(client: DaemonClient): AuditRunner {
  return {
    create: async (record) => {
      await client.createAgent({
        agentId: record.id,
        idempotencyKey: record.id,
        provider: AgentProviderSchema.parse(record.provider),
        cwd: record.cwd,
        model: record.model ?? undefined,
        background: true,
        title: `Audit: ${record.scope.question}`,
        labels: { "karmaan.audit-id": record.id },
        initialPrompt: buildAuditPrompt(record.scope),
      });
    },
    wait: (id) => client.waitForFinish(id, 30_000),
    followup: async (id, text) => {
      await client.sendMessage(id, text);
    },
    stop: (id) => client.cancelAgent(id),
  };
}
