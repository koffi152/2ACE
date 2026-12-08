"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  UserPlus,
  Upload,
  Download,
  Search,
  Pencil,
  UserX,
  UserCheck,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { ScalePattern } from "@/components/ui/ScalePattern";
import type { Membre } from "@/types/database";

const emptyForm = {
  reference_membre: "",
  nom: "",
  prenoms: "",
  email: "",
  telephone: "",
};

export function MembresManager() {
  const [membres, setMembres] = useState<Membre[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statut, setStatut] = useState<"tous" | "actifs" | "inactifs">("tous");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Membre | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importReport, setImportReport] = useState<{
    importes: number;
    doublons: Array<{ nom: string; prenoms: string; raison: string }>;
    errors: Array<{ ligne: number; message: string }>;
  } | null>(null);

  const loadMembres = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (statut !== "tous") params.set("statut", statut);
      const res = await fetch(`/api/admin/membres?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setMembres(data.membres || []);
      } else {
        setFeedback({ type: "error", text: data.error || "Erreur de chargement." });
      }
    } catch {
      setFeedback({ type: "error", text: "Erreur réseau." });
    } finally {
      setLoading(false);
    }
  }, [search, statut]);

  useEffect(() => {
    const t = setTimeout(loadMembres, 200);
    return () => clearTimeout(t);
  }, [loadMembres]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(m: Membre) {
    setEditing(m);
    setForm({
      reference_membre: m.reference_membre || "",
      nom: m.nom,
      prenoms: m.prenoms,
      email: m.email || "",
      telephone: m.telephone || "",
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const url = editing
        ? `/api/admin/membres/${editing.id}`
        : "/api/admin/membres";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();

      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Opération impossible." });
      } else {
        setModalOpen(false);
        setFeedback({
          type: "success",
          text: editing ? "Membre mis à jour." : "Membre ajouté.",
        });
        await loadMembres();
      }
    } catch {
      setFeedback({ type: "error", text: "Erreur réseau." });
    } finally {
      setSaving(false);
    }
  }

  async function toggleActif(m: Membre) {
    setFeedback(null);
    const res = await fetch(`/api/admin/membres/${m.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actif: !m.actif }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Erreur." });
      return;
    }
    setFeedback({
      type: "success",
      text: m.actif ? "Membre désactivé." : "Membre réactivé.",
    });
    await loadMembres();
  }

  async function handleDelete(m: Membre) {
    if (!window.confirm(`Supprimer définitivement ${m.nom} ${m.prenoms} ?`)) {
      return;
    }
    setFeedback(null);
    const res = await fetch(`/api/admin/membres/${m.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Suppression impossible." });
      return;
    }
    setFeedback({ type: "success", text: "Membre supprimé." });
    await loadMembres();
  }

  function handleExportCsv() {
    const header = "reference_membre;nom;prenoms;email;telephone;statut";
    const lines = membres.map((m) =>
      [
        m.reference_membre ?? "",
        m.nom,
        m.prenoms,
        m.email ?? "",
        m.telephone ?? "",
        m.actif ? "actif" : "inactif",
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(";"),
    );
    const blob = new Blob(["\uFEFF" + [header, ...lines].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `membres-2ace-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setCsvText(reader.result);
    };
    reader.readAsText(file, "UTF-8");
  }

  async function handleImportCsv(e: React.FormEvent) {
    e.preventDefault();
    setImporting(true);
    setImportReport(null);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/membres/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv: csvText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Import impossible." });
      } else {
        setImportReport(data);
        await loadMembres();
      }
    } catch {
      setFeedback({ type: "error", text: "Erreur réseau." });
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Bandeau exécutif Vert Nuit */}
      <div className="bg-lagune relative overflow-hidden rounded-[24px] border-t-2 border-t-[#D5A84B] text-white shadow-[0_18px_40px_-22px_rgba(11,42,30,0.4)]">
        <ScalePattern tone="dark" />
        <div className="relative flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#D5A84B]">
              2ACE · Collège électoral
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Membres{" "}
              <span className="tabular-stat text-lg font-semibold text-white/70">
                ({membres.length})
              </span>
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {membres.length > 0 && (
              <Button variant="darkOutline" onClick={handleExportCsv}>
                <Download className="h-4 w-4" strokeWidth={1.75} />
                Exporter
              </Button>
            )}
            <Button
              variant="darkOutline"
              onClick={() => {
                setImportReport(null);
                setCsvText("");
                setCsvOpen(true);
              }}
            >
              <Upload className="h-4 w-4" strokeWidth={1.75} />
              Importer CSV
            </Button>
            <Button variant="light" onClick={openCreate}>
              <UserPlus className="h-4 w-4" strokeWidth={1.75} />
              Ajouter
            </Button>
          </div>
        </div>
      </div>

      {feedback && (
        <Alert variant={feedback.type === "success" ? "success" : "error"}>
          {feedback.text}
        </Alert>
      )}

      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B6B62]"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher par nom, référence ou email..."
                className="h-11 w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] pl-10 pr-3 text-sm focus:border-[#145B42] focus:bg-white"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {(["tous", "actifs", "inactifs"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatut(s)}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
                    statut === s
                      ? "bg-[#123D2B] text-white"
                      : "bg-[#F4F6F4] text-[#5B6B62] hover:bg-[#EAF2ED]"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <TableSkeleton rows={5} />
          ) : membres.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" strokeWidth={1.75} />}
              title="Aucun membre"
              description="Ajoutez un membre ou importez un fichier CSV."
              action={
                <Button onClick={openCreate}>
                  <UserPlus className="h-4 w-4" strokeWidth={1.75} />
                  Ajouter un membre
                </Button>
              }
            />
          ) : (
            <>
              {/* Vue tableau desktop */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b border-[rgba(18,61,43,0.10)] text-xs font-semibold uppercase tracking-wider text-[#5B6B62]">
                      <th className="py-3 pr-4">Réf.</th>
                      <th className="py-3 pr-4">Nom & Prénoms</th>
                      <th className="py-3 pr-4">Email</th>
                      <th className="py-3 pr-4">Téléphone</th>
                      <th className="py-3 pr-4">Statut</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(18,61,43,0.08)]">
                    {membres.map((m) => (
                      <tr
                        key={m.id}
                        className="transition-colors hover:bg-[#EAF2ED]/40"
                      >
                        <td className="py-3 pr-4 font-mono text-xs text-[#5B6B62]">
                          {m.reference_membre || "—"}
                        </td>
                        <td className="py-3 pr-4 font-semibold text-[#123D2B]">
                          {m.nom} {m.prenoms}
                        </td>
                        <td className="py-3 pr-4 text-[#5B6B62]">
                          {m.email || "—"}
                        </td>
                        <td className="py-3 pr-4 text-[#5B6B62]">
                          {m.telephone || "—"}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge variant={m.actif ? "success" : "neutral"}>
                            {m.actif ? "Actif" : "Inactif"}
                          </Badge>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openEdit(m)}
                              title="Modifier"
                            >
                              <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => toggleActif(m)}
                              title={m.actif ? "Désactiver" : "Réactiver"}
                            >
                              {m.actif ? (
                                <UserX className="h-3.5 w-3.5 text-[#A15C07]" strokeWidth={1.75} />
                              ) : (
                                <UserCheck className="h-3.5 w-3.5 text-[#145B42]" strokeWidth={1.75} />
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDelete(m)}
                              title="Supprimer"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-[#B42318]" strokeWidth={1.75} />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Vue cartes empilées mobile (< 768 px) */}
              <div className="grid gap-3 md:hidden">
                {membres.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-[16px] border border-[rgba(18,61,43,0.10)] bg-[#F4F6F4]/60 p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#123D2B]">
                          {m.nom} {m.prenoms}
                        </p>
                        <p className="font-mono text-xs text-[#5B6B62]">
                          {m.reference_membre || "Sans référence"}
                        </p>
                      </div>
                      <Badge variant={m.actif ? "success" : "neutral"}>
                        {m.actif ? "Actif" : "Inactif"}
                      </Badge>
                    </div>
                    <div className="text-xs text-[#5B6B62] space-y-0.5">
                      {m.email && <p>{m.email}</p>}
                      {m.telephone && <p>{m.telephone}</p>}
                    </div>
                    <div className="flex justify-end gap-1.5 border-t border-[rgba(18,61,43,0.08)] pt-2">
                      <Button size="sm" variant="outline" onClick={() => openEdit(m)}>
                        Modifier
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => toggleActif(m)}>
                        {m.actif ? "Désactiver" : "Activer"}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(m)}>
                        <Trash2 className="h-3.5 w-3.5 text-[#B42318]" strokeWidth={1.75} />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Modifier le membre" : "Nouveau membre"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#123D2B]">
              Référence (optionnel)
            </label>
            <input
              type="text"
              value={form.reference_membre}
              onChange={(e) =>
                setForm({ ...form, reference_membre: e.target.value })
              }
              placeholder="2ACE-2026-001"
              className="h-11 w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] px-3 text-sm focus:border-[#145B42] focus:bg-white"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#123D2B]">
                Nom *
              </label>
              <input
                type="text"
                required
                value={form.nom}
                onChange={(e) => setForm({ ...form, nom: e.target.value })}
                className="h-11 w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] px-3 text-sm focus:border-[#145B42] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#123D2B]">
                Prénoms *
              </label>
              <input
                type="text"
                required
                value={form.prenoms}
                onChange={(e) => setForm({ ...form, prenoms: e.target.value })}
                className="h-11 w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] px-3 text-sm focus:border-[#145B42] focus:bg-white"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#123D2B]">
                Email
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="h-11 w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] px-3 text-sm focus:border-[#145B42] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#123D2B]">
                Téléphone
              </label>
              <input
                type="tel"
                value={form.telephone}
                onChange={(e) =>
                  setForm({ ...form, telephone: e.target.value })
                }
                className="h-11 w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] px-3 text-sm focus:border-[#145B42] focus:bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Annuler
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Enregistrer" : "Ajouter"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        title="Importer des membres (CSV)"
        description="Colonnes : reference_membre, nom, prenoms, email, telephone"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleImportCsv} className="space-y-4">
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvFile}
            className="block w-full text-xs text-[#5B6B62] file:mr-3 file:rounded-[12px] file:border-0 file:bg-[#EAF2ED] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#145B42]"
          />

          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="reference_membre;nom;prenoms;email;telephone"
            className="w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] p-3 font-mono text-xs focus:border-[#145B42] focus:bg-white"
          />

          {importReport && (
            <Alert variant="success">
              <strong>{importReport.importes}</strong> importé(s) ·{" "}
              <strong>{importReport.doublons.length}</strong> doublon(s) ·{" "}
              <strong>{importReport.errors.length}</strong> erreur(s)
            </Alert>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCsvOpen(false)}
            >
              Fermer
            </Button>
            <Button type="submit" loading={importing} disabled={!csvText.trim()}>
              Importer
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
