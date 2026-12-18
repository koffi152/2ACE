import QRCode from "qrcode";

export async function generateQrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 320,
    color: {
      dark: "#145B42",
      light: "#FFFFFF",
    },
  });
}

export function buildVoteUrl(token: string, origin?: string): string {
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const isLocalOrigin = Boolean(
    origin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin),
  );
  const base = isLocalOrigin
    ? origin!
    : configuredUrl || origin || "http://localhost:3000";
  return `${base.replace(/\/+$/, "")}/vote/${encodeURIComponent(token)}`;
}
