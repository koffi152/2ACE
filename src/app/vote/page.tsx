"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Mail, QrCode, ShieldCheck, ArrowRight, KeyRound } from "lucide-react";
import { PublicHeader } from "@/components/shared/PublicHeader";
import { PublicFooter } from "@/components/shared/PublicFooter";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";

interface OpenElection {
  id: string;
  titre: string;
  date_cloture: string | null;
}

export default function VoteIndexPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"email" | "qr">("email");

  // Élections ouvertes
  const [elections, setElections] = useState<OpenElection[]>([]);
  const [electionId, setElectionId] = useState("");
  const [loadingElections, setLoadingElections] = useState(true);

  // Flux Email + OTP
  const [email, setEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpInfo, setOtpInfo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  // Flux QR / Lien
  const [rawInput, setRawInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/vote/open-elections")
      .then((r) => r.json())
      .then((d) => {
        const list: OpenElection[] = d.elections || [];
        setElections(list);
        if (list.length > 0) setElectionId(list[0].id);
      })
      .catch(() => setElections([]))
      .finally(() => setLoadingElections(false));
  }, []);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOtpInfo(null);
    setBusy(true);

    try {
      const res = await fetch("/api/vote/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ election_id: electionId, email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Vérification impossible.");
      } else {
        setOtpSent(true);
        setOtpInfo(data.message);
      }
    } catch {
      setError("Erreur réseau.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const res = await fetch("/api/vote/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ election_id: electionId, email, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Code invalide.");
        setBusy(false);
        return;
      }

      router.push(`/vote/${encodeURIComponent(data.token)}`);
    } catch {
      setError("Erreur réseau.");
      setBusy(false);
    }
  }

  function handleQrSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmed = rawInput.trim();
    if (!trimmed) {
      setError("Veuillez saisir votre lien ou jeton d'accès.");
      return;
    }

    let token = trimmed;
    const match = trimmed.match(/\/vote\/([^/?#]+)/);
    if (match?.[1]) {
      token = decodeURIComponent(match[1]);
    }

    router.push(`/vote/${encodeURIComponent(token)}`);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <Card className="border-t-2 border-t-[#D5A84B]">
            <CardContent className="space-y-5 p-6">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#145B42]">
                  2ACE · Espace électeur
                </p>
                <h1 className="text-xl font-bold text-[#123D2B]">
                  Accéder à votre bulletin
                </h1>
              </div>

              {/* Sélecteur de mode */}
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-[#E2E8E4] bg-[#F4F6F4] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("email");
                    setError(null);
                  }}
                  className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
                    mode === "email"
                      ? "bg-white text-[#123D2B] shadow-xs"
                      : "text-[#5C6B63] hover:text-[#123D2B]"
                  }`}
                >
                  <Mail className="h-3.5 w-3.5 text-[#145B42]" strokeWidth={1.75} />
                  Par email
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("qr");
                    setError(null);
                  }}
                  className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
                    mode === "qr"
                      ? "bg-white text-[#123D2B] shadow-xs"
                      : "text-[#5C6B63] hover:text-[#123D2B]"
                  }`}
                >
                  <QrCode className="h-3.5 w-3.5 text-[#145B42]" strokeWidth={1.75} />
                  QR Code / Lien
                </button>
              </div>

              {error && <Alert variant="error">{error}</Alert>}

              <AnimatePresence mode="wait">
                {mode === "email" ? (
                  <motion.div
                    key="mode-email"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-4"
                  >
                    {loadingElections ? (
                      <p className="text-xs text-[#5C6B63]">
                        Vérification des scrutins ouverts...
                      </p>
                    ) : elections.length === 0 ? (
                      <Alert variant="info">
                        Aucun scrutin n'est actuellement ouvert au vote.
                      </Alert>
                    ) : !otpSent ? (
                      <form onSubmit={handleRequestOtp} className="space-y-3.5">
                        {elections.length > 1 && (
                          <div>
                            <label
                              htmlFor="election-select"
                              className="mb-1 block text-xs font-semibold text-[#123D2B]"
                            >
                              Scrutin
                            </label>
                            <select
                              id="election-select"
                              value={electionId}
                              onChange={(e) => setElectionId(e.target.value)}
                              className="w-full rounded-lg border border-[#E2E8E4] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#145B42]"
                            >
                              {elections.map((el) => (
                                <option key={el.id} value={el.id}>
                                  {el.titre}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {elections.length === 1 && (
                          <div className="rounded-lg border border-[#E2E8E4] bg-[#F4F6F4]/70 px-3.5 py-2.5">
                            <p className="text-[11px] font-medium text-[#5C6B63]">
                              Scrutin ouvert
                            </p>
                            <p className="text-sm font-semibold text-[#123D2B]">
                              {elections[0].titre}
                            </p>
                          </div>
                        )}

                        <div>
                          <label
                            htmlFor="voter-email"
                            className="mb-1 block text-xs font-semibold text-[#123D2B]"
                          >
                            Votre adresse email de membre
                          </label>
                          <input
                            id="voter-email"
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="prenom.nom@exemple.com"
                            className="w-full rounded-lg border border-[#E2E8E4] bg-white px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[#145B42] focus:ring-2 focus:ring-[#145B42]/15"
                          />
                        </div>

                        <Button
                          type="submit"
                          size="lg"
                          loading={busy}
                          className="w-full"
                        >
                          Recevoir mon code à 6 chiffres
                          <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                        </Button>
                      </form>
                    ) : (
                      <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                        {otpInfo && <Alert variant="success">{otpInfo}</Alert>}

                        <div>
                          <label
                            htmlFor="otp-code"
                            className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#123D2B]"
                          >
                            <KeyRound className="h-3.5 w-3.5 text-[#145B42]" strokeWidth={1.75} />
                            Code de vérification (6 chiffres)
                          </label>
                          <input
                            id="otp-code"
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            required
                            value={code}
                            onChange={(e) =>
                              setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                            }
                            placeholder="000000"
                            className="w-full rounded-lg border border-[#E2E8E4] bg-white px-3.5 py-3 text-center font-mono text-xl font-bold tracking-[0.4em] text-[#123D2B] outline-none focus:border-[#145B42] focus:ring-2 focus:ring-[#145B42]/15"
                          />
                        </div>

                        <Button
                          type="submit"
                          size="lg"
                          loading={busy}
                          disabled={code.length !== 6}
                          className="w-full"
                        >
                          Valider et accéder au vote
                          <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                        </Button>

                        <button
                          type="button"
                          onClick={() => {
                            setOtpSent(false);
                            setCode("");
                            setError(null);
                          }}
                          className="w-full cursor-pointer text-center text-xs font-medium text-[#5C6B63] hover:text-[#123D2B]"
                        >
                          Changer d'email ou renvoyer un code
                        </button>
                      </form>
                    )}
                  </motion.div>
                ) : (
                  <motion.form
                    key="mode-qr"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleQrSubmit}
                    className="space-y-3.5"
                  >
                    <div>
                      <label
                        htmlFor="vote-token"
                        className="mb-1 block text-xs font-semibold text-[#123D2B]"
                      >
                        Lien ou jeton individuel
                      </label>
                      <input
                        id="vote-token"
                        type="text"
                        value={rawInput}
                        onChange={(e) => setRawInput(e.target.value)}
                        placeholder="Collez votre lien ou code de vote..."
                        className="w-full rounded-lg border border-[#E2E8E4] bg-white px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[#145B42] focus:ring-2 focus:ring-[#145B42]/15"
                      />
                    </div>
                    <Button type="submit" size="lg" className="w-full">
                      Ouvrir mon bulletin
                      <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                    </Button>
                  </motion.form>
                )}
              </AnimatePresence>

              <div className="flex items-center gap-2 border-t border-[#E2E8E4] pt-4 text-xs text-[#5C6B63]">
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-[#145B42]"
                  strokeWidth={1.75}
                />
                <span>1 seul vote par membre · Bulletin 100 % anonyme</span>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </main>
      <PublicFooter />
    </div>
  );
}
