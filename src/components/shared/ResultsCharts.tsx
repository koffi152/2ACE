"use client";

import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Printer } from "lucide-react";
import type { ResultatCandidat } from "@/types/database";

export function ResultsBarChart({
  candidats,
}: {
  candidats: ResultatCandidat[];
}) {
  const data = candidats.map((c) => ({
    nom: `${c.nom} ${c.prenoms}`,
    voix: c.voix,
    pourcentage: c.pourcentage_exprimes,
  }));

  if (data.length === 0) return null;

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 20, right: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
          <YAxis
            type="category"
            dataKey="nom"
            width={150}
            tick={{ fontSize: 12 }}
          />
          <Tooltip />
          <Bar
            dataKey="voix"
            name="Voix obtenues"
            fill="#145B42"
            radius={[0, 4, 4, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PrintPvButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#145B42] underline-offset-4 hover:underline print:hidden"
    >
      <Printer className="h-4 w-4" strokeWidth={1.75} />
      Imprimer le procès-verbal
    </button>
  );
}
