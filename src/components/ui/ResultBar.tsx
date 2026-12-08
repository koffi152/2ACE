"use client";

import React from "react";
import { motion } from "motion/react";

export function ResultBar({
  rank,
  name,
  poste,
  votes,
  percentage,
  isWinner = false,
}: {
  rank: number;
  name: string;
  poste?: string | null;
  votes: number;
  percentage: number;
  isWinner?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <span
            className={`tabular-stat text-xs font-bold ${
              isWinner ? "text-[#145B42]" : "text-[#5B6B62]"
            }`}
          >
            {String(rank).padStart(2, "0")}
          </span>
          <span className="truncate font-semibold text-[#123D2B]">{name}</span>
          {poste && (
            <span className="text-xs text-[#5B6B62]">· {poste}</span>
          )}
        </div>
        <div className="tabular-stat flex items-baseline gap-2.5 shrink-0">
          <span className="text-sm font-bold text-[#123D2B]">
            {votes} voix
          </span>
          <span className="w-14 text-right text-xs font-semibold text-[#145B42]">
            {percentage} %
          </span>
        </div>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EAF2ED]">
        <motion.div
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          style={{ width: `${Math.min(100, Math.max(2, percentage))}%` }}
          className={`h-full origin-left rounded-full ${
            isWinner ? "bg-[#145B42]" : "bg-[#1D7655]/75"
          }`}
        />
      </div>
    </div>
  );
}
