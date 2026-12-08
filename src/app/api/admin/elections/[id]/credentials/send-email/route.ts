import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isEmailServiceConfigured,
  sendVoteInvitationEmail,
} from "@/lib/email/resend";
import { logAudit } from "@/services/audit";

interface SendItem {
  credential_id?: string;
  membre_nom?: string;
  membre_email?: string | null;
  code_court?: string;
  vote_url?: string;
  qr_data_url?: string;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id: electionId } = await context.params;

  if (!isEmailServiceConfigured()) {
    return NextResponse.json(
      {
        error:
          "Envoi d'email non configuré : ajoutez GMAIL_USER et GMAIL_APP_PASSWORD (ou RESEND_API_KEY) dans .env.local puis redémarrez le serveur.",
      },
      { status: 400 },
    );
  }

  try {
    const body = await request.json();
    const items: SendItem[] = Array.isArray(body.items) ? body.items : [];

    if (items.length === 0) {
      return NextResponse.json(
        { error: "Aucun destinataire fourni." },
        { status: 400 },
      );
    }

    const db = createAdminClient();
    const { data: election } = await db
      .from("elections")
      .select("id, titre, date_cloture")
      .eq("id", electionId)
      .maybeSingle();

    if (!election) {
      return NextResponse.json(
        { error: "Élection introuvable." },
        { status: 404 },
      );
    }

    let envoyes = 0;
    let ignores = 0;
    const erreurs: Array<{ membre: string; raison: string }> = [];

    for (const item of items) {
      const email = item.membre_email?.trim();
      const nom = item.membre_nom?.trim() || "Membre 2ACE";

      if (!email || !item.vote_url || !item.code_court) {
        ignores += 1;
        continue;
      }

      const result = await sendVoteInvitationEmail({
        to: email,
        membreNom: nom,
        electionTitre: election.titre,
        dateCloture: election.date_cloture,
        codeCourt: item.code_court,
        voteUrl: item.vote_url,
        qrDataUrl: item.qr_data_url,
      });

      if (result.ok) {
        envoyes += 1;
      } else {
        erreurs.push({
          membre: nom,
          raison: result.error || "Échec d'envoi",
        });
      }

      // Respecter la limite Resend (2 requêtes/sec en offre gratuite)
      if (items.length > 1) {
        await new Promise((r) => setTimeout(r, 550));
      }
    }

    // Audit sans jamais enregistrer les liens de vote ni jetons
    await logAudit({
      acteurId: auth.admin.id,
      acteurEmail: auth.admin.email,
      action: "ENVOI_EMAILS_CONVOCATION",
      entite: "elections",
      entiteId: electionId,
      details: { envoyes, ignores, erreurs: erreurs.length },
    });

    return NextResponse.json({ envoyes, ignores, erreurs });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}
