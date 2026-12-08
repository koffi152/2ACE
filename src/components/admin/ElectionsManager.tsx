"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Plus, Vote, ArrowRight, Calendar, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  Badge,
  statutElectionBadgeVariant,
  statutElectionLabel,
} from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { ScalePattern } from "@/components/ui/ScalePattern";
import { HoverCard } from "@/components/ui/MotionPrimitives";

interface ElectionSummary {
  id: string;
  titre: string;
  description: string | null;
  statut: string;
  type_scrutin: string;
  max_choix: number;
  vote_blanc_autorise: boolean;
  date_ouverture: string | null;
  date_cloture: string | null;
  nb_candidats: number;
  nb_autorises: number;
  nb_droits_emis: number;
  nb_participations: number;
}

const emptyForm = {
  titre: "",
  description: "",
  type_scrutin: "uninominal",
  max_choix: 1,
  vote_blanc_autorise: true,
  date_ouverture: "",
  date_cloture: "",
};

function toDateTimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

export function ElectionsManager() {
  const [elections, setElections] = useState<ElectionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<
    "toutes" | "ouvertes" | "programmees" | "terminees"
  >("toutes");
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/elections");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur");
      setElections(data.elections || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur de chargement");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(el: ElectionSummary) {
    setEditingId(el.id);
    setForm({
      titre: el.titre,
      description: el.description || "",
      type_scrutin: el.type_scrutin,
      max_choix: el.max_choix,
      vote_blanc_autorise: el.vote_blanc_autorise,
      date_ouverture: toDateTimeLocal(el.date_ouverture),
      date_cloture: toDateTimeLocal(el.date_cloture),
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const url = editingId
        ? `/api/admin/elections/${editingId}`
        : "/api/admin/elections";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Enregistrement impossible.");
      } else {
        setModalOpen(false);
        await load();
      }
    } catch {
      setError("Erreur réseau.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(el: ElectionSummary) {
    if (!window.confirm(`Supprimer l'élection "${el.titre}" ?`)) return;
    setError(null);
    const res = await fetch(`/api/admin/elections/${el.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Suppression impossible.");
      return;
    }
    await load();
  }

  const filtered = elections.filter((el) => {
    if (filter === "ouvertes") return el.statut === "ouverte";
    if (filter === "programmees")
      return ["brouillon", "preparation", "programmee"].includes(el.statut);
    if (filter === "terminees")
      return ["cloturee", "publiee", "annulee"].includes(el.statut);
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Bandeau exécutif Vert Nuit */}
      <div className="bg-lagune relative overflow-hidden rounded-[24px] border-t-2 border-t-[#D5A84B] text-white shadow-[0_18px_40px_-22px_rgba(11,42,30,0.4)]">
        <ScalePattern tone="dark" />
        <div className="relative flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#D5A84B]">
              2ACE · Scrutins
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Gestion des élections
            </h1>
          </div>
          <Button variant="light" onClick={openCreate}>
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            Nouvelle élection
          </Button>
        </div>

        {/* Filtres pilules intégrés */}
        <div className="relative flex gap-1.5 overflow-x-auto border-t border-white/12 bg-black/15 px-6 py-3">
          {(
            [
              { id: "toutes", label: `Toutes (${elections.length})` },
              {
                id: "ouvertes",
                label: `Ouvertes (${elections.filter((e) => e.statut === "ouverte").length})`,
              },
              {
                id: "programmees",
                label: `En préparation (${elections.filter((e) => ["brouillon", "preparation", "programmee"].includes(e.statut)).length})`,
              },
              {
                id: "terminees",
                label: `Terminées (${elections.filter((e) => ["cloturee", "publiee", "annulee"].includes(e.statut)).length})`,
              },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                filter === f.id
                  ? "bg-[#D5A84B] text-[#0B2A1E]"
                  : "bg-white/10 text-white/80 hover:bg-white/20"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {loading ? (
        <TableSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Vote className="h-6 w-6" strokeWidth={1.75} />}
          title="Aucune élection dans cette catégorie"
          description="Créez une élection pour configurer les postes, candidats et QR Codes."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Créer une élection
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {filtered.map((el) => {
            const taux =
              el.nb_droits_emis > 0
                ? Math.round((el.nb_participations / el.nb_droits_emis) * 100)
                : 0;
            const canEdit = ["brouillon", "preparation", "programmee"].includes(
              el.statut,
            );
            const canDelete = [
              "brouillon",
              "cloturee",
              "publiee",
              "annulee",
            ].includes(el.statut);
            const isOpen = el.statut === "ouverte";

            return (
              <HoverCard
                key={el.id}
                className={`p-5 ${
                  isOpen ? "border-l-4 border-l-[#D5A84B]" : ""
                }`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={statutElectionBadgeVariant(el.statut)}>
                        {statutElectionLabel(el.statut)}
                      </Badge>
                      <span className="text-xs font-medium text-[#5B6B62] capitalize">
                        {el.type_scrutin}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-[#123D2B]">
                      {el.titre}
                    </h2>
                    <div className="tabular-stat flex flex-wrap gap-x-5 gap-y-1 text-xs font-medium text-[#5B6B62]">
                      <span>{el.nb_candidats} candidats</span>
                      <span>{el.nb_autorises} électeurs</span>
                      <span>{el.nb_droits_emis} QR émis</span>
                      <span className="font-semibold text-[#145B42]">
                        {el.nb_participations} votes ({taux} %)
                      </span>
                      {el.date_cloture && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
                          {new Date(el.date_cloture).toLocaleDateString("fr-FR")}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {canEdit && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openEdit(el)}
                        title="Modifier"
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.75} />
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(el)}
                        title="Supprimer"
                      >
                        <Trash2 className="h-4 w-4 text-[#B42318]" strokeWidth={1.75} />
                      </Button>
                    )}
                    <Link href={`/admin/elections/${el.id}`}>
                      <Button variant={isOpen ? "primary" : "secondary"}>
                        Gérer
                        <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                      </Button>
                    </Link>
                  </div>
                </div>
              </HoverCard>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Modifier l'élection" : "Nouvelle élection"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#123D2B]">
              Titre *
            </label>
            <input
              type="text"
              required
              value={form.titre}
              onChange={(e) => setForm({ ...form, titre: e.target.value })}
              placeholder="Bureau Exécutif 2ACE 2026"
              className="h-11 w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] px-3 text-sm focus:border-[#145B42] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#123D2B]">
              Description
            </label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              className="w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] p-3 text-sm focus:border-[#145B42] focus:bg-white"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#123D2B]">
                Type de scrutin
              </label>
              <select
                value={form.type_scrutin}
                onChange={(e) =>
                  setForm({
                    ...form,
                    type_scrutin: e.target.value,
                    max_choix: e.target.value === "plurinominal" ? 2 : 1,
                  })
                }
                className="h-11 w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] px-3 text-sm focus:border-[#145B42] focus:bg-white"
              >
                <option value="uninominal">Uninominal (1 choix)</option>
                <option value="plurinominal">Plurinominal</option>
                <option value="referendum">Référendum</option>
              </select>
            </div>
            {form.type_scrutin === "plurinominal" && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#123D2B]">
                  Max choix
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={form.max_choix}
                  onChange={(e) =>
                    setForm({ ...form, max_choix: Number(e.target.value) || 1 })
                  }
                  className="h-11 w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] px-3 text-sm focus:border-[#145B42] focus:bg-white"
                />
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#123D2B]">
                Ouverture
              </label>
              <input
                type="datetime-local"
                value={form.date_ouverture}
                onChange={(e) =>
                  setForm({ ...form, date_ouverture: e.target.value })
                }
                className="h-11 w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] px-3 text-sm focus:border-[#145B42] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#123D2B]">
                Clôture
              </label>
              <input
                type="datetime-local"
                value={form.date_cloture}
                onChange={(e) =>
                  setForm({ ...form, date_cloture: e.target.value })
                }
                className="h-11 w-full rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-[#F4F6F4] px-3 text-sm focus:border-[#145B42] focus:bg-white"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-[#26332D]">
            <input
              type="checkbox"
              checked={form.vote_blanc_autorise}
              onChange={(e) =>
                setForm({ ...form, vote_blanc_autorise: e.target.checked })
              }
              className="h-4 w-4 accent-[#145B42]"
            />
            Autoriser le bulletin blanc
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Annuler
            </Button>
            <Button type="submit" loading={saving}>
              {editingId ? "Enregistrer" : "Créer"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
