"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  UserPlus,
  Trash2,
  Pencil,
  Users,
  QrCode,
  Download,
  Printer,
  RefreshCw,
  CheckCircle2,
  Lock,
  Play,
  BarChart3,
  Copy,
  ShieldCheck,
  Briefcase,
  User,
  X,
  Upload,
  Mail,
  Scale,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import {
  Badge,
  statutElectionLabel,
} from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { Modal } from "@/components/ui/Modal";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { ScalePattern } from "@/components/ui/ScalePattern";
import type {
  Election,
  PosteElectoral,
  Candidat,
  AutorisationVote,
  CredentialEmis,
  ResultatElection,
} from "@/types/database";

interface EmittedQrItem {
  credential_id: string;
  autorisation_id: string;
  code_court: string;
  membre_nom: string;
  membre_reference: string | null;
  membre_email: string | null;
  vote_url: string;
  qr_data_url: string;
}

const emptyCandForm = {
  nom: "",
  prenoms: "",
  poste: "",
  poste_id: "",
  photo_url: "",
  presentation: "",
};

export function ElectionDetailManager({
  electionId,
  adminRole,
}: {
  electionId: string;
  adminRole: string;
}) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [election, setElection] = useState<Election | null>(null);
  const [postes, setPostes] = useState<PosteElectoral[]>([]);
  const [candidats, setCandidats] = useState<Candidat[]>([]);
  const [autorisations, setAutorisations] = useState<AutorisationVote[]>([]);
  const [credentials, setCredentials] = useState<CredentialEmis[]>([]);
  const [totalParticipations, setTotalParticipations] = useState(0);
  const [resultat, setResultat] = useState<ResultatElection | null>(null);
  const [secondTour, setSecondTour] = useState<{
    id: string;
    titre: string;
    statut: string;
  } | null>(null);

  // Modal second tour
  const [secondTourOpen, setSecondTourOpen] = useState(false);
  const [stDates, setStDates] = useState({
    date_ouverture: "",
    date_cloture: "",
  });

  // Formulaire décision exceptionnelle (égalité persistante au 2e tour)
  const [decisionText, setDecisionText] = useState("");

  const [tab, setTab] = useState<"candidats" | "electeurs" | "resultats">(
    "candidats",
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Formulaire poste
  const [posteTitre, setPosteTitre] = useState("");

  // Formulaire candidat (ajout / édition)
  const [candForm, setCandForm] = useState(emptyCandForm);
  const [editingCand, setEditingCand] = useState<Candidat | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // QR Codes émis
  const [emittedQrs, setEmittedQrs] = useState<EmittedQrItem[]>([]);
  const [sendingEmail, setSendingEmail] = useState(false);

  // Modal réouverture
  const [reopenOpen, setReopenOpen] = useState(false);
  const [motifReouverture, setMotifReouverture] = useState("");

  // Modal prolongation de la date de clôture
  const [extendOpen, setExtendOpen] = useState(false);
  const [newCloture, setNewCloture] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/elections/${electionId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur");
      setElection(data.election);
      setPostes(data.postes || []);
      setCandidats(data.candidats || []);
      setAutorisations(data.autorisations || []);
      setCredentials(data.credentials || []);
      setTotalParticipations(data.total_participations || 0);
      setResultat(data.resultat || null);
      setSecondTour(data.second_tour || null);
      if (data.resultat?.decision_exceptionnelle) {
        setDecisionText(data.resultat.decision_exceptionnelle);
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Erreur",
      });
    } finally {
      setLoading(false);
    }
  }, [electionId]);

  useEffect(() => {
    load();
  }, [load]);

  async function changeStatut(statut: string, motif?: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/elections/${electionId}/statut`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statut, motif_reouverture: motif }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Action refusée." });
      } else {
        setFeedback({
          type: "success",
          text: `Statut : ${statutElectionLabel(statut)}.`,
        });
        setReopenOpen(false);
        setMotifReouverture("");
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleAddPoste(e: React.FormEvent) {
    e.preventDefault();
    if (!posteTitre.trim()) return;
    setBusy(true);
    setFeedback(null);
    const res = await fetch(`/api/admin/elections/${electionId}/postes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        titre: posteTitre.trim(),
        ordre_affichage: postes.length + 1,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Ajout impossible." });
    } else {
      setPosteTitre("");
      await load();
    }
    setBusy(false);
  }

  async function handleDeletePoste(posteId: string) {
    setBusy(true);
    await fetch(`/api/admin/elections/${electionId}/postes/${posteId}`, {
      method: "DELETE",
    });
    await load();
    setBusy(false);
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setFeedback(null);

    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload-photo", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Impossible d'envoyer la photo.",
        });
      } else {
        setCandForm((prev) => ({ ...prev, photo_url: data.url }));
      }
    } catch {
      setFeedback({ type: "error", text: "Erreur réseau lors de l'envoi." });
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  }

  async function handleSaveCandidat(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    const selectedPoste = postes.find((p) => p.id === candForm.poste_id);
    const payload = {
      ...candForm,
      poste: selectedPoste ? selectedPoste.titre : candForm.poste,
      ordre_affichage: candidats.length + 1,
    };

    try {
      const url = editingCand
        ? `/api/admin/elections/${electionId}/candidats/${editingCand.id}`
        : `/api/admin/elections/${electionId}/candidats`;
      const method = editingCand ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Opération impossible." });
      } else {
        setCandForm(emptyCandForm);
        setEditingCand(null);
        setFeedback({
          type: "success",
          text: editingCand ? "Candidat mis à jour." : "Candidat ajouté.",
        });
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteCandidat(candidatId: string) {
    setBusy(true);
    await fetch(`/api/admin/elections/${electionId}/candidats/${candidatId}`, {
      method: "DELETE",
    });
    await load();
    setBusy(false);
  }

  async function handleAddAllActiveMembers() {
    setBusy(true);
    setFeedback(null);
    const res = await fetch(`/api/admin/elections/${electionId}/electeurs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "tous_actifs" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Erreur." });
    } else {
      setFeedback({
        type: "success",
        text: `${data.count} membre(s) actif(s) autorisé(s).`,
      });
      await load();
    }
    setBusy(false);
  }

  async function handleEmitCredentials() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/elections/${electionId}/credentials`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Émission impossible." });
      } else {
        setEmittedQrs((prev) => {
        const incoming: EmittedQrItem[] = data.emitted || [];
        const incomingAuthIds = new Set(incoming.map((x) => x.autorisation_id));
        return [
          ...incoming,
          ...prev.filter((x) => !incomingAuthIds.has(x.autorisation_id)),
        ];
      });
        setFeedback({
          type: "success",
          text: `${data.emitted?.length ?? 0} QR Code(s) généré(s). Exportez le PDF avant de quitter la page.`,
        });
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeAndReplace(credId: string) {
    const motif = window.prompt(
      "Motif de révocation :",
      "QR Code perdu ou compromis",
    );
    if (!motif) return;

    setBusy(true);
    setFeedback(null);
    const res = await fetch(
      `/api/admin/elections/${electionId}/credentials/${credId}/revoke`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motif, remplacer: true }),
      },
    );
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Révocation impossible." });
    } else {
      if (data.replacement) {
        setEmittedQrs((prev) => [
        data.replacement,
        ...prev.filter((x) => x.credential_id !== credId),
      ]);
      }
      setFeedback({
        type: "success",
        text: "Droit révoqué et remplacé.",
      });
      await load();
    }
    setBusy(false);
  }

  async function handleExtendCloture(e: React.FormEvent) {
    e.preventDefault();
    if (!newCloture) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/elections/${electionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date_cloture: newCloture }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Prolongation impossible.",
        });
      } else {
        setExtendOpen(false);
        setFeedback({
          type: "success",
          text: "Date de clôture prolongée avec succès.",
        });
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateSecondTour(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/elections/${electionId}/second-tour`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(stDates),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Impossible de créer le second tour.",
        });
      } else {
        setSecondTourOpen(false);
        setFeedback({
          type: "success",
          text: "Second tour créé avec les candidats à égalité et de nouvelles autorisations de vote.",
        });
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveDecision(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/elections/${electionId}/decision-exceptionnelle`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision: decisionText }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Enregistrement impossible.",
        });
      } else {
        setFeedback({
          type: "success",
          text: "Décision exceptionnelle statutaire enregistrée.",
        });
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRunDepouillement() {
    setBusy(true);
    setFeedback(null);
    const res = await fetch(
      `/api/admin/elections/${electionId}/depouillement`,
      { method: "POST" },
    );
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Dépouillement impossible." });
    } else {
      setFeedback({ type: "success", text: "Dépouillement officiel scellé." });
      setTab("resultats");
      await load();
    }
    setBusy(false);
  }

  async function handleSendEmails(items: EmittedQrItem[]) {
    const withEmail = items.filter((i) => i.membre_email);
    if (withEmail.length === 0) {
      setFeedback({
        type: "error",
        text: "Aucun destinataire sélectionné ne possède d'adresse email.",
      });
      return;
    }

    setSendingEmail(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/elections/${electionId}/credentials/send-email`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: withEmail }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Impossible d'envoyer les emails.",
        });
      } else {
        const errCount = Array.isArray(data.erreurs) ? data.erreurs.length : 0;
        setFeedback({
          type: errCount > 0 && data.envoyes === 0 ? "error" : "success",
          text:
            errCount > 0
              ? `${data.envoyes} email(s) envoyé(s), ${errCount} échec(s) (${data.erreurs[0]?.raison || ""}).`
              : `${data.envoyes} email(s) de convocation envoyé(s) avec lien et QR Code.`,
        });
      }
    } catch {
      setFeedback({ type: "error", text: "Erreur réseau lors de l'envoi." });
    } finally {
      setSendingEmail(false);
    }
  }

  function downloadQrPng(item: EmittedQrItem) {
    const a = document.createElement("a");
    a.href = item.qr_data_url;
    a.download = `2ACE-QR-${item.code_court}-${item.membre_nom.replace(/\s+/g, "_")}.png`;
    a.click();
  }

  if (loading) return <DashboardSkeleton />;
  if (!election) return <Alert variant="error">Élection introuvable.</Alert>;

  const canEditSetup = ["brouillon", "preparation", "programmee"].includes(
    election.statut,
  );
  const canEmitQr = ["preparation", "programmee", "ouverte"].includes(
    election.statut,
  );
  const tauxParticipation =
    autorisations.length > 0
      ? Math.round((totalParticipations / autorisations.length) * 100)
      : 0;

  const lifecycleSteps = [
    { id: "brouillon", label: "Brouillon" },
    { id: "preparation", label: "Programmée" },
    { id: "ouverte", label: "Ouverte" },
    { id: "cloturee", label: "Clôturée" },
    { id: "publiee", label: "Publiée" },
  ];
  const currentStepIdx = lifecycleSteps.findIndex((s) =>
    s.id === "preparation"
      ? election.statut === "preparation" || election.statut === "programmee"
      : s.id === election.statut,
  );

  return (
    <div className="space-y-6">
      <div className="print:hidden space-y-5">
        {/* Bandeau exécutif unifié Vert Nuit + Filet Or */}
        <div className="bg-lagune relative overflow-hidden rounded-[24px] border-t-2 border-t-[#D5A84B] text-white shadow-[0_18px_40px_-22px_rgba(11,42,30,0.45)]">
          <ScalePattern tone="dark" />

          <div className="relative p-6 space-y-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2">
                <Link
                  href="/admin/elections"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/70 transition-colors hover:text-[#D5A84B]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Élections
                </Link>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-0.5 text-xs font-semibold text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#D5A84B]" />
                    {statutElectionLabel(election.statut)}
                  </span>
                  <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#F6EBCF]">
                    {(election.tour ?? 1) === 2 ? "Second tour" : "Premier tour"}
                  </span>
                  <span className="text-xs font-medium text-white/70 capitalize">
                    {election.type_scrutin} · Max {election.max_choix}
                  </span>
                  {election.cle_publique_n && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#D5A84B]/45 bg-[#D5A84B]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#F6EBCF]">
                      <ShieldCheck className="h-3 w-3" strokeWidth={1.75} />
                      RSA-2048
                    </span>
                  )}
                </div>

                <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  {election.titre}
                </h1>
              </div>

              <div className="flex flex-wrap gap-2">
                {election.statut === "brouillon" && (
                  <Button
                    variant="light"
                    loading={busy}
                    onClick={() => changeStatut("preparation")}
                  >
                    Programmer (clés RSA)
                  </Button>
                )}
                {(election.statut === "preparation" ||
                  election.statut === "programmee") && (
                    <Button
                      variant="light"
                      loading={busy}
                      onClick={() => changeStatut("ouverte")}
                    >
                      <Play className="h-4 w-4" strokeWidth={1.75} />
                      Ouvrir le scrutin
                    </Button>
                  )}
                {election.statut === "ouverte" && (
                  <>
                    <Button
                      variant="darkOutline"
                      onClick={() => {
                        setNewCloture("");
                        setExtendOpen(true);
                      }}
                    >
                      Prolonger la fin
                    </Button>
                    <Button
                      variant="danger"
                      loading={busy}
                      onClick={() => changeStatut("cloturee")}
                    >
                      <Lock className="h-4 w-4" strokeWidth={1.75} />
                      Clôturer
                    </Button>
                  </>
                )}
                {election.statut === "cloturee" && (
                  <>
                    <Button
                      variant="light"
                      loading={busy}
                      onClick={handleRunDepouillement}
                    >
                      <BarChart3 className="h-4 w-4" strokeWidth={1.75} />
                      Dépouiller
                    </Button>
                    {resultat && (
                      <Button
                        variant="secondary"
                        loading={busy}
                        onClick={() => changeStatut("publiee")}
                      >
                        <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
                        Publier
                      </Button>
                    )}
                    {adminRole === "super_admin" && (
                      <Button
                        variant="darkOutline"
                        onClick={() => setReopenOpen(true)}
                      >
                        Rouvrir
                      </Button>
                    )}
                  </>
                )}
                {election.statut === "publiee" && (
                  <Link href={`/resultats/${election.id}`}>
                    <Button variant="light">Procès-verbal</Button>
                  </Link>
                )}
              </div>
            </div>

            {/* Chronologie du cycle de vie */}
            <ol className="grid grid-cols-5 gap-2 border-t border-white/12 pt-4">
              {lifecycleSteps.map((st, idx) => {
                const done = currentStepIdx > idx;
                const active = currentStepIdx === idx;
                return (
                  <li key={st.id} className="space-y-1.5">
                    <div
                      className={`h-1 rounded-full ${active
                        ? "bg-[#D5A84B]"
                        : done
                          ? "bg-[#1D7655]"
                          : "bg-white/15"
                        }`}
                    />
                    <span
                      className={`block truncate text-[11px] font-semibold ${active
                        ? "text-[#F6EBCF]"
                        : done
                          ? "text-white/80"
                          : "text-white/45"
                        }`}
                    >
                      {st.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Barre de métriques unifiée */}
          <div className="relative grid grid-cols-2 divide-x divide-y divide-white/10 border-t border-white/12 bg-black/15 sm:grid-cols-4 sm:divide-y-0">
            <div className="px-5 py-3.5">
              <p className="text-[11px] font-medium text-white/65">Candidats</p>
              <p className="tabular-stat mt-0.5 text-xl font-bold text-white">
                {candidats.length}
              </p>
            </div>
            <div className="px-5 py-3.5">
              <p className="text-[11px] font-medium text-white/65">Électeurs</p>
              <p className="tabular-stat mt-0.5 text-xl font-bold text-white">
                {autorisations.length}
              </p>
            </div>
            <div className="px-5 py-3.5">
              <p className="text-[11px] font-medium text-white/65">QR émis</p>
              <p className="tabular-stat mt-0.5 text-xl font-bold text-white">
                {credentials.filter((c) => c.statut !== "revoque").length}
              </p>
            </div>
            <div className="px-5 py-3.5">
              <p className="text-[11px] font-medium text-white/65">
                Participation
              </p>
              <p className="tabular-stat mt-0.5 text-xl font-bold text-[#D5A84B]">
                {totalParticipations}{" "}
                <span className="text-sm font-semibold text-white/80">
                  ({tauxParticipation} %)
                </span>
              </p>
            </div>
          </div>
        </div>

        {feedback && (
          <Alert variant={feedback.type === "success" ? "success" : "error"}>
            {feedback.text}
          </Alert>
        )}

        {/* Onglets pilules sobres */}
        <div className="inline-flex flex-wrap gap-1 rounded-[14px] border border-[rgba(18,61,43,0.10)] bg-white p-1">
          {(
            [
              { id: "candidats", label: `Postes & Candidats (${candidats.length})` },
              { id: "electeurs", label: `QR Codes (${autorisations.length})` },
              { id: "resultats", label: "Résultats" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`cursor-pointer rounded-[10px] px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${tab === item.id
                ? "bg-[#123D2B] text-white"
                : "text-[#5B6B62] hover:bg-[#F4F6F4] hover:text-[#123D2B]"
                }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* ONGLET POSTES & CANDIDATS */}
      {tab === "candidats" && (
        <div
          className={`grid gap-6 print:hidden ${canEditSetup ? "lg:grid-cols-3" : "lg:grid-cols-1"
            }`}
        >
          <div className={`space-y-6 ${canEditSetup ? "lg:col-span-2" : ""}`}>
            {/* Postes électoraux */}
            <Card>
              <CardHeader className="flex items-center justify-between">
                <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[#123D2B]">
                  <Briefcase className="h-4 w-4 text-[#145B42]" />
                  Postes à pourvoir
                </h2>
              </CardHeader>
              <CardContent className="space-y-3">
                {canEditSetup && (
                  <form onSubmit={handleAddPoste} className="flex gap-2">
                    <input
                      type="text"
                      value={posteTitre}
                      onChange={(e) => setPosteTitre(e.target.value)}
                      placeholder="ex. Président, Secrétaire Général..."
                      className="flex-1 rounded-xl border border-[#E2E8E4] px-3 py-2 text-sm outline-none focus:border-[#145B42]"
                    />
                    <Button type="submit" size="sm" loading={busy}>
                      Ajouter
                    </Button>
                  </form>
                )}
                {postes.length === 0 ? (
                  <p className="text-xs text-[#5C6B63]">
                    Aucun poste défini (optionnel).
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {postes.map((p) => (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-2 rounded-full border border-[#c8dfd1] bg-[#EAF2ED] px-3 py-1 text-xs font-semibold text-[#145B42]"
                      >
                        {p.titre}
                        {canEditSetup && (
                          <button
                            type="button"
                            onClick={() => handleDeletePoste(p.id)}
                            className="cursor-pointer text-[#145B42]/70 hover:text-red-600"
                            aria-label="Supprimer le poste"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Cartes candidats */}
            <Card>
              <CardHeader>
                <h2 className="text-sm font-semibold text-[#123D2B]">
                  Candidats ({candidats.length})
                </h2>
              </CardHeader>
              <CardContent>
                {candidats.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[#5C6B63]">
                    Aucun candidat ajouté.
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {candidats.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-start justify-between gap-3 rounded-2xl border border-[#E2E8E4] p-4"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          {c.photo_url ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={c.photo_url}
                              alt={`${c.nom} ${c.prenoms}`}
                              className="h-12 w-12 shrink-0 rounded-xl border border-[#E2E8E4] object-cover"
                            />
                          ) : (
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EAF2ED] text-[#145B42]">
                              <User className="h-5 w-5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-bold text-[#123D2B]">
                              {c.nom} {c.prenoms}
                            </p>
                            {c.poste && (
                              <p className="text-xs font-semibold text-[#145B42]">
                                {c.poste}
                              </p>
                            )}
                            {c.presentation && (
                              <p className="mt-1 line-clamp-2 text-xs text-[#5C6B63]">
                                {c.presentation}
                              </p>
                            )}
                          </div>
                        </div>
                        {canEditSetup && (
                          <div className="flex shrink-0 gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setEditingCand(c);
                                setCandForm({
                                  nom: c.nom,
                                  prenoms: c.prenoms,
                                  poste: c.poste || "",
                                  poste_id: c.poste_id || "",
                                  photo_url: c.photo_url || "",
                                  presentation: c.presentation || "",
                                });
                              }}
                              title="Modifier"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteCandidat(c.id)}
                              title="Retirer"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-red-600" />
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {canEditSetup && (
            <Card>
              <CardHeader>
                <h2 className="text-sm font-semibold text-[#123D2B]">
                  {editingCand ? "Modifier le candidat" : "Nouveau candidat"}
                </h2>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveCandidat} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Nom *
                    </label>
                    <input
                      type="text"
                      required
                      value={candForm.nom}
                      onChange={(e) =>
                        setCandForm({ ...candForm, nom: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#E2E8E4] px-3 py-2 text-sm outline-none focus:border-[#145B42]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Prénoms *
                    </label>
                    <input
                      type="text"
                      required
                      value={candForm.prenoms}
                      onChange={(e) =>
                        setCandForm({ ...candForm, prenoms: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#E2E8E4] px-3 py-2 text-sm outline-none focus:border-[#145B42]"
                    />
                  </div>
                  {postes.length > 0 ? (
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        Poste
                      </label>
                      <select
                        value={candForm.poste_id}
                        onChange={(e) =>
                          setCandForm({ ...candForm, poste_id: e.target.value })
                        }
                        className="w-full rounded-xl border border-[#E2E8E4] bg-white px-3 py-2 text-sm outline-none focus:border-[#145B42]"
                      >
                        <option value="">Sélectionner un poste</option>
                        {postes.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.titre}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        Poste / Liste
                      </label>
                      <input
                        type="text"
                        value={candForm.poste}
                        onChange={(e) =>
                          setCandForm({ ...candForm, poste: e.target.value })
                        }
                        placeholder="ex. Président"
                        className="w-full rounded-xl border border-[#E2E8E4] px-3 py-2 text-sm outline-none focus:border-[#145B42]"
                      />
                    </div>
                  )}
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold">
                      Photo du candidat (optionnel)
                    </label>
                    <div className="flex items-center gap-3">
                      {candForm.photo_url ? (
                        <div className="relative h-14 w-14 shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={candForm.photo_url}
                            alt="Aperçu candidat"
                            className="h-14 w-14 rounded-xl border border-[#E2E8E4] object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setCandForm({ ...candForm, photo_url: "" })
                            }
                            className="absolute -right-1.5 -top-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-red-600 text-white"
                            aria-label="Retirer la photo"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-dashed border-[#E2E8E4] bg-[#F4F6F4] text-[#5C6B63]">
                          <User className="h-5 w-5" strokeWidth={1.75} />
                        </div>
                      )}
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E2E8E4] bg-white px-3 py-2 text-xs font-semibold text-[#123D2B] transition-colors hover:border-[#145B42] hover:bg-[#EAF2ED]/60">
                        <Upload className="h-3.5 w-3.5 text-[#145B42]" strokeWidth={1.75} />
                        <span>
                          {uploadingPhoto
                            ? "Envoi en cours..."
                            : candForm.photo_url
                              ? "Changer la photo"
                              : "Choisir depuis l'appareil"}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={uploadingPhoto}
                          onChange={handlePhotoUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <p className="mt-1 text-[11px] text-[#5C6B63]">
                      JPG, PNG ou WebP · max 2 Mo
                    </p>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Présentation courte
                    </label>
                    <textarea
                      rows={3}
                      value={candForm.presentation}
                      onChange={(e) =>
                        setCandForm({
                          ...candForm,
                          presentation: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-[#E2E8E4] px-3 py-2 text-sm outline-none focus:border-[#145B42]"
                    />
                  </div>
                  <div className="flex gap-2">
                    {editingCand && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setEditingCand(null);
                          setCandForm(emptyCandForm);
                        }}
                      >
                        Annuler
                      </Button>
                    )}
                    <Button type="submit" loading={busy} className="flex-1">
                      <UserPlus className="h-4 w-4" />
                      {editingCand ? "Enregistrer" : "Ajouter"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* ONGLET QR CODES */}
      {tab === "electeurs" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="flex flex-wrap gap-2">
              {canEditSetup && (
                <Button
                  variant="outline"
                  loading={busy}
                  onClick={handleAddAllActiveMembers}
                >
                  <Users className="h-4 w-4" />
                  Autoriser membres actifs
                </Button>
              )}
              {canEmitQr && (
                <Button loading={busy} onClick={handleEmitCredentials}>
                  <QrCode className="h-4 w-4" />
                  Générer QR Codes
                </Button>
              )}
            </div>

            {emittedQrs.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  loading={sendingEmail}
                  onClick={() => handleSendEmails(emittedQrs)}
                >
                  <Mail className="h-4 w-4" />
                  Envoyer par email ({emittedQrs.filter((q) => q.membre_email).length})
                </Button>
                <Button variant="secondary" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" />
                  Exporter PDF ({emittedQrs.length})
                </Button>
              </div>
            )}
          </div>

          {emittedQrs.length > 0 && (
            <Card>
              <CardHeader className="print:hidden">
                <h2 className="text-sm font-semibold text-[#145B42]">
                  QR Codes générés ({emittedQrs.length})
                </h2>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2 print:gap-4">
                  {emittedQrs.map((item) => (
                    <div
                      key={item.credential_id}
                      className="break-inside-avoid rounded-2xl border border-[#E2E8E4] bg-white p-4 text-center"
                    >
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#145B42]">
                        2ACE — Droit de vote unique
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-[#123D2B]">
                        {election.titre}
                      </p>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.qr_data_url}
                        alt={`QR Code ${item.code_court}`}
                        className="mx-auto my-3 h-44 w-44 rounded-xl border border-[#E2E8E4]"
                      />
                      <p className="text-sm font-bold text-[#123D2B]">
                        {item.membre_nom}
                      </p>
                      <p className="text-xs text-[#5C6B63]">
                        Réf. <span className="font-mono">{item.code_court}</span>
                      </p>
                      <div className="mt-3 flex flex-wrap justify-center gap-1.5 print:hidden">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => downloadQrPng(item)}
                        >
                          <Download className="h-3.5 w-3.5" />
                          PNG
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            navigator.clipboard?.writeText(item.vote_url);
                            setFeedback({
                              type: "success",
                              text: `Lien copié (${item.membre_nom}).`,
                            });
                          }}
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Lien
                        </Button>
                        {item.membre_email && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={sendingEmail}
                            onClick={() => handleSendEmails([item])}
                            title={`Envoyer à ${item.membre_email}`}
                          >
                            <Mail className="h-3.5 w-3.5" />
                            Email
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="print:hidden">
            <CardContent className="p-0">
              {autorisations.length === 0 ? (
                <p className="p-6 text-center text-sm text-[#5C6B63]">
                  Aucun électeur autorisé.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E2E8E4] bg-[#F4F6F4] text-xs font-semibold uppercase tracking-wider text-[#5C6B63]">
                        <th className="px-4 py-3">Membre</th>
                        <th className="px-4 py-3">Statut</th>
                        <th className="px-4 py-3">Réf. droit</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8E4]">
                      {autorisations.map((aut) => {
                        const activeCred = credentials.find(
                          (c) =>
                            c.autorisation_id === aut.id &&
                            c.statut === "actif",
                        );
                        return (
                          <tr key={aut.id}>
                            <td className="px-4 py-3 font-semibold text-[#123D2B]">
                              {aut.membre
                                ? `${aut.membre.nom} ${aut.membre.prenoms}`
                                : aut.membre_id}
                            </td>
                            <td className="px-4 py-3">
                              <Badge
                                variant={
                                  aut.statut_participation === "utilise"
                                    ? "success"
                                    : aut.statut_participation === "emis"
                                      ? "gold"
                                      : aut.statut_participation === "revoque"
                                        ? "danger"
                                        : "neutral"
                                }
                              >
                                {aut.statut_participation}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-[#5C6B63]">
                              {activeCred ? activeCred.code_court : "—"}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {activeCred && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  loading={busy}
                                  onClick={() =>
                                    handleRevokeAndReplace(activeCred.id)
                                  }
                                >
                                  <RefreshCw className="h-3.5 w-3.5" />
                                  Remplacer
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ONGLET RESULTATS */}
      {tab === "resultats" && (
        <div className="space-y-4 print:hidden">
          {!resultat ? (
            <Card>
              <CardContent className="p-8 text-center space-y-3">
                <p className="text-sm text-[#5C6B63]">
                  {election.statut === "cloturee"
                    ? "Scrutin clôturé. Prêt pour le dépouillement officiel."
                    : "Disponible après clôture du scrutin."}
                </p>
                {election.statut === "cloturee" && (
                  <Button loading={busy} onClick={handleRunDepouillement}>
                    <BarChart3 className="h-4 w-4" />
                    Lancer le dépouillement
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#123D2B]">
                  Dépouillement officiel
                </h2>
                {election.statut === "cloturee" && (
                  <Button loading={busy} onClick={() => changeStatut("publiee")}>
                    Publier
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Panneau dédié Gestion d'égalité — Tour 1 */}
                {resultat.statut_resultat === "egalite_detectee" && (
                  <div className="rounded-[16px] border border-[#D5A84B] bg-[#F6EBCF]/55 p-5 space-y-3">
                    <div className="flex items-start gap-3">
                      <Scale
                        className="mt-0.5 h-5 w-5 shrink-0 text-[#0B2A1E]"
                        strokeWidth={1.75}
                      />
                      <div className="space-y-1">
                        <h3 className="text-sm font-bold text-[#0B2A1E]">
                          Égalité détectée – Aucun vainqueur désigné
                        </h3>
                        <p className="text-xs leading-relaxed text-[#26332D]">
                          Plusieurs candidats sont à égalité en première place.
                          Préparez un second tour distinct avec uniquement les
                          candidats concernés et de nouvelles autorisations de
                          vote.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {secondTour ? (
                        <Link href={`/admin/elections/${secondTour.id}`}>
                          <Button>
                            Accéder au second tour (
                            {statutElectionLabel(secondTour.statut)})
                            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                          </Button>
                        </Link>
                      ) : (
                        <Button onClick={() => setSecondTourOpen(true)}>
                          Préparer le second tour
                          <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                        </Button>
                      )}
                    </div>
                  </div>
                )}

                {/* Panneau dédié Égalité persistante — Tour 2 */}
                {(resultat.statut_resultat === "egalite_persistante" ||
                  resultat.statut_resultat === "departage_exceptionnel") && (
                  <div className="rounded-[16px] border border-[#A15C07]/40 bg-amber-50 p-5 space-y-3">
                    <h3 className="text-sm font-bold text-[#123D2B]">
                      {resultat.statut_resultat === "departage_exceptionnel"
                        ? "Décision exceptionnelle statutaire enregistrée"
                        : "Égalité persistante au second tour – Aucun vainqueur automatique"}
                    </h3>
                    <p className="text-xs text-[#26332D]">
                      Enregistrez la procédure exceptionnelle de départage prévue
                      par les statuts de la 2ACE.
                    </p>
                    <form onSubmit={handleSaveDecision} className="space-y-3">
                      <textarea
                        rows={3}
                        required
                        value={decisionText}
                        onChange={(e) => setDecisionText(e.target.value)}
                        placeholder="Décrivez la décision statutaire officielle retenue par le bureau (min. 15 caractères)..."
                        className="w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-white p-3 text-sm focus:border-[#145B42]"
                      />
                      <Button
                        type="submit"
                        loading={busy}
                        disabled={decisionText.trim().length < 15}
                      >
                        Enregistrer la décision statutaire
                      </Button>
                    </form>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl bg-[#F4F6F4] p-3">
                    <p className="text-xs text-[#5C6B63]">Participation</p>
                    <p className="text-lg font-bold text-[#145B42]">
                      {resultat.taux_participation} %
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F4F6F4] p-3">
                    <p className="text-xs text-[#5C6B63]">Bulletins</p>
                    <p className="text-lg font-bold text-[#123D2B]">
                      {resultat.total_bulletins}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F4F6F4] p-3">
                    <p className="text-xs text-[#5C6B63]">Exprimés</p>
                    <p className="text-lg font-bold text-[#123D2B]">
                      {resultat.suffrages_exprimes}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F4F6F4] p-3">
                    <p className="text-xs text-[#5C6B63]">Blancs</p>
                    <p className="text-lg font-bold text-[#123D2B]">
                      {resultat.bulletins_blancs}
                    </p>
                  </div>
                </div>

                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E8E4] text-xs font-semibold uppercase text-[#5C6B63]">
                      <th className="py-2">Candidat</th>
                      <th className="py-2 text-right">Voix</th>
                      <th className="py-2 text-right">%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8E4]">
                    {resultat.details_candidats.map((c) => (
                      <tr key={c.candidat_id}>
                        <td className="py-2.5 font-semibold text-[#123D2B]">
                          {c.nom} {c.prenoms}
                        </td>
                        <td className="py-2.5 text-right font-bold text-[#145B42]">
                          {c.voix}
                        </td>
                        <td className="py-2.5 text-right text-[#5C6B63]">
                          {c.pourcentage_exprimes} %
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <Modal
        open={secondTourOpen}
        onClose={() => setSecondTourOpen(false)}
        title="Préparer le second tour"
        description="Seuls les candidats à égalité en première place seront qualifiés. De nouvelles autorisations de vote seront créées sans réutiliser les jetons du premier tour."
      >
        <form onSubmit={handleCreateSecondTour} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#123D2B]">
                Date d'ouverture (optionnel)
              </label>
              <input
                type="datetime-local"
                value={stDates.date_ouverture}
                onChange={(e) =>
                  setStDates({ ...stDates, date_ouverture: e.target.value })
                }
                className="h-11 w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] px-3 text-sm focus:border-[#145B42] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#123D2B]">
                Date de clôture (optionnel)
              </label>
              <input
                type="datetime-local"
                value={stDates.date_cloture}
                onChange={(e) =>
                  setStDates({ ...stDates, date_cloture: e.target.value })
                }
                className="h-11 w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] px-3 text-sm focus:border-[#145B42] focus:bg-white"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSecondTourOpen(false)}
            >
              Annuler
            </Button>
            <Button type="submit" loading={busy}>
              Confirmer la création du second tour
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={extendOpen}
        onClose={() => setExtendOpen(false)}
        title="Prolonger la date de clôture"
        description="Les droits de vote encore actifs seront automatiquement prolongés jusqu'à cette nouvelle date."
      >
        <form onSubmit={handleExtendCloture} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#123D2B]">
              Nouvelle date et heure de fin *
            </label>
            <input
              type="datetime-local"
              required
              value={newCloture}
              onChange={(e) => setNewCloture(e.target.value)}
              className="h-11 w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] px-3 text-sm focus:border-[#145B42] focus:bg-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setExtendOpen(false)}
            >
              Annuler
            </Button>
            <Button type="submit" loading={busy} disabled={!newCloture}>
              Prolonger
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={reopenOpen}
        onClose={() => setReopenOpen(false)}
        title="Rouvrir un scrutin clôturé"
      >
        <div className="space-y-4">
          <textarea
            rows={3}
            value={motifReouverture}
            onChange={(e) => setMotifReouverture(e.target.value)}
            placeholder="Motif officiel (min. 10 caractères)..."
            className="w-full rounded-xl border border-[#E2E8E4] p-3 text-sm outline-none focus:border-[#145B42]"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReopenOpen(false)}>
              Annuler
            </Button>
            <Button
              variant="danger"
              loading={busy}
              disabled={motifReouverture.trim().length < 10}
              onClick={() => changeStatut("ouverte", motifReouverture)}
            >
              Confirmer
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
