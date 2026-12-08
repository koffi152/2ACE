import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateElectionPayload } from "@/services/elections";
import { logAudit } from "@/services/audit";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = createAdminClient();

  const { data: election, error } = await db
    .from("elections")
    .select(
      "id, titre, description, statut, type_scrutin, max_choix, vote_blanc_autorise, date_ouverture, date_cloture, cle_publique_n, cle_publique_e, created_by, created_at, cloturee_at, publiee_at, motif_reouverture",
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !election) {
    return NextResponse.json({ error: "Élection introuvable." }, { status: 404 });
  }

  const [postesRes, candRes, authRes, credRes, partRes, resRes] =
    await Promise.all([
      db
        .from("postes_electoraux")
        .select("*")
        .eq("election_id", id)
        .order("ordre_affichage", { ascending: true }),
      db
        .from("candidats")
        .select("*")
        .eq("election_id", id)
        .order("ordre_affichage", { ascending: true })
        .order("nom", { ascending: true }),
      db
        .from("autorisations_vote")
        .select(
          "*, membre:membres(id, reference_membre, nom, prenoms, email, telephone, actif)",
        )
        .eq("election_id", id)
        .order("created_at", { ascending: true }),
      db
        .from("credentials_emis")
        .select(
          "id, autorisation_id, code_court, statut, emis_at, expire_at, utilise_at, revoque_at, motif_revocation",
        )
        .eq("election_id", id)
        .order("emis_at", { ascending: false }),
      db
        .from("participations")
        .select("id", { count: "exact", head: true })
        .eq("election_id", id),
      db.from("resultats").select("*").eq("election_id", id).maybeSingle(),
    ]);

  return NextResponse.json({
    election,
    postes: postesRes.data ?? [],
    candidats: candRes.data ?? [],
    autorisations: authRes.data ?? [],
    credentials: credRes.data ?? [],
    total_participations: partRes.count ?? 0,
    resultat: resRes.data ?? null,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = createAdminClient();

  const { data: existing } = await db
    .from("elections")
    .select("statut")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Élection introuvable." }, { status: 404 });
  }

  if (!["brouillon", "preparation", "programmee"].includes(existing.statut)) {
    return NextResponse.json(
      { error: "Une élection ouverte ou clôturée ne peut plus être modifiée." },
      { status: 400 },
    );
  }

  try {
    const body = await request.json();
    const parsed = validateElectionPayload(body);
    if (parsed.error || !parsed.data) {
      return NextResponse.json(
        { error: parsed.error || "Données invalides." },
        { status: 400 },
      );
    }

    const { data: updated, error } = await db
      .from("elections")
      .update(parsed.data)
      .eq("id", id)
      .select(
        "id, titre, description, statut, type_scrutin, max_choix, vote_blanc_autorise, date_ouverture, date_cloture, created_at",
      )
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { error: "Impossible de modifier l'élection." },
        { status: 500 },
      );
    }

    await logAudit({
      acteurId: auth.admin.id,
      acteurEmail: auth.admin.email,
      action: "MODIFICATION_ELECTION",
      entite: "elections",
      entiteId: id,
    });

    return NextResponse.json({ election: updated });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = createAdminClient();

  const { data: existing } = await db
    .from("elections")
    .select("id, titre, statut")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Élection introuvable." }, { status: 404 });
  }

  if (!["brouillon", "annulee"].includes(existing.statut)) {
    return NextResponse.json(
      {
        error:
          "Seule une élection en brouillon ou annulée peut être supprimée.",
      },
      { status: 400 },
    );
  }

  const { error } = await db.from("elections").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { error: "Impossible de supprimer cette élection." },
      { status: 500 },
    );
  }

  await logAudit({
    acteurId: auth.admin.id,
    acteurEmail: auth.admin.email,
    action: "SUPPRESSION_ELECTION",
    entite: "elections",
    entiteId: id,
    details: { titre: existing.titre },
  });

  return NextResponse.json({ ok: true });
}
