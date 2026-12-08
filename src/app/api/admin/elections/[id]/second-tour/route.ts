import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateElectionRsaKeys } from "@/lib/crypto/blind-signature";
import { logAudit } from "@/services/audit";

/**
 * Crée un second tour distinct lié à l'élection de premier tour en cas d'égalité détectée.
 * - Conserve intactes toutes les données et résultats du 1er tour.
 * - Inclut UNIQUEMENT les candidats à égalité en première position.
 * - Crée de nouvelles autorisations de vote (les jetons du 1er tour ne sont jamais réutilisés).
 * - Génère une nouvelle paire de clés RSA-2048 propre au second tour.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id: parentId } = await context.params;
  const db = createAdminClient();

  try {
    const body = await request.json().catch(() => ({}));
    const dateOuverture =
      typeof body.date_ouverture === "string" && body.date_ouverture.trim()
        ? new Date(body.date_ouverture).toISOString()
        : null;
    const dateCloture =
      typeof body.date_cloture === "string" && body.date_cloture.trim()
        ? new Date(body.date_cloture).toISOString()
        : null;

    if (
      dateOuverture &&
      dateCloture &&
      new Date(dateCloture) <= new Date(dateOuverture)
    ) {
      return NextResponse.json(
        { error: "La date de clôture doit être postérieure à la date d'ouverture." },
        { status: 400 },
      );
    }

    const { data: parent } = await db
      .from("elections")
      .select(
        "id, titre, description, statut, type_scrutin, max_choix, vote_blanc_autorise, tour",
      )
      .eq("id", parentId)
      .maybeSingle();

    if (!parent) {
      return NextResponse.json(
        { error: "Élection initiale introuvable." },
        { status: 404 },
      );
    }

    if ((parent.tour ?? 1) !== 1) {
      return NextResponse.json(
        {
          error:
            "Un second tour ne peut être créé qu'à partir d'un scrutin de premier tour.",
        },
        { status: 400 },
      );
    }

    const { data: existingSecond } = await db
      .from("elections")
      .select("id")
      .eq("election_parent_id", parentId)
      .maybeSingle();

    if (existingSecond) {
      return NextResponse.json(
        { error: "Un second tour existe déjà pour cette élection." },
        { status: 409 },
      );
    }

    const { data: resultat } = await db
      .from("resultats")
      .select("statut_resultat, candidats_egalite_ids")
      .eq("election_id", parentId)
      .maybeSingle();

    if (!resultat || resultat.statut_resultat !== "egalite_detectee") {
      return NextResponse.json(
        {
          error:
            "Aucune égalité en première place n'a été détectée sur les résultats du premier tour.",
        },
        { status: 400 },
      );
    }

    const tiedIds: string[] = Array.isArray(resultat.candidats_egalite_ids)
      ? resultat.candidats_egalite_ids
      : [];

    if (tiedIds.length < 2) {
      return NextResponse.json(
        { error: "Impossible d'identifier les candidats à égalité." },
        { status: 400 },
      );
    }

    // 1. Créer le second tour avec une nouvelle paire de clés RSA-2048
    const keys = generateElectionRsaKeys();
    const { data: secondTour, error: createErr } = await db
      .from("elections")
      .insert({
        titre: `${parent.titre} — Second tour`,
        description:
          parent.description ||
          `Second tour de départage suite à l'égalité détectée au premier tour de « ${parent.titre} ».`,
        statut: "preparation",
        type_scrutin: parent.type_scrutin,
        max_choix: 1,
        vote_blanc_autorise: parent.vote_blanc_autorise,
        date_ouverture: dateOuverture,
        date_cloture: dateCloture,
        cle_publique_n: keys.nHex,
        cle_publique_e: keys.eHex,
        cle_privee_chiffree: keys.dEncrypted,
        created_by: auth.admin.id,
        election_parent_id: parentId,
        tour: 2,
      })
      .select("id, titre, statut, date_ouverture, date_cloture, tour")
      .single();

    if (createErr || !secondTour) {
      return NextResponse.json(
        { error: "Erreur lors de la création du second tour." },
        { status: 500 },
      );
    }

    // 2. Copier UNIQUEMENT les candidats à égalité en 1re position
    const { data: tiedCandidats } = await db
      .from("candidats")
      .select("nom, prenoms, poste, photo_url, presentation, ordre_affichage")
      .eq("election_id", parentId)
      .in("id", tiedIds);

    if (tiedCandidats && tiedCandidats.length > 0) {
      await db.from("candidats").insert(
        tiedCandidats.map((c) => ({
          election_id: secondTour.id,
          nom: c.nom,
          prenoms: c.prenoms,
          poste: c.poste,
          photo_url: c.photo_url,
          presentation: c.presentation,
          ordre_affichage: c.ordre_affichage,
        })),
      );
    }

    // 3. Créer de NOUVELLES autorisations de vote pour les membres éligibles (jamais les jetons du 1er tour)
    const { data: parentAuths } = await db
      .from("autorisations_vote")
      .select("membre_id")
      .eq("election_id", parentId);

    const eligibleIds = (parentAuths ?? []).map((a) => a.membre_id);
    if (eligibleIds.length > 0) {
      await db.from("autorisations_vote").insert(
        eligibleIds.map((membre_id) => ({
          election_id: secondTour.id,
          membre_id,
          droit_emis: false,
          statut_participation: "non_emis",
        })),
      );
    }

    await logAudit({
      acteurId: auth.admin.id,
      acteurEmail: auth.admin.email,
      action: "CREATION_SECOND_TOUR",
      entite: "elections",
      entiteId: secondTour.id,
      details: {
        election_parent_id: parentId,
        nb_candidats_qualifies: tiedCandidats?.length ?? 0,
        nb_electeurs_autorises: eligibleIds.length,
      },
    });

    return NextResponse.json({ second_tour: secondTour }, { status: 201 });
  } catch (err) {
    console.error("[elections/second-tour]", err);
    return NextResponse.json(
      { error: "Impossible de préparer le second tour." },
      { status: 500 },
    );
  }
}
