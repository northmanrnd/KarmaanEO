import { AuditScopeSchema, type AuditScope } from "./model";
const EMPTY_AUDIT_SCOPE: AuditScope = { question: "", context: "", sources: "", exclusions: "" };
export function openAuditForm() {
  let state = { scope: { ...EMPTY_AUDIT_SCOPE }, canSubmit: false };
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set: (key: keyof AuditScope, value: string) => {
      const scope = { ...state.scope, [key]: value };
      state = { scope, canSubmit: AuditScopeSchema.safeParse(scope).success };
      for (const listener of listeners) listener();
    },
  };
}
