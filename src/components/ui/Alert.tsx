import React from "react";
import { AlertCircle, CheckCircle2, Info, ShieldAlert } from "lucide-react";

type AlertVariant = "success" | "error" | "warning" | "info";

interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children: React.ReactNode;
  className?: string;
}

const config: Record<
  AlertVariant,
  { bg: string; icon: React.ComponentType<{ className?: string }> }
> = {
  success: {
    bg: "bg-[#EAF2ED] border-[#c8dfd1] text-[#145B42]",
    icon: CheckCircle2,
  },
  error: {
    bg: "bg-red-50 border-red-200 text-red-800",
    icon: AlertCircle,
  },
  warning: {
    bg: "bg-amber-50 border-amber-200 text-amber-900",
    icon: ShieldAlert,
  },
  info: {
    bg: "bg-[#F4F6F4] border-[#E2E8E4] text-[#26332D]",
    icon: Info,
  },
};

export function Alert({
  variant = "info",
  title,
  children,
  className = "",
}: AlertProps) {
  const { bg, icon: Icon } = config[variant];
  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${bg} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        <div className={title ? "mt-0.5 opacity-95" : ""}>{children}</div>
      </div>
    </div>
  );
}
