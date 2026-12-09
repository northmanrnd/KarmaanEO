import { createContext, useContext } from "react";
import type { AuditModel, AuditRecord } from "./model";
export interface AuditEditorActions {
  model: AuditModel;
  enabled: boolean;
  openScope: (insert: (record: AuditRecord) => void) => void;
  openResult: (id: string) => void;
}
export const AuditEditorContext = createContext<AuditEditorActions | null>(null);
export function useAuditEditor() {
  return useContext(AuditEditorContext);
}
