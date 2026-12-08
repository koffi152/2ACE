/**
 * Primitives côté navigateur pour le protocole de signatures aveugles de Chaum (RSA-2048).
 * Utilise exclusivement WebCrypto et BigInt natifs — le facteur d'aveuglement `r` et le
 * jeton anonyme `ballotToken` ne quittent jamais le navigateur lors de l'étape d'émargement.
 */

const ZERO = BigInt(0);
const ONE = BigInt(1);
const TWO = BigInt(2);

function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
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

function gcd(a: bigint, b: bigint): bigint {
  let x = a < ZERO ? -a : a;
  let y = b < ZERO ? -b : b;
  while (y !== ZERO) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

function modInverse(a: bigint, m: bigint): bigint {
  let m0 = m;
  let x0 = ZERO;
  let x1 = ONE;
  let a0 = ((a % m) + m) % m;

  while (a0 > ONE) {
    if (m0 === ZERO) {
      throw new Error("Inverse modulaire inexistant.");
    }
    const q = a0 / m0;
    let t = m0;
    m0 = a0 % m0;
    a0 = t;

    t = x0;
    x0 = x1 - q * x0;
    x1 = t;
  }

  if (x1 < ZERO) x1 += m;
  return x1;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256HexBrowser(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return bytesToHex(new Uint8Array(hashBuffer));
}

function randomBigIntBelow(maxExclusive: bigint, byteLength: number): bigint {
  const buf = new Uint8Array(byteLength);
  for (let attempt = 0; attempt < 100; attempt++) {
    crypto.getRandomValues(buf);
    const candidate = BigInt(`0x${bytesToHex(buf)}`) % maxExclusive;
    if (candidate > TWO && gcd(candidate, maxExclusive) === ONE) {
      return candidate;
    }
  }
  throw new Error("Impossible de générer un facteur d'aveuglement cryptographique.");
}

export interface BlindedBallotPreparation {
  ballotToken: string;
  blindingFactorHex: string;
  blindedMessageHex: string;
}

export async function prepareBlindedBallot(
  electionId: string,
  nHex: string,
  eHex: string,
): Promise<BlindedBallotPreparation> {
  const n = BigInt(`0x${nHex}`);
  const e = BigInt(`0x${eHex}`);

  const tokenBytes = new Uint8Array(32);
  crypto.getRandomValues(tokenBytes);
  const ballotToken = bytesToBase64Url(tokenBytes);

  const mHex = await sha256HexBrowser(
    `AAC-ESATIC-BALLOT:${electionId}:${ballotToken}`,
  );
  const m = BigInt(`0x${mHex}`);

  const r = randomBigIntBelow(n, Math.ceil(nHex.length / 2));
  const rPowE = modPow(r, e, n);
  const mPrime = (m * rPowE) % n;

  return {
    ballotToken,
    blindingFactorHex: r.toString(16),
    blindedMessageHex: mPrime.toString(16),
  };
}

export function unblindSignature(
  blindedSignatureHex: string,
  blindingFactorHex: string,
  nHex: string,
): string {
  const n = BigInt(`0x${nHex}`);
  const sPrime = BigInt(`0x${blindedSignatureHex}`);
  const r = BigInt(`0x${blindingFactorHex}`);
  const rInv = modInverse(r, n);
  const s = (sPrime * rInv) % n;
  return s.toString(16);
}
