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
      "id, titre, description, statut, type_scrutin, max_choix, vote_blanc_autorise, date_ouverture, date_cloture, cle_publique_n, cle_publique_e, created_by, created_at, cloturee_at, publiee_at, motif_reouverture, election_parent_id, tour",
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

  const { data: secondTour } = await db
    .from("elections")
    .select("id, titre, statut, date_ouverture, date_cloture, tour")
    .eq("election_parent_id", id)
    .maybeSingle();

  return NextResponse.json({
    election,
    postes: postesRes.data ?? [],
    candidats: candRes.data ?? [],
    autorisations: authRes.data ?? [],
    credentials: credRes.data ?? [],
    total_participations: partRes.count ?? 0,
    resultat: resRes.data ?? null,
    second_tour: secondTour ?? null,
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
    .select("statut, date_ouverture, date_cloture")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Élection introuvable." }, { status: 404 });
  }

  try {
    const body = await request.json();

    // Cas 1 : Prolongation de la date de fin d'une élection ouverte
    if (existing.statut === "ouverte") {
      const rawCloture =
        typeof body.date_cloture === "string" ? body.date_cloture.trim() : "";
      if (!rawCloture) {
        return NextResponse.json(
          { error: "Veuillez indiquer une nouvelle date de clôture." },
          { status: 400 },
        );
      }
      const newCloture = new Date(rawCloture);
      if (Number.isNaN(newCloture.getTime()) || newCloture <= new Date()) {
        return NextResponse.json(
          { error: "La nouvelle date de clôture doit être dans le futur." },
          { status: 400 },
        );
      }
      if (
        existing.date_ouverture &&
        newCloture <= new Date(existing.date_ouverture)
      ) {
        return NextResponse.json(
          { error: "La date de clôture doit être postérieure à l'ouverture." },
          { status: 400 },
        );
      }

      const isoCloture = newCloture.toISOString();
      const { data: updated, error } = await db
        .from("elections")
        .update({ date_cloture: isoCloture })
        .eq("id", id)
        .select("id, titre, statut, date_ouverture, date_cloture")
        .single();

      if (error || !updated) {
        return NextResponse.json(
          { error: "Impossible de prolonger la date de clôture." },
          { status: 500 },
        );
      }

      // Mettre aussi à jour l'expiration des droits encore actifs
      await db
        .from("credentials_emis")
        .update({ expire_at: isoCloture })
        .eq("election_id", id)
        .eq("statut", "actif");

      await logAudit({
        acteurId: auth.admin.id,
        acteurEmail: auth.admin.email,
        action: "PROLONGATION_DATE_CLOTURE",
        entite: "elections",
        entiteId: id,
        details: {
          ancienne_date: existing.date_cloture,
          nouvelle_date: isoCloture,
        },
      });

      return NextResponse.json({ election: updated });
    }

    // Cas 2 : Modification complète en brouillon / préparation
    if (!["brouillon", "preparation", "programmee"].includes(existing.statut)) {
      return NextResponse.json(
        { error: "Une élection clôturée ou publiée ne peut plus être modifiée." },
        { status: 400 },
      );
    }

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

  if (
    !["brouillon", "cloturee", "publiee", "annulee"].includes(existing.statut)
  ) {
    return NextResponse.json(
      {
        error:
          "Clôturez d'abord cette élection avant de pouvoir la supprimer.",
      },
      { status: 400 },
    );
  }

  // Utilise la fonction SQL sécurisée (migration 0005) pour nettoyer proprement les élections terminées avec bulletins
  const { error: rpcError } = await db.rpc("supprimer_election_terminee", {
    p_election_id: id,
  });

  if (rpcError) {
    // Repli direct si la migration 0005 n'a pas encore été exécutée (fonctionne s'il n'y a pas de bulletins)
    const { error: directErr } = await db
      .from("elections")
      .delete()
      .eq("id", id);

    if (directErr) {
      return NextResponse.json(
        {
          error:
            "Exécutez la migration 0005_admin_delete_finished_election.sql dans Supabase SQL Editor pour supprimer une élection contenant des bulletins.",
        },
        { status: 500 },
      );
    }
  }

  await logAudit({
    acteurId: auth.admin.id,
    acteurEmail: auth.admin.email,
    action: "SUPPRESSION_ELECTION",
    entite: "elections",
    entiteId: id,
    details: { titre: existing.titre, statut: existing.statut },
  });

  return NextResponse.json({ ok: true });
}
