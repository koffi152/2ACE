import React from "react";

interface ScalePatternProps {
  tone?: "dark" | "light";
  className?: string;
}

/**
 * Signature visuelle « Le Sceau et la Lagune » :
 * Motif géométrique d'écailles inspiré des guillochis institutionnels,
 * utilisé en filigrane très discret (opacité 5–7 %) sans jamais gêner la lecture.
 */
export function ScalePattern({
  tone = "dark",
  className = "",
}: ScalePatternProps) {
  const stroke =
    tone === "dark" ? "rgba(213, 168, 75, 0.085)" : "rgba(18, 61, 43, 0.055)";
  const patternId = tone === "dark" ? "scales-dark" : "scales-light";

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern
            id={patternId}
            width="56"
            height="32"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 16 Q14 0 28 16 T56 16 M-28 32 Q-14 16 0 32 T28 32 T56 32 T84 32"
              fill="none"
              stroke={stroke}
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
}
