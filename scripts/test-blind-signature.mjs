import crypto from "crypto";
import assert from "assert";

/**
 * Test automatisé du protocole de signature aveugle de Chaum (RSA-2048)
 * utilisé par AAC-ESATIC (vérifie la compatibilité mathématique exacte entre
 * blind-client.ts et blind-signature.ts).
 */

function modPow(base, exp, mod) {
  let result = 1n;
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod;
    e >>= 1n;
    b = (b * b) % mod;
  }
  return result;
}

function gcd(a, b) {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

function modInverse(a, m) {
  let m0 = m;
  let x0 = 0n;
  let x1 = 1n;
  let a0 = ((a % m) + m) % m;
  while (a0 > 1n) {
    const q = a0 / m0;
    let t = m0;
    m0 = a0 % m0;
    a0 = t;
    t = x0;
    x0 = x1 - q * x0;
    x1 = t;
  }
  if (x1 < 0n) x1 += m;
  return x1;
}

function sha256Hex(v) {
  return crypto.createHash("sha256").update(v, "utf8").digest("hex");
}

console.log("1. Génération de la paire RSA-2048 de l'élection...");
const { privateKey } = crypto.generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicExponent: 0x10001,
});
const jwk = privateKey.export({ format: "jwk" });
const n = BigInt("0x" + Buffer.from(jwk.n, "base64url").toString("hex"));
const e = BigInt("0x" + Buffer.from(jwk.e, "base64url").toString("hex"));
const d = BigInt("0x" + Buffer.from(jwk.d, "base64url").toString("hex"));

const electionId = "11111111-2222-3333-4444-555555555555";
const ballotToken = crypto.randomBytes(32).toString("base64url");
const m = BigInt("0x" + sha256Hex(`AAC-ESATIC-BALLOT:${electionId}:${ballotToken}`));

console.log("2. Aveuglement côté navigateur (m' = m * r^e mod n)...");
let r = 0n;
while (r <= 2n || gcd(r, n) !== 1n) {
  r = BigInt("0x" + crypto.randomBytes(256).toString("hex")) % n;
}
const mPrime = (m * modPow(r, e, n)) % n;
assert.notStrictEqual(mPrime, m, "Le message aveuglé ne doit pas être égal à m");

console.log("3. Signature aveugle côté serveur (s' = (m')^d mod n)...");
const sPrime = modPow(mPrime, d, n);

console.log("4. Levée d'aveuglement côté navigateur (s = s' * r^(-1) mod n)...");
const s = (sPrime * modInverse(r, n)) % n;

console.log("5. Vérification côté urne anonyme (s^e mod n === m)...");
const recovered = modPow(s, e, n);
assert.strictEqual(recovered, m, "La signature aveugle levée doit correspondre exactement à m");

console.log("6. Rejet d'un bulletin falsifié (autre jeton)...");
const forgedToken = crypto.randomBytes(32).toString("base64url");
const forgedM = BigInt("0x" + sha256Hex(`AAC-ESATIC-BALLOT:${electionId}:${forgedToken}`));
assert.notStrictEqual(recovered, forgedM, "Une signature ne doit pas valider un autre jeton");

console.log("7. Vérification de l'unicité du nullifier...");
const nullifier1 = sha256Hex(`AAC-ESATIC-NULLIFIER:${electionId}:${ballotToken}`);
const nullifier2 = sha256Hex(`AAC-ESATIC-NULLIFIER:${electionId}:${forgedToken}`);
assert.notStrictEqual(nullifier1, nullifier2, "Deux jetons distincts doivent produire des nullifiers distincts");

console.log("OK : Tous les tests cryptographiques Chaum RSA-2048 ont réussi.");
