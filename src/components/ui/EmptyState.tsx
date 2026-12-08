import React from "react";

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8E4] bg-white px-6 py-10 text-center">
      <div className="mb-2.5 text-[#145B42]">{icon}</div>
      <h3 className="text-sm font-semibold text-[#123D2B]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[#5C6B63]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
