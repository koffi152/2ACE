import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/services/audit";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id: electionId } = await context.params;
  const db = createAdminClient();

  const { data: election } = await db
    .from("elections")
    .select("statut")
    .eq("id", electionId)
    .maybeSingle();

  if (!election) {
    return NextResponse.json({ error: "Élection introuvable." }, { status: 404 });
  }

  if (!["brouillon", "preparation"].includes(election.statut)) {
    return NextResponse.json(
      {
        error:
          "La liste des électeurs autorisés ne peut être modifiée qu'en brouillon ou préparation.",
      },
      { status: 400 },
    );
  }

  try {
    const body = await request.json();
    const mode = body.mode as "tous_actifs" | "selection" | undefined;
    let membreIds: string[] = [];

    if (mode === "tous_actifs") {
      const { data: actifs } = await db
        .from("membres")
        .select("id")
        .eq("actif", true);
      membreIds = (actifs ?? []).map((m) => m.id);
    } else if (Array.isArray(body.membre_ids)) {
      membreIds = body.membre_ids.filter(
        (x: unknown): x is string => typeof x === "string" && x.length > 0,
      );
    } else {
      return NextResponse.json(
        { error: "Sélection d'électeurs invalide." },
        { status: 400 },
      );
    }

    if (membreIds.length === 0) {
      return NextResponse.json(
        { error: "Aucun membre actif sélectionné." },
        { status: 400 },
      );
    }

    const rows = membreIds.map((membre_id) => ({
      election_id: electionId,
      membre_id,
    }));

    const { error } = await db
      .from("autorisations_vote")
      .upsert(rows, { onConflict: "election_id,membre_id", ignoreDuplicates: true });

    if (error) {
      return NextResponse.json(
        { error: "Impossible d'enregistrer les électeurs autorisés." },
        { status: 500 },
      );
    }

    await logAudit({
      acteurId: auth.admin.id,
      acteurEmail: auth.admin.email,
      action: "AJOUT_ELECTEURS_AUTORISES",
      entite: "autorisations_vote",
      entiteId: electionId,
      details: { nombre_demande: membreIds.length, mode: mode ?? "selection" },
    });

    return NextResponse.json({ ok: true, count: membreIds.length });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}
