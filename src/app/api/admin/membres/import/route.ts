import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseMembresCsv } from "@/services/membres";
import { logAudit } from "@/services/audit";

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const csvText = typeof body.csv === "string" ? body.csv : "";
    if (!csvText.trim()) {
      return NextResponse.json(
        { error: "Contenu CSV vide." },
        { status: 400 },
      );
    }

    const { rows, errors } = parseMembresCsv(csvText);
    if (rows.length === 0) {
      return NextResponse.json(
        { error: errors[0]?.message || "Aucune ligne valide trouvée.", errors },
        { status: 400 },
      );
    }

    const db = createAdminClient();
    const { data: existing } = await db
      .from("membres")
      .select("reference_membre, email");

    const existingRefs = new Set(
      (existing ?? [])
        .map((m) => m.reference_membre?.toUpperCase())
        .filter(Boolean),
    );
    const existingEmails = new Set(
      (existing ?? []).map((m) => m.email?.toLowerCase()).filter(Boolean),
    );

    const toInsert = [];
    const doublons: Array<{ nom: string; prenoms: string; raison: string }> = [];

    for (const row of rows) {
      const refKey = row.reference_membre?.toUpperCase();
      const emailKey = row.email?.toLowerCase();

      if (refKey && existingRefs.has(refKey)) {
        doublons.push({
          nom: row.nom,
          prenoms: row.prenoms,
          raison: `Référence en double (${refKey})`,
        });
        continue;
      }

      if (emailKey && existingEmails.has(emailKey)) {
        doublons.push({
          nom: row.nom,
          prenoms: row.prenoms,
          raison: `Email en double (${emailKey})`,
        });
        continue;
      }

      if (refKey) existingRefs.add(refKey);
      if (emailKey) existingEmails.add(emailKey);
      toInsert.push(row);
    }

    let importes = 0;
    if (toInsert.length > 0) {
      const { data: inserted, error } = await db
        .from("membres")
        .insert(toInsert)
        .select("id");

      if (error) {
        return NextResponse.json(
          { error: "Erreur lors de l'insertion des membres importés." },
          { status: 500 },
        );
      }
      importes = inserted?.length ?? 0;
    }

    await logAudit({
      acteurId: auth.admin.id,
      acteurEmail: auth.admin.email,
      action: "IMPORT_CSV_MEMBRES",
      entite: "membres",
      details: {
        importes,
        doublons: doublons.length,
        erreurs: errors.length,
      },
    });

    return NextResponse.json({
      importes,
      doublons,
      errors,
    });
  } catch {
    return NextResponse.json(
      { error: "Impossible de traiter le fichier CSV." },
      { status: 400 },
    );
  }
}
