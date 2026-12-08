import { createAdminClient } from "@/lib/supabase/admin";

export interface AuditEntryInput {
  acteurId: string | null;
  acteurEmail?: string | null;
  action: string;
  entite: string;
  entiteId?: string | null;
  details?: Record<string, unknown>;
}

/**
 * Enregistre une opération administrative dans journaux_audit.
 * RÈGLE DE SÉCURITÉ : ne jamais passer de choix de vote, de nullifier ou de jeton brut dans `details`.
 */
export async function logAudit(entry: AuditEntryInput): Promise<void> {
  try {
    const admin = createAdminClient();
    await admin.from("journaux_audit").insert({
      acteur_id: entry.acteurId,
      acteur_email: entry.acteurEmail ?? null,
      action: entry.action,
      entite: entry.entite,
      entite_id: entry.entiteId ?? null,
      details: entry.details ?? {},
    });
  } catch (error) {
    console.error("[audit] Échec d'enregistrement du journal:", error);
  }
}
