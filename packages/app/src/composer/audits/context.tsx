import { createContext, useContext } from "react";
import type { AuditModel, AuditRecord } from "./model";
import type { Rect } from "@/components/ui/anchor";
export interface AuditEditorActions {
  model: AuditModel;
  enabled: boolean;
  openScope: (insert: (record: AuditRecord) => void, anchor: Rect) => void;
  openResult: (id: string, anchor: Rect) => void;
}
export const AuditEditorContext = createContext<AuditEditorActions | null>(null);
export function useAuditEditor() {
  return useContext(AuditEditorContext);
}
