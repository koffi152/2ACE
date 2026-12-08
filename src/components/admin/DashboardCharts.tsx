"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Users,
  Vote,
  Clock,
  CheckCircle2,
  QrCode,
  ChartNoAxesCombined,
  ArrowRight,
  ClipboardList,
  Calendar,
} from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import {
  Badge,
  statutElectionBadgeVariant,
  statutElectionLabel,
} from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { ScalePattern } from "@/components/ui/ScalePattern";
import {
  AnimatedNumber,
  FadeInSection,
} from "@/components/ui/MotionPrimitives";

interface DashboardData {
  kpis: {
    total_membres: number;
    membres_actifs: number;
    total_elections: number;
    elections_preparation: number;
    elections_ouvertes: number;
    elections_cloturees: number;
    droits_emis: number;
    participations: number;
    taux_participation: number;
  };
  charts: {
    participation_par_election: Array<{
      titre: string;
      droits_emis: number;
      participations: number;
      taux: number;
    }>;
    repartition_statuts: Array<{ nom: string; valeur: number }>;
  };
  recent_activities: Array<{
    id: string;
    action: string;
    entite: string;
    acteur_email: string | null;
    created_at: string;
  }>;
  upcoming_elections: Array<{
    id: string;
    titre: string;
    statut: string;
    date_ouverture: string | null;
  }>;
}

const PIE_COLORS = ["#D5A84B", "#145B42", "#1D7655", "#94A3B8"];

export function DashboardClient() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/dashboard")
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Erreur");
        setData(json);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <DashboardSkeleton />;
  if (error || !data) {
    return (
      <Alert variant="error" title="Erreur">
        {error || "Vérifiez la connexion Supabase."}
      </Alert>
    );
  }

  const { kpis, charts, recent_activities, upcoming_elections } = data;

  const metrics = [
    {
      label: "Membres",
      value: kpis.total_membres,
      sub: `${kpis.membres_actifs} actifs`,
      icon: Users,
    },
    {
      label: "Élections",
      value: kpis.total_elections,
      sub: `${kpis.elections_preparation} programmées`,
      icon: Vote,
    },
    {
      label: "En cours",
      value: kpis.elections_ouvertes,
      sub: "Ouvertes",
      icon: Clock,
    },
    {
      label: "Votes",
      value: kpis.participations,
      sub: `${kpis.droits_emis} QR émis`,
      icon: QrCode,
    },
    {
      label: "Participation",
      value: kpis.taux_participation,
      suffix: " %",
      decimals: 1,
      sub: "Taux global",
      icon: ChartNoAxesCombined,
    },
    {
      label: "Terminées",
      value: kpis.elections_cloturees,
      sub: "Clôturées / publiées",
      icon: CheckCircle2,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Bandeau exécutif Vert Nuit */}
      <div className="bg-lagune relative overflow-hidden rounded-[24px] border-t-2 border-t-[#D5A84B] text-white shadow-[0_18px_40px_-22px_rgba(11,42,30,0.4)]">
        <ScalePattern tone="dark" />
        <div className="relative flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#D5A84B]">
              2ACE · Pilotage électoral
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Tableau de bord
            </h1>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/admin/membres"
              className="inline-flex h-10 items-center gap-2 rounded-[12px] border border-white/25 bg-white/8 px-4 text-xs font-semibold text-white transition-colors hover:border-[#D5A84B] hover:bg-white/15"
            >
              <Users className="h-4 w-4 text-[#D5A84B]" strokeWidth={1.75} />
              Membres
            </Link>
            <Link
              href="/admin/elections"
              className="group inline-flex h-10 items-center gap-2 rounded-[12px] bg-white px-4 text-xs font-semibold text-[#0B2A1E]! transition-colors hover:bg-[#EAF2ED]"
            >
              <span>Gérer les élections</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={1.75}
              />
            </Link>
          </div>
        </div>

        {/* Bandeau 6 métriques unifié (zéro boîtes répétitives) */}
        <div className="relative grid grid-cols-2 divide-x divide-y divide-white/10 border-t border-white/12 bg-black/15 sm:grid-cols-3 lg:grid-cols-6 lg:divide-y-0">
          {metrics.map(({ label, value, suffix, decimals, sub, icon: Icon }) => (
            <div key={label} className="px-4 py-3.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-white/65">
                <span>{label}</span>
                <Icon
                  className="h-3.5 w-3.5 text-[#D5A84B]"
                  strokeWidth={1.75}
                />
              </div>
              <p className="tabular-stat mt-1 text-2xl font-extrabold text-white">
                <AnimatedNumber
                  value={value}
                  suffix={suffix}
                  decimals={decimals}
                />
              </p>
              <p className="mt-0.5 text-[11px] text-white/60">{sub}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Graphiques */}
      <div className="grid gap-5 lg:grid-cols-3">
        <FadeInSection delay={0.08} className="lg:col-span-2">
          <Card>
            <CardHeader>
              <h2 className="text-sm font-bold text-[#123D2B]">
                Participation par scrutin
              </h2>
            </CardHeader>
            <CardContent className="h-64">
              {charts.participation_par_election.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-[#5B6B62]">
                  Aucune donnée.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.participation_par_election}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
                    <XAxis dataKey="titre" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar
                      dataKey="droits_emis"
                      name="QR émis"
                      fill="#D5A84B"
                      radius={[4, 4, 0, 0]}
                      animationDuration={800}
                    />
                    <Bar
                      dataKey="participations"
                      name="Votes"
                      fill="#145B42"
                      radius={[4, 4, 0, 0]}
                      animationDuration={950}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </FadeInSection>

        <FadeInSection delay={0.12}>
          <Card>
            <CardHeader>
              <h2 className="text-sm font-bold text-[#123D2B]">Statuts</h2>
            </CardHeader>
            <CardContent className="h-64">
              {charts.repartition_statuts.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-[#5B6B62]">
                  Aucune donnée.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.repartition_statuts}
                      dataKey="valeur"
                      nameKey="nom"
                      cx="50%"
                      cy="50%"
                      outerRadius={76}
                      animationDuration={800}
                      label
                    >
                      {charts.repartition_statuts.map((entry, idx) => (
                        <Cell
                          key={entry.nom}
                          fill={PIE_COLORS[idx % PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </FadeInSection>
      </div>

      {/* Scrutins à venir & Activités récentes */}
      <div className="grid gap-5 lg:grid-cols-2">
        <FadeInSection delay={0.16}>
          <Card>
            <CardHeader className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[#123D2B]">
                <Calendar
                  className="h-4 w-4 text-[#145B42]"
                  strokeWidth={1.75}
                />
                Scrutins actifs & à venir
              </h2>
              <Link
                href="/admin/elections"
                className="text-xs font-semibold text-[#145B42] hover:underline"
              >
                Tout voir
              </Link>
            </CardHeader>
            <CardContent>
              {upcoming_elections.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#5B6B62]">
                  Aucun scrutin en cours ou à venir.
                </p>
              ) : (
                <div className="divide-y divide-[rgba(18,61,43,0.08)]">
                  {upcoming_elections.map((el) => (
                    <Link
                      key={el.id}
                      href={`/admin/elections/${el.id}`}
                      className="flex items-center justify-between gap-3 py-2.5 transition-colors hover:text-[#145B42]"
                    >
                      <span className="truncate text-sm font-semibold text-[#123D2B]">
                        {el.titre}
                      </span>
                      <Badge variant={statutElectionBadgeVariant(el.statut)}>
                        {statutElectionLabel(el.statut)}
                      </Badge>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </FadeInSection>

        <FadeInSection delay={0.2}>
          <Card>
            <CardHeader className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[#123D2B]">
                <ClipboardList
                  className="h-4 w-4 text-[#145B42]"
                  strokeWidth={1.75}
                />
                Activités récentes
              </h2>
              <Link
                href="/admin/audit"
                className="text-xs font-semibold text-[#145B42] hover:underline"
              >
                Journal
              </Link>
            </CardHeader>
            <CardContent>
              {recent_activities.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#5B6B62]">
                  Aucune activité enregistrée.
                </p>
              ) : (
                <div className="divide-y divide-[rgba(18,61,43,0.08)]">
                  {recent_activities.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-start justify-between gap-4 py-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-[#123D2B]">
                          {a.action.replace(/_/g, " ")}
                        </p>
                        <p className="truncate text-[11px] text-[#5B6B62]">
                          {a.acteur_email || "Système"}
                        </p>
                      </div>
                      <span className="tabular-stat shrink-0 text-[11px] text-[#5B6B62]">
                        {new Date(a.created_at).toLocaleDateString("fr-FR")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </FadeInSection>
      </div>
    </div>
  );
}
