import nodemailer from "nodemailer";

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

export function isEmailServiceConfigured(): boolean {
  const hasGmail = Boolean(
    process.env.GMAIL_USER?.trim() && process.env.GMAIL_APP_PASSWORD?.trim(),
  );
  const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
  return hasGmail || hasResend;
}

async function sendEmailRaw(payload: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{ filename: string; contentBase64: string }>;
}): Promise<{ ok: boolean; error?: string }> {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "").trim();

  // 1. Priorité Gmail SMTP (gratuit, 500 emails/jour vers toutes les adresses, sans domaine)
  if (gmailUser && gmailPass) {
    try {
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: gmailUser,
          pass: gmailPass,
        },
      });

      await transporter.sendMail({
        from: `2ACE - Comité électoral <${gmailUser}>`,
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
        ...(payload.text ? { text: payload.text } : {}),
        attachments: (payload.attachments ?? []).map((att) => ({
          filename: att.filename,
          content: Buffer.from(att.contentBase64, "base64"),
          contentType: "image/png",
        })),
      });

      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Erreur SMTP Gmail inconnue.";
      return { ok: false, error: `Gmail SMTP : ${msg}` };
    }
  }

  // 2. Fallback Resend API
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.EMAIL_FROM?.trim() || "2ACE <onboarding@resend.dev>";

  if (!apiKey) {
    return {
      ok: false,
      error:
        "Aucun service email configuré. Ajoutez GMAIL_USER + GMAIL_APP_PASSWORD (ou RESEND_API_KEY) dans .env.local puis redémarrez.",
    };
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
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        ...(payload.text ? { text: payload.text } : {}),
        ...(payload.attachments && payload.attachments.length > 0
          ? {
              attachments: payload.attachments.map((att) => ({
                filename: att.filename,
                content: att.contentBase64,
              })),
            }
          : {}),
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

const FONT_STACK =
  "'Manrope','Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";

function formatDateCloture(iso: string): string {
  const d = new Date(iso);
  const jour = d.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Africa/Abidjan",
  });
  const heure = d
    .toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Africa/Abidjan",
    })
    .replace(":", " h ");
  return `${jour} à ${heure}`;
}

function originFromUrl(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

/**
 * Gabarit commun : un courrier sobre du comité électoral, sans carte ni badge.
 * Tables + styles en ligne pour rester lisible dans Gmail, Outlook et sur mobile.
 */
function renderLetter(opts: {
  preheader: string;
  logoUrl: string | null;
  body: string;
  footer: string;
}): string {
  const logo = opts.logoUrl
    ? `<img src="${escapeHtml(opts.logoUrl)}" width="28" height="37" alt="2ACE" style="display:block;border:0;" />`
    : "";

  return `<!DOCTYPE html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
  </head>
  <body style="margin:0;padding:0;background:#FFFFFF;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(opts.preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFFFFF;">
      <tr>
        <td align="center" style="padding:32px 20px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;font-family:${FONT_STACK};color:#1F2A24;">
            <tr>
              <td style="padding-bottom:24px;border-bottom:1px solid #E3E9E5;">
                <table role="presentation" cellpadding="0" cellspacing="0">
                  <tr>
                    ${logo ? `<td style="padding-right:12px;vertical-align:middle;">${logo}</td>` : ""}
                    <td style="vertical-align:middle;font-size:13px;line-height:1.4;color:#123D2B;">
                      <strong style="font-size:14px;">2ACE</strong><br />
                      <span style="color:#5B6B62;">Comité électoral</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 0 8px;font-size:15px;line-height:1.65;">
                ${opts.body}
              </td>
            </tr>
            <tr>
              <td style="padding-top:24px;border-top:1px solid #E3E9E5;font-size:12px;line-height:1.6;color:#7A8981;">
                ${opts.footer}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendVoteInvitationEmail(
  input: VoteInvitationEmailInput,
): Promise<{ ok: boolean; error?: string }> {
  const nom = escapeHtml(input.membreNom);
  const titre = escapeHtml(input.electionTitre);
  const url = escapeHtml(input.voteUrl);
  const origin = originFromUrl(input.voteUrl);
  const cloture = input.dateCloture ? formatDateCloture(input.dateCloture) : null;
  const aQr = Boolean(input.qrDataUrl?.startsWith("data:image/png;base64,"));

  const body = `
    <p style="margin:0 0 16px;">Bonjour ${nom},</p>
    <p style="margin:0 0 16px;">
      Le vote pour <strong>${titre}</strong> est ouvert${
        cloture ? ` jusqu'au ${escapeHtml(cloture)}` : ""
      }. Vous êtes inscrit(e) sur la liste électorale et pouvez voter dès maintenant depuis votre téléphone ou votre ordinateur.
    </p>
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
      <tr>
        <td style="border-radius:6px;background:#145B42;">
          <a href="${url}" style="display:inline-block;padding:13px 26px;font-family:${FONT_STACK};font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:6px;">Voter</a>
        </td>
      </tr>
    </table>
    <p style="margin:0 0 16px;">
      Ce lien vous est réservé et ne fonctionne qu'une fois : merci de ne pas le transférer.${
        aQr ? " Le QR code en pièce jointe ouvre le même bulletin." : ""
      }
    </p>
    <p style="margin:0 0 24px;">
      Votre vote reste secret : nous savons que vous avez voté, jamais pour qui.
    </p>
    <p style="margin:0;">
      Le comité électoral<br />
      <span style="color:#5B6B62;">Association des Anciens Caïmans de l'ESATIC</span>
    </p>`;

  const footer = `
    Le bouton ne fonctionne pas ? Copiez cette adresse dans votre navigateur :<br />
    <a href="${url}" style="color:#145B42;word-break:break-all;">${url}</a><br /><br />
    Référence de votre accès : ${escapeHtml(input.codeCourt)}`;

  const html = renderLetter({
    preheader: cloture
      ? `Vote ouvert jusqu'au ${cloture}.`
      : `Le vote pour ${input.electionTitre} est ouvert.`,
    logoUrl: origin ? `${origin}/logo-aac-esatic.png` : null,
    body,
    footer,
  });

  const text = [
    `Bonjour ${input.membreNom},`,
    "",
    `Le vote pour « ${input.electionTitre} » est ouvert${cloture ? ` jusqu'au ${cloture}` : ""}.`,
    "Vous pouvez voter dès maintenant en ouvrant ce lien :",
    input.voteUrl,
    "",
    "Ce lien vous est réservé et ne fonctionne qu'une fois : merci de ne pas le transférer.",
    "Votre vote reste secret : nous savons que vous avez voté, jamais pour qui.",
    "",
    "Le comité électoral",
    "2ACE - Association des Anciens Caïmans de l'ESATIC",
    "",
    `Référence de votre accès : ${input.codeCourt}`,
  ].join("\n");

  const attachments: Array<{ filename: string; contentBase64: string }> = [];
  if (aQr && input.qrDataUrl) {
    attachments.push({
      filename: `2ACE-acces-vote-${input.codeCourt}.png`,
      contentBase64: input.qrDataUrl.replace("data:image/png;base64,", ""),
    });
  }

  return sendEmailRaw({
    to: input.to,
    subject: `Vote ${input.electionTitre} : votre lien personnel`,
    html,
    text,
    attachments,
  });
}

export async function sendOtpCodeEmail(input: {
  to: string;
  membreNom: string;
  electionTitre: string;
  code: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!isEmailServiceConfigured() && process.env.NODE_ENV !== "production") {
    console.info(
      `[OTP DEV] Code de vérification pour ${input.to} (${input.electionTitre}) : ${input.code}`,
    );
    return { ok: true };
  }

  const body = `
    <p style="margin:0 0 16px;">Bonjour ${escapeHtml(input.membreNom)},</p>
    <p style="margin:0 0 20px;">
      Voici votre code pour voter à <strong>${escapeHtml(input.electionTitre)}</strong> :
    </p>
    <p style="margin:0 0 20px;font-size:30px;font-weight:700;letter-spacing:6px;color:#123D2B;">
      ${escapeHtml(input.code)}
    </p>
    <p style="margin:0 0 24px;">
      Il reste valable 10 minutes. Si vous n'avez pas demandé ce code, ignorez simplement ce message.
    </p>
    <p style="margin:0;">Le comité électoral</p>`;

  const html = renderLetter({
    preheader: `Votre code : ${input.code}`,
    logoUrl: null,
    body,
    footer: "Ne communiquez ce code à personne, même à un membre du bureau.",
  });

  const text = [
    `Bonjour ${input.membreNom},`,
    "",
    `Voici votre code pour voter à « ${input.electionTitre} » : ${input.code}`,
    "Il reste valable 10 minutes. Si vous n'avez pas demandé ce code, ignorez simplement ce message.",
    "",
    "Le comité électoral - 2ACE",
  ].join("\n");

  return sendEmailRaw({
    to: input.to,
    subject: `${input.code} est votre code de vote 2ACE`,
    html,
    text,
  });
}
