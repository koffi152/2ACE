import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateElectionPayload } from "@/services/elections";
import { logAudit } from "@/services/audit";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const db = createAdminClient();
  const { data: elections, error } = await db
    .from("elections")
    .select(
      "id, titre, description, statut, type_scrutin, max_choix, vote_blanc_autorise, date_ouverture, date_cloture, created_at, cloturee_at, publiee_at",
    )
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: "Impossible de charger les élections." },
      { status: 500 },
    );
  }

  const ids = (elections ?? []).map((e) => e.id);
  const [candRes, authRes, partRes] =
    ids.length > 0
      ? await Promise.all([
          db.from("candidats").select("election_id").in("election_id", ids),
          db
            .from("autorisations_vote")
            .select("election_id, droit_emis")
            .in("election_id", ids),
          db.from("participations").select("election_id").in("election_id", ids),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }];

  const enriched = (elections ?? []).map((e) => {
    const candidatsCount = (candRes.data ?? []).filter(
      (c) => c.election_id === e.id,
    ).length;
    const autorisations = (authRes.data ?? []).filter(
      (a) => a.election_id === e.id,
    );
    const droitsEmis = autorisations.filter((a) => a.droit_emis).length;
    const participationsCount = (partRes.data ?? []).filter(
      (p) => p.election_id === e.id,
    ).length;

    return {
      ...e,
      nb_candidats: candidatsCount,
      nb_autorises: autorisations.length,
      nb_droits_emis: droitsEmis,
      nb_participations: participationsCount,
    };
  });

  return NextResponse.json({ elections: enriched });
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = validateElectionPayload(body);
    if (parsed.error || !parsed.data) {
      return NextResponse.json(
        { error: parsed.error || "Données invalides." },
        { status: 400 },
      );
    }

    const db = createAdminClient();
    const { data: created, error } = await db
      .from("elections")
      .insert({
        ...parsed.data,
        statut: "brouillon",
        created_by: auth.admin.id,
      })
      .select(
        "id, titre, description, statut, type_scrutin, max_choix, vote_blanc_autorise, date_ouverture, date_cloture, created_at",
      )
      .single();

    if (error || !created) {
      return NextResponse.json(
        { error: "Erreur lors de la création de l'élection." },
        { status: 500 },
      );
    }

    await logAudit({
      acteurId: auth.admin.id,
      acteurEmail: auth.admin.email,
      action: "CREATION_ELECTION",
      entite: "elections",
      entiteId: created.id,
      details: { titre: created.titre, type_scrutin: created.type_scrutin },
    });

    return NextResponse.json({ election: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}
