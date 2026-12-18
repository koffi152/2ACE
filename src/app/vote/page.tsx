"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { VoterShell } from "@/components/voting/VoterShell";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EASE_OUT } from "@/components/ui/MotionPrimitives";

interface OpenElection {
  id: string;
  titre: string;
  date_cloture: string | null;
}

const inputClass =
  "w-full rounded-md border border-[#CBD5CF] bg-white px-3.5 py-3 text-[15px] text-[#1F2A24] outline-none transition-colors placeholder:text-[#9AA69F] focus:border-[#145B42] focus:ring-2 focus:ring-[#145B42]/15";

function formatCloture(iso: string): string {
  const d = new Date(iso);
  const jour = d.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const heure = d
    .toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
    .replace(":", " h ");
  return `${jour} à ${heure}`;
}

export default function VoteIndexPage() {
  const router = useRouter();

  const [elections, setElections] = useState<OpenElection[]>([]);
  const [electionId, setElectionId] = useState("");
  const [loadingElections, setLoadingElections] = useState(true);

  const [email, setEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showLink, setShowLink] = useState(false);
  const [rawInput, setRawInput] = useState("");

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

  const selected = elections.find((e) => e.id === electionId) ?? null;

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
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
      }
    } catch {
      setError("Connexion impossible. Vérifiez votre réseau et réessayez.");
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
      setError("Connexion impossible. Vérifiez votre réseau et réessayez.");
      setBusy(false);
    }
  }

  function handleLinkSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmed = rawInput.trim();
    if (!trimmed) {
      setError("Collez le lien reçu par email.");
      return;
    }
    let token = trimmed;
    const match = trimmed.match(/\/vote\/([^/?#]+)/);
    if (match?.[1]) token = decodeURIComponent(match[1]);
    router.push(`/vote/${encodeURIComponent(token)}`);
  }

  function resetEmail() {
    setOtpSent(false);
    setCode("");
    setError(null);
  }

  if (loadingElections) {
    return (
      <VoterShell>
        <div className="space-y-3" aria-busy="true">
          <div className="h-8 w-2/3 animate-pulse rounded bg-[#EEF2EF]" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-[#EEF2EF]" />
        </div>
      </VoterShell>
    );
  }

  if (elections.length === 0) {
    return (
      <VoterShell>
        <h1 className="text-2xl font-bold text-[#123D2B] sm:text-3xl">
          Aucun vote en cours
        </h1>
        <p className="mt-3 max-w-md text-[15px] leading-relaxed text-[#4A5A52]">
          Il n&apos;y a pas de scrutin ouvert pour le moment. Vous serez prévenu(e)
          par email à l&apos;ouverture du prochain vote.
        </p>
        <Link
          href="/resultats"
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#145B42] underline-offset-4 hover:underline"
        >
          Consulter les résultats publiés
          <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
        </Link>
      </VoterShell>
    );
  }

  return (
    <VoterShell>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
        className="max-w-md"
      >
        <h1 className="text-2xl font-bold leading-tight text-[#123D2B] sm:text-3xl">
          {elections.length === 1 ? elections[0].titre : "Votes en cours"}
        </h1>
        {selected?.date_cloture && (
          <p className="mt-2 text-[15px] text-[#4A5A52]">
            Vote ouvert jusqu&apos;au {formatCloture(selected.date_cloture)}.
          </p>
        )}

        <div className="mt-8">
          {error && (
            <div className="mb-5">
              <Alert variant="error">{error}</Alert>
            </div>
          )}

          <AnimatePresence mode="wait" initial={false}>
            {!otpSent ? (
              <motion.form
                key="email"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                onSubmit={handleRequestOtp}
                className="space-y-5"
              >
                {elections.length > 1 && (
                  <div>
                    <label
                      htmlFor="election-select"
                      className="mb-1.5 block text-sm font-semibold text-[#123D2B]"
                    >
                      Scrutin
                    </label>
                    <select
                      id="election-select"
                      value={electionId}
                      onChange={(e) => setElectionId(e.target.value)}
                      className={inputClass}
                    >
                      {elections.map((el) => (
                        <option key={el.id} value={el.id}>
                          {el.titre}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="voter-email"
                    className="mb-1.5 block text-sm font-semibold text-[#123D2B]"
                  >
                    Adresse email
                  </label>
                  <input
                    id="voter-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                  />
                  <p className="mt-1.5 text-[13px] text-[#6B7A72]">
                    Celle que vous avez communiquée à l&apos;association. Nous vous
                    y enverrons un code.
                  </p>
                </div>

                <Button type="submit" size="lg" loading={busy} className="w-full sm:w-auto">
                  Recevoir mon code
                </Button>
              </motion.form>
            ) : (
              <motion.form
                key="otp"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                onSubmit={handleVerifyOtp}
                className="space-y-5"
              >
                <p className="text-[15px] leading-relaxed text-[#4A5A52]">
                  Un code à 6 chiffres vient d&apos;être envoyé à{" "}
                  <span className="font-semibold text-[#123D2B]">{email}</span>.
                  Pensez à regarder dans les courriers indésirables.
                </p>

                <div>
                  <label
                    htmlFor="otp-code"
                    className="mb-1.5 block text-sm font-semibold text-[#123D2B]"
                  >
                    Code reçu
                  </label>
                  <input
                    id="otp-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    autoFocus
                    value={code}
                    onChange={(e) =>
                      setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    className={`${inputClass} max-w-[220px] text-center text-2xl font-bold tracking-[0.35em] text-[#123D2B] tabular-nums`}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <Button
                    type="submit"
                    size="lg"
                    loading={busy}
                    disabled={code.length !== 6}
                  >
                    Accéder au bulletin
                  </Button>
                  <button
                    type="button"
                    onClick={resetEmail}
                    className="cursor-pointer text-sm font-medium text-[#145B42] underline-offset-4 hover:underline"
                  >
                    Modifier l&apos;adresse ou renvoyer
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        <div className="mt-12 border-t border-[#E3E9E5] pt-5">
          <button
            type="button"
            onClick={() => setShowLink((v) => !v)}
            aria-expanded={showLink}
            className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#4A5A52] hover:text-[#123D2B]"
          >
            Vous avez reçu un lien de vote par email ?
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${showLink ? "rotate-180" : ""}`}
              strokeWidth={1.75}
            />
          </button>

          <AnimatePresence initial={false}>
            {showLink && (
              <motion.form
                key="link"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25, ease: EASE_OUT }}
                onSubmit={handleLinkSubmit}
                className="overflow-hidden"
              >
                <p className="pt-3 text-[13px] text-[#6B7A72]">
                  Ouvrez-le directement, ou collez-le ici.
                </p>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    aria-label="Lien de vote"
                    value={rawInput}
                    onChange={(e) => setRawInput(e.target.value)}
                    className={inputClass}
                  />
                  <Button type="submit" variant="outline" size="lg" className="shrink-0">
                    Ouvrir
                  </Button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </VoterShell>
  );
}
