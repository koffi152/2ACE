import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  generateSecureToken,
  generateShortCode,
  sha256Hex,
} from "@/lib/crypto/blind-signature";
import { buildVoteUrl, generateQrDataUrl } from "@/lib/qr/generate";
import { logAudit } from "@/services/audit";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; credId: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id: electionId, credId } = await context.params;
  const origin = new URL(request.url).origin;

  try {
    const body = await request.json().catch(() => ({}));
    const motif =
      typeof body.motif === "string" && body.motif.trim()
        ? body.motif.trim()
        : "Droit compromis ou perdu";
    const remplacer = body.remplacer !== false;

    const db = createAdminClient();
    const { data: cred } = await db
      .from("credentials_emis")
      .select("id, election_id, autorisation_id, statut, code_court")
      .eq("id", credId)
      .eq("election_id", electionId)
      .maybeSingle();

    if (!cred) {
      return NextResponse.json(
        { error: "Droit de vote introuvable." },
        { status: 404 },
      );
    }

    if (cred.statut === "utilise") {
      return NextResponse.json(
        {
          error:
            "Ce droit de vote a déjà été utilisé : il ne peut plus être révoqué ni remplacé.",
        },
        { status: 400 },
      );
    }

    if (cred.statut !== "actif") {
      return NextResponse.json(
        { error: "Ce droit de vote n'est plus actif." },
        { status: 400 },
      );
    }

    // 1. Révoquer l'ancien droit
    const { error: revErr } = await db
      .from("credentials_emis")
      .update({
        statut: "revoque",
        revoque_at: new Date().toISOString(),
        motif_revocation: motif,
      })
      .eq("id", credId)
      .eq("statut", "actif");

    if (revErr) {
      return NextResponse.json(
        { error: "Échec de la révocation du droit de vote." },
        { status: 500 },
      );
    }

    let replacement = null;

    if (remplacer) {
      const { data: election } = await db
        .from("elections")
        .select("date_cloture")
        .eq("id", electionId)
        .maybeSingle();

      const rawToken = generateSecureToken(32);
      const tokenHash = sha256Hex(rawToken);
      const codeCourt = generateShortCode();

      const { data: newCred, error: newErr } = await db
        .from("credentials_emis")
        .insert({
          election_id: electionId,
          autorisation_id: cred.autorisation_id,
          token_hash: tokenHash,
          code_court: codeCourt,
          statut: "actif",
          expire_at: election?.date_cloture ?? null,
        })
        .select("id")
        .single();

      if (newErr || !newCred) {
        return NextResponse.json(
          { error: "Droit révoqué, mais impossible d'émettre le remplacement." },
          { status: 500 },
        );
      }

      await db
        .from("credentials_emis")
        .update({ remplace_par: newCred.id })
        .eq("id", credId);

      const { data: aut } = await db
        .from("autorisations_vote")
        .select("membre:membres(nom, prenoms, reference_membre, email)")
        .eq("id", cred.autorisation_id)
        .maybeSingle();

      const membreObj = Array.isArray(aut?.membre) ? aut.membre[0] : aut?.membre;
      const voteUrl = buildVoteUrl(rawToken, origin);
      const qrDataUrl = await generateQrDataUrl(voteUrl);

      replacement = {
        credential_id: newCred.id,
        autorisation_id: cred.autorisation_id,
        code_court: codeCourt,
        membre_nom: membreObj
          ? `${membreObj.nom} ${membreObj.prenoms}`
          : "Membre",
        membre_reference: membreObj?.reference_membre ?? null,
        membre_email: membreObj?.email ?? null,
        vote_url: voteUrl,
        qr_data_url: qrDataUrl,
      };
    } else {
      await db
        .from("autorisations_vote")
        .update({ statut_participation: "revoque" })
        .eq("id", cred.autorisation_id);
    }

    await logAudit({
      acteurId: auth.admin.id,
      acteurEmail: auth.admin.email,
      action: remplacer
        ? "REVOCATION_ET_REMPLACEMENT_CREDENTIAL"
        : "REVOCATION_CREDENTIAL",
      entite: "credentials_emis",
      entiteId: credId,
      details: {
        ancien_code: cred.code_court,
        nouveau_code: replacement?.code_court ?? null,
        motif,
      },
    });

    return NextResponse.json({ ok: true, replacement });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}
