export interface VoteInvitationEmailInput {
  to: string;
  membreNom: string;
  electionTitre: string;
  dateCloture?: string | null;
  codeCourt: string;
  voteUrl: string;
  qrDataUrl?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendVoteInvitationEmail(
  input: VoteInvitationEmailInput,
): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.EMAIL_FROM?.trim() || "2ACE <onboarding@resend.dev>";

  if (!apiKey) {
    return {
      ok: false,
      error:
        "RESEND_API_KEY n'est pas configurée dans .env.local. Créez une clé gratuite sur resend.com puis redémarrez le serveur.",
    };
  }

  const clotureText = input.dateCloture
    ? `<p style="margin:0 0 16px;color:#5C6B63;font-size:13px;">Clôture prévue le <strong>${escapeHtml(
        new Date(input.dateCloture).toLocaleString("fr-FR"),
      )}</strong></p>`
    : "";

  const html = `
<!DOCTYPE html>
<html lang="fr">
  <body style="margin:0;padding:24px;background:#F4F6F4;font-family:Arial,Helvetica,sans-serif;color:#26332D;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8E4;border-top:3px solid #D5A84B;border-radius:10px;overflow:hidden;">
      <tr>
        <td style="padding:24px 28px;border-bottom:1px solid #E2E8E4;">
          <div style="font-size:16px;font-weight:700;color:#123D2B;">2ACE</div>
          <div style="font-size:12px;color:#5C6B63;">Association des Anciens Caïmans de l'ESATIC</div>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <p style="margin:0 0 12px;font-size:14px;">Bonjour <strong>${escapeHtml(input.membreNom)}</strong>,</p>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#26332D;">
            Vous êtes convié(e) à participer au scrutin : <strong>${escapeHtml(input.electionTitre)}</strong>.
          </p>
          ${clotureText}
          <p style="margin:24px 0;">
            <a href="${escapeHtml(input.voteUrl)}" style="display:inline-block;padding:12px 24px;background:#145B42;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;border-radius:8px;">
              Accéder à mon bulletin de vote
            </a>
          </p>
          <p style="margin:0 0 12px;font-size:12px;color:#5C6B63;line-height:1.5;">
            Si le bouton ne s'ouvre pas, copiez ce lien dans votre navigateur :<br/>
            <span style="word-break:break-all;color:#145B42;">${escapeHtml(input.voteUrl)}</span>
          </p>
          <div style="margin-top:20px;padding:12px 14px;background:#F4F6F4;border-radius:8px;font-size:12px;color:#5C6B63;line-height:1.5;">
            <strong>Strictement personnel &amp; confidentiel</strong> (Réf. ${escapeHtml(input.codeCourt)}) :<br/>
            Ne partagez ni ce lien ni le QR Code en pièce jointe. Ce droit est à usage unique et votre choix reste 100 % anonyme.
          </div>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

  const attachments: Array<{ filename: string; content: string }> = [];
  if (input.qrDataUrl?.startsWith("data:image/png;base64,")) {
    attachments.push({
      filename: `QR-2ACE-${input.codeCourt}.png`,
      content: input.qrDataUrl.replace("data:image/png;base64,", ""),
    });
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: `2ACE — Votre accès individuel au vote : ${input.electionTitre}`,
        html,
        ...(attachments.length > 0 ? { attachments } : {}),
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      return {
        ok: false,
        error:
          (typeof errData.message === "string" && errData.message) ||
          `Erreur Resend (${res.status})`,
      };
    }

    return { ok: true };
  } catch {
    return { ok: false, error: "Erreur réseau lors de l'envoi de l'email." };
  }
}

export async function sendOtpCodeEmail(input: {
  to: string;
  membreNom: string;
  electionTitre: string;
  code: string;
}): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.EMAIL_FROM?.trim() || "2ACE <onboarding@resend.dev>";

  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `[OTP DEV] Code de vérification pour ${input.to} (${input.electionTitre}) : ${input.code}`,
      );
      return { ok: true };
    }
    return {
      ok: false,
      error: "Service email (RESEND_API_KEY) non configuré sur le serveur.",
    };
  }

  const html = `
<!DOCTYPE html>
<html lang="fr">
  <body style="margin:0;padding:24px;background:#F4F6F4;font-family:Arial,Helvetica,sans-serif;color:#26332D;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8E4;border-top:3px solid #D5A84B;border-radius:10px;overflow:hidden;">
      <tr>
        <td style="padding:20px 24px;border-bottom:1px solid #E2E8E4;">
          <div style="font-size:16px;font-weight:700;color:#123D2B;">2ACE</div>
          <div style="font-size:12px;color:#5C6B63;">Association des Anciens Caïmans de l'ESATIC</div>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <p style="margin:0 0 12px;font-size:14px;">Bonjour <strong>${escapeHtml(input.membreNom)}</strong>,</p>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">
            Voici votre code de vérification personnel pour accéder au scrutin <strong>${escapeHtml(input.electionTitre)}</strong> :
          </p>
          <div style="margin:20px 0;padding:16px;background:#EAF2ED;border:1px solid #c8dfd1;border-radius:8px;text-align:center;font-size:28px;font-weight:700;letter-spacing:8px;color:#123D2B;">
            ${escapeHtml(input.code)}
          </div>
          <p style="margin:0;font-size:12px;color:#5C6B63;line-height:1.5;">
            Ce code expire dans <strong>10 minutes</strong> et ne peut être utilisé qu'une seule fois. Ne le partagez avec personne.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: `2ACE — Votre code de vote : ${input.code}`,
        html,
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      return {
        ok: false,
        error:
          (typeof errData.message === "string" && errData.message) ||
          `Erreur Resend (${res.status})`,
      };
    }

    return { ok: true };
  } catch {
    return { ok: false, error: "Erreur réseau lors de l'envoi du code." };
  }
}
