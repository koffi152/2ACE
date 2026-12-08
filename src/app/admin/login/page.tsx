"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { motion } from "motion/react";
import { LockKeyhole, ArrowLeft, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Modal } from "@/components/ui/Modal";
import { ScalePattern } from "@/components/ui/ScalePattern";
import { EASE_OUT } from "@/components/ui/MotionPrimitives";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Échec de la connexion.");
        setLoading(false);
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setError("Serveur inaccessible.");
      setLoading(false);
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setResetBusy(true);
    setResetMsg(null);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: resetEmail }),
      });
      const data = await res.json();
      setResetMsg(data.message || data.error || "Demande traitée.");
    } catch {
      setResetMsg("Erreur réseau.");
    } finally {
      setResetBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-12">
      {/* Panneau de marque vert nuit */}
      <section className="bg-lagune relative flex flex-col justify-between overflow-hidden border-b-2 border-b-[#D5A84B] px-6 py-8 text-white lg:col-span-5 lg:border-r-2 lg:border-b-0 lg:border-r-[#D5A84B] lg:p-12">
        <ScalePattern tone="dark" />

        <div className="relative flex items-center gap-3.5">
          <Image
            src="/logo-aac-esatic.png"
            alt="Logo officiel 2ACE"
            width={40}
            height={52}
            priority
            className="shrink-0 object-contain"
          />
          <div>
            <p className="text-base font-bold tracking-tight text-white">2ACE</p>
            <p className="text-xs text-white/75">
              Association des Anciens Caïmans de l'ESATIC
            </p>
          </div>
        </div>

        <div className="relative my-8 hidden space-y-4 lg:block">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#D5A84B]">
            Bureau électoral
          </p>
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-white">
            Vigilance sereine, transparence absolue.
          </h2>
          <p className="max-w-sm text-sm leading-relaxed text-white/75">
            Pilotez les membres, les scrutins, les QR Codes et les
            procès-verbaux officiels dans un espace dédié et audité.
          </p>
        </div>

        <div className="relative hidden items-center gap-2 text-xs text-white/70 lg:flex">
          <ShieldCheck
            className="h-4 w-4 text-[#D5A84B]"
            strokeWidth={1.75}
          />
          <span>Accès réservé aux administrateurs autorisés</span>
        </div>
      </section>

      {/* Formulaire blanc sobre */}
      <section className="flex flex-col items-center justify-center px-5 py-12 sm:px-8 lg:col-span-7">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE_OUT }}
          className="w-full max-w-sm space-y-6"
        >
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#145B42]">
              <LockKeyhole className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Administration</span>
            </div>
            <h1 className="text-2xl font-bold text-[#123D2B]">
              Connexion administrateur
            </h1>
            <p className="text-sm text-[#5B6B62]">
              Identifiez-vous pour accéder au tableau de bord 2ACE.
            </p>
          </div>

          {error && (
            <motion.div
              key={error}
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: [0, 4, -2, 0] }}
              transition={{ duration: 0.22 }}
              aria-live="polite"
            >
              <Alert variant="error">{error}</Alert>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-semibold text-[#123D2B]"
              >
                Adresse email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@2ace.org"
                className="h-12 w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] px-3.5 text-sm text-[#26332D] transition-colors focus:border-[#145B42] focus:bg-white"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="text-xs font-semibold text-[#123D2B]"
                >
                  Mot de passe
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email);
                    setResetMsg(null);
                    setResetOpen(true);
                  }}
                  className="cursor-pointer text-xs font-semibold text-[#145B42] hover:underline"
                >
                  Mot de passe oublié ?
                </button>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-12 w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] pl-3.5 pr-11 text-sm text-[#26332D] transition-colors focus:border-[#145B42] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[#5B6B62] hover:text-[#123D2B]"
                  aria-label={
                    showPassword
                      ? "Masquer le mot de passe"
                      : "Afficher le mot de passe"
                  }
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>

            <Button type="submit" loading={loading} className="w-full" size="lg">
              Se connecter
            </Button>
          </form>

          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#145B42] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              Retour au site public
            </Link>
          </div>
        </motion.div>
      </section>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Réinitialiser le mot de passe"
      >
        <form onSubmit={handleReset} className="space-y-4">
          {resetMsg && <Alert variant="info">{resetMsg}</Alert>}
          <div>
            <label
              htmlFor="reset-email"
              className="mb-1.5 block text-xs font-semibold text-[#123D2B]"
            >
              Adresse email administrateur
            </label>
            <input
              id="reset-email"
              type="email"
              required
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="admin@2ace.org"
              className="h-11 w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] px-3.5 text-sm focus:border-[#145B42] focus:bg-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setResetOpen(false)}
            >
              Fermer
            </Button>
            <Button type="submit" loading={resetBusy}>
              Envoyer le lien
            </Button>
          </div>
        </form>
      </Modal>
    </main>
  );
}
