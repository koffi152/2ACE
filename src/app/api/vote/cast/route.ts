import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  computeNullifierHash,
  verifyUnblindedSignature,
} from "@/lib/crypto/blind-signature";
import { checkRateLimit, getClientIpKey } from "@/lib/crypto/rate-limit";

/**
 * ÉTAPE 2 DU PROTOCOLE ANONYME (Domaine Urne) :
 * - Ne reçoit AUCUNE identité, AUCUN token de QR Code, AUCUN identifiant de membre.
 * - Vérifie la signature aveugle levée : s^e mod n == H("AAC-ESATIC-BALLOT:" || election_id || ":" || ballot_token).
 * - Empêche le double dépôt via UNIQUE(election_id, nullifier_hash).
 * - Enregistre le bulletin de manière immuable dans `bulletins` + `choix_bulletins`.
 */
export async function POST(request: Request) {
  const rl = checkRateLimit(getClientIpKey(request, "vote-cast"), 20, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de requêtes. Veuillez patienter." },
      { status: 429 },
    );
  }

  try {
    const body = await request.json();
    const electionId =
      typeof body.election_id === "string" ? body.election_id.trim() : "";
    const ballotToken =
      typeof body.ballot_token === "string" ? body.ballot_token.trim() : "";
    const signature =
      typeof body.signature === "string" ? body.signature.trim() : "";
    const estBlanc = body.est_blanc === true;
    const candidatIds: string[] = Array.isArray(body.candidat_ids)
      ? Array.from(
          new Set(
            body.candidat_ids.filter(
              (id: unknown): id is string =>
                typeof id === "string" && id.trim().length > 0,
            ),
          ),
        )
      : [];

    if (!electionId || !ballotToken || !signature) {
      return NextResponse.json(
        { error: "Bulletin ou signature cryptographique manquant." },
        { status: 400 },
      );
    }

    const db = createAdminClient();
    const { data: election } = await db
      .from("elections")
      .select(
        "id, titre, statut, max_choix, vote_blanc_autorise, date_ouverture, date_cloture, cle_publique_n, cle_publique_e",
      )
      .eq("id", electionId)
      .maybeSingle();

    if (
      !election ||
      election.statut !== "ouverte" ||
      !election.cle_publique_n ||
      !election.cle_publique_e
    ) {
      return NextResponse.json(
        { error: "Ce scrutin n'accepte plus de bulletins." },
        { status: 403 },
      );
    }

    // 1. Vérification mathématique de la signature aveugle levée
    const validSig = verifyUnblindedSignature(
      election.id,
      ballotToken,
      signature,
      election.cle_publique_n,
      election.cle_publique_e,
    );

    if (!validSig) {
      return NextResponse.json(
        { error: "Signature cryptographique du bulletin invalide." },
        { status: 403 },
      );
    }

    // 2. Validation des choix
    if (estBlanc) {
      if (!election.vote_blanc_autorise) {
        return NextResponse.json(
          { error: "Le vote blanc n'est pas autorisé pour ce scrutin." },
          { status: 400 },
        );
      }
      if (candidatIds.length > 0) {
        return NextResponse.json(
          { error: "Un bulletin blanc ne peut pas contenir de candidat." },
          { status: 400 },
        );
      }
    } else {
      if (candidatIds.length < 1 || candidatIds.length > election.max_choix) {
        return NextResponse.json(
          {
            error: `Vous devez sélectionner entre 1 et ${election.max_choix} candidat(s).`,
          },
          { status: 400 },
        );
      }

      const { data: validCandidats } = await db
        .from("candidats")
        .select("id")
        .eq("election_id", election.id)
        .in("id", candidatIds);

      if (!validCandidats || validCandidats.length !== candidatIds.length) {
        return NextResponse.json(
          { error: "Un ou plusieurs candidats sélectionnés sont invalides." },
          { status: 400 },
        );
      }
    }

    // 3. Insertion anonyme avec protection anti-double-dépôt par nullifier_hash
    const nullifierHash = computeNullifierHash(election.id, ballotToken);

    const { data: bulletin, error: bulErr } = await db
      .from("bulletins")
      .insert({
        election_id: election.id,
        nullifier_hash: nullifierHash,
        est_blanc: estBlanc,
        signature_validee: true,
      })
      .select("id, created_at")
      .single();

    if (bulErr || !bulletin) {
      // Code 23505 = violation de contrainte unique (nullifier déjà utilisé)
      if (bulErr?.code === "23505") {
        return NextResponse.json(
          { error: "Ce bulletin anonyme a déjà été déposé dans l'urne." },
          { status: 409 },
        );
      }
      return NextResponse.json(
        { error: "Impossible d'enregistrer le bulletin dans l'urne." },
        { status: 500 },
      );
    }

    if (!estBlanc && candidatIds.length > 0) {
      const choixRows = candidatIds.map((candidat_id) => ({
        bulletin_id: bulletin.id,
        election_id: election.id,
        candidat_id,
      }));

      const { error: choixErr } = await db
        .from("choix_bulletins")
        .insert(choixRows);

      if (choixErr) {
        return NextResponse.json(
          { error: "Erreur lors de l'enregistrement des choix du bulletin." },
          { status: 500 },
        );
      }
    }

    // Confirmation neutre : ne JAMAIS renvoyer ni afficher le choix de l'électeur
    return NextResponse.json(
      {
        ok: true,
        election_titre: election.titre,
        horodatage: bulletin.created_at,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("[vote/cast]", err);
    return NextResponse.json(
      { error: "Erreur lors du dépôt du bulletin." },
      { status: 500 },
    );
  }
}
