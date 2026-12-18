import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { ALLOWED_TRANSITIONS } from "@/services/elections";
import { generateElectionRsaKeys } from "@/lib/crypto/blind-signature";
import { logAudit } from "@/services/audit";
import type { StatutElection } from "@/types/database";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  try {
    const body = await request.json();
    const nouveauStatut = body.statut as StatutElection;
    const motifReouverture =
      typeof body.motif_reouverture === "string"
        ? body.motif_reouverture.trim()
        : "";

    const db = createAdminClient();
    const { data: election } = await db
      .from("elections")
      .select("id, statut, date_ouverture, cle_publique_n, cle_privee_chiffree")
      .eq("id", id)
      .maybeSingle();

    if (!election) {
      return NextResponse.json({ error: "Élection introuvable." }, { status: 404 });
    }

    const current = election.statut as StatutElection;
    const allowed = ALLOWED_TRANSITIONS[current] ?? [];

    if (!allowed.includes(nouveauStatut)) {
      return NextResponse.json(
        {
          error: `Transition de statut interdite : ${current} → ${nouveauStatut}.`,
        },
        { status: 400 },
      );
    }

    // Règle stricte : réouverture d'une élection clôturée
    if (current === "cloturee" && nouveauStatut === "ouverte") {
      if (auth.admin.role !== "super_admin") {
        return NextResponse.json(
          {
            error:
              "Seul un super-administrateur peut rouvrir une élection clôturée.",
          },
          { status: 403 },
        );
      }
      if (motifReouverture.length < 10) {
        return NextResponse.json(
          {
            error:
              "Un motif administratif détaillé (au moins 10 caractères) est obligatoire pour rouvrir un scrutin clôturé.",
          },
          { status: 400 },
        );
      }
    }

    // Vérifications avant ouverture
    if (nouveauStatut === "ouverte") {
      const [{ count: nbCandidats }, { count: nbAutorises }] = await Promise.all([
        db
          .from("candidats")
          .select("id", { count: "exact", head: true })
          .eq("election_id", id),
        db
          .from("autorisations_vote")
          .select("id", { count: "exact", head: true })
          .eq("election_id", id),
      ]);

      if ((nbCandidats ?? 0) < 1) {
        return NextResponse.json(
          { error: "Ajoutez au moins un candidat avant d'ouvrir le scrutin." },
          { status: 400 },
        );
      }
      if ((nbAutorises ?? 0) < 1) {
        return NextResponse.json(
          { error: "Sélectionnez au moins un électeur autorisé avant d'ouvrir le scrutin." },
          { status: 400 },
        );
      }
    }

    // Vérification avant publication : un dépouillement doit exister
    if (nouveauStatut === "publiee") {
      const { data: resRow } = await db
        .from("resultats")
        .select("id")
        .eq("election_id", id)
        .maybeSingle();

      if (!resRow) {
        return NextResponse.json(
          {
            error:
              "Lancez d'abord le dépouillement officiel avant de publier les résultats.",
          },
          { status: 400 },
        );
      }

      await db
        .from("resultats")
        .update({ publie: true, publie_at: new Date().toISOString() })
        .eq("election_id", id);
    }

    const updatePayload: Record<string, unknown> = {
      statut: nouveauStatut,
    };

    // Génération de la paire de clés RSA-2048 pour signature aveugle lors de la préparation / ouverture
    if (
      (nouveauStatut === "preparation" || nouveauStatut === "ouverte") &&
      (!election.cle_publique_n || !election.cle_privee_chiffree)
    ) {
      const keys = generateElectionRsaKeys();
      updatePayload.cle_publique_n = keys.nHex;
      updatePayload.cle_publique_e = keys.eHex;
      updatePayload.cle_privee_chiffree = keys.dEncrypted;
    }

    if (
      nouveauStatut === "ouverte" &&
      election.date_ouverture &&
      new Date(election.date_ouverture) > new Date()
    ) {
      updatePayload.date_ouverture = new Date().toISOString();
    }
    if (nouveauStatut === "cloturee") {
      updatePayload.cloturee_at = new Date().toISOString();
    }
    if (nouveauStatut === "publiee") {
      updatePayload.publiee_at = new Date().toISOString();
    }
    if (current === "cloturee" && nouveauStatut === "ouverte") {
      updatePayload.motif_reouverture = motifReouverture;
    }

    const { data: updated, error } = await db
      .from("elections")
      .update(updatePayload)
      .eq("id", id)
      .select(
        "id, titre, statut, date_ouverture, date_cloture, cloturee_at, publiee_at, motif_reouverture",
      )
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { error: "Impossible de changer le statut de l'élection." },
        { status: 500 },
      );
    }

    await logAudit({
      acteurId: auth.admin.id,
      acteurEmail: auth.admin.email,
      action: `STATUT_ELECTION_${nouveauStatut.toUpperCase()}`,
      entite: "elections",
      entiteId: id,
      details: {
        ancien_statut: current,
        nouveau_statut: nouveauStatut,
        ...(motifReouverture ? { motif_reouverture: motifReouverture } : {}),
      },
    });

    return NextResponse.json({ election: updated });
  } catch (err) {
    console.error("[elections/statut]", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erreur lors du changement de statut.",
      },
      { status: 500 },
    );
  }
}
