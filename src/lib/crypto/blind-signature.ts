import crypto from "crypto";

/**
 * Protocole de signatures aveugles de Chaum (RSA-2048) pour le scrutin anonyme AAC-ESATIC.
 *
 * Propriété cryptographique :
 * - L'électeur génère localement un jeton de bulletin aléatoire T et un facteur d'aveuglement r.
 * - Il calcule m = H("AAC-ESATIC-BALLOT:" || electionId || ":" || T) et envoie m' = m * r^e mod n.
 * - Le serveur vérifie l'éligibilité (QR Code), enregistre la participation, et renvoie s' = (m')^d mod n
 *   sans jamais voir T ni m.
 * - L'électeur lève l'aveuglement localement : s = s' * r^(-1) mod n = m^d mod n.
 * - Lors du dépôt dans l'urne, l'électeur envoie (T, s, choix) SANS aucune identité.
 * - Le serveur vérifie s^e mod n == m et l'unicité de nullifier = H("AAC-ESATIC-NULLIFIER:" || electionId || ":" || T).
 */

const ZERO = BigInt(0);
const ONE = BigInt(1);

export function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  if (mod === ONE) return ZERO;
  let result = ONE;
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  while (e > ZERO) {
    if (e & ONE) {
      result = (result * b) % mod;
    }
    e >>= ONE;
    b = (b * b) % mod;
  }
  return result;
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function generateShortCode(): string {
  return `CR-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export function computeBallotMessageBigInt(
  electionId: string,
  ballotToken: string,
): bigint {
  const digestHex = sha256Hex(`AAC-ESATIC-BALLOT:${electionId}:${ballotToken}`);
  return BigInt(`0x${digestHex}`);
}

export function computeNullifierHash(
  electionId: string,
  ballotToken: string,
): string {
  return sha256Hex(`AAC-ESATIC-NULLIFIER:${electionId}:${ballotToken}`);
}

function getMasterKey(): Buffer {
  const secret = process.env.VOTING_CRYPTO_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "Configuration serveur incomplète : VOTING_CRYPTO_SECRET doit contenir au moins 32 caractères.",
    );
  }
  return crypto.createHash("sha256").update(secret, "utf8").digest();
}

export function encryptPrivateExponent(dHex: string): string {
  const key = getMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(dHex, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptPrivateExponent(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 3) {
    throw new Error("Format de clé privée chiffrée invalide.");
  }
  const [ivHex, tagHex, dataHex] = parts;
  const key = getMasterKey();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivHex, "hex"),
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

function b64UrlToHex(value: string): string {
  return Buffer.from(value, "base64url").toString("hex");
}

export function generateElectionRsaKeys(): {
  nHex: string;
  eHex: string;
  dEncrypted: string;
} {
  const { privateKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicExponent: 0x10001,
  });

  const jwk = privateKey.export({ format: "jwk" }) as {
    n?: string;
    e?: string;
    d?: string;
  };

  if (!jwk.n || !jwk.e || !jwk.d) {
    throw new Error("Impossible d'exporter les paramètres RSA de l'élection.");
  }

  const nHex = b64UrlToHex(jwk.n);
  const eHex = b64UrlToHex(jwk.e);
  const dHex = b64UrlToHex(jwk.d);
  const dEncrypted = encryptPrivateExponent(dHex);

  return { nHex, eHex, dEncrypted };
}

export function blindSignMessage(
  blindedHex: string,
  dEncrypted: string,
  nHex: string,
): string {
  if (!/^[0-9a-fA-F]+$/.test(blindedHex)) {
    throw new Error("Message aveuglé invalide.");
  }

  const n = BigInt(`0x${nHex}`);
  const mPrime = BigInt(`0x${blindedHex}`);

  if (mPrime <= ONE || mPrime >= n) {
    throw new Error("Le message aveuglé est hors bornes.");
  }

  const dHex = decryptPrivateExponent(dEncrypted);
  const d = BigInt(`0x${dHex}`);
  const sPrime = modPow(mPrime, d, n);
  return sPrime.toString(16);
}

export function verifyUnblindedSignature(
  electionId: string,
  ballotToken: string,
  signatureHex: string,
  nHex: string,
  eHex: string,
): boolean {
  if (!/^[0-9a-fA-F]+$/.test(signatureHex)) {
    return false;
  }

  const n = BigInt(`0x${nHex}`);
  const e = BigInt(`0x${eHex}`);
  const s = BigInt(`0x${signatureHex}`);

  if (s <= ONE || s >= n) {
    return false;
  }

  const expectedM = computeBallotMessageBigInt(electionId, ballotToken);
  const recoveredM = modPow(s, e, n);
  return recoveredM === expectedM;
}
