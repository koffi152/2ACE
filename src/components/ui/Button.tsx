import React from "react";

type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "danger"
  | "ghost"
  | "light"
  | "darkOutline";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-[#145B42] text-white border-[#145B42] hover:bg-[#123D2B] hover:shadow-[inset_0_0_0_1px_rgba(213,168,75,0.65)]",
  secondary:
    "bg-[#EAF2ED] text-[#123D2B] border-transparent hover:bg-[#dceae1]",
  outline:
    "bg-white text-[#123D2B] border-[rgba(18,61,43,0.18)] hover:border-[#145B42] hover:bg-[#F4F6F4]",
  danger:
    "bg-[#B42318] text-white border-[#B42318] hover:bg-[#911d14]",
  ghost:
    "bg-transparent text-[#26332D] border-transparent hover:bg-[#F4F6F4]",
  light:
    "bg-white! text-[#0B2A1E]! border-white! hover:bg-[#EAF2ED]!",
  darkOutline:
    "bg-white/10 text-white border-white/25 hover:border-[#D5A84B] hover:bg-white/15",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-xs gap-1.5",
  md: "h-11 px-4 text-sm gap-2",
  lg: "h-12 px-6 text-sm gap-2",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className = "",
  style,
  children,
  ...props
}: ButtonProps) {
  const inlineStyle =
    variant === "light"
      ? { backgroundColor: "#FFFFFF", color: "#0B2A1E", ...style }
      : style;

  return (
    <button
      disabled={disabled || loading}
      style={inlineStyle}
      className={`inline-flex cursor-pointer items-center justify-center rounded-[12px] border font-semibold transition-all duration-150 hover:-translate-y-[1px] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {loading && (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}
