"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type BiasLabel =
  | "Far Left"
  | "Left"
  | "Lean Left"
  | "Center"
  | "Lean Right"
  | "Right"
  | "Far Right";

const biasConfig: Record<BiasLabel, { color: string; bg: string; text: string }> = {
  "Far Left":   { color: "#1D4ED8", bg: "bg-blue-800",    text: "text-white" },
  "Left":       { color: "#3B82F6", bg: "bg-blue-500",    text: "text-white" },
  "Lean Left":  { color: "#60A5FA", bg: "bg-blue-300",    text: "text-blue-900" },
  "Center":     { color: "#6B7280", bg: "bg-gray-500",    text: "text-white" },
  "Lean Right": { color: "#F87171", bg: "bg-red-300",     text: "text-red-900" },
  "Right":      { color: "#EF4444", bg: "bg-red-500",     text: "text-white" },
  "Far Right":  { color: "#B91C1C", bg: "bg-red-800",     text: "text-white" },
};

export function BiasBadge({
  label,
  score,
  className,
}: {
  label: BiasLabel;
  score: number;
  className?: string;
}) {
  const config = biasConfig[label] || biasConfig["Center"];

  return (
    <Badge
      className={cn(config.bg, config.text, "border-0 font-semibold", className)}
    >
      {label} ({score > 0 ? "+" : ""}{score})
    </Badge>
  );
}

export function BiasBar({ score }: { score: number }) {
  // Score from -3 to +3, normalize to 0-100%
  const percentage = ((score + 3) / 6) * 100;

  return (
    <div className="flex items-center gap-2 w-full">
      <span className="text-xs text-blue-500 font-medium">L</span>
      <div className="relative flex-1 h-2 bg-muted rounded-full overflow-hidden">
        {/* Gradient background */}
        <div
          className="absolute inset-0 rounded-full"
          style={{
            background:
              "linear-gradient(to right, #3B82F6, #6B7280 50%, #EF4444)",
          }}
        />
        {/* Position indicator */}
        <div
          className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-white border-2 border-foreground rounded-full shadow-sm"
          style={{ left: `${percentage}%`, transform: "translate(-50%, -50%)" }}
        />
      </div>
      <span className="text-xs text-red-500 font-medium">R</span>
    </div>
  );
}

export function FactualityScore({ score }: { score: number }) {
  const maxScore = 5;
  const dots = Array.from({ length: maxScore }, (_, i) => i < score);

  return (
    <div className="flex items-center gap-1">
      <span className="text-xs text-muted-foreground mr-1">Factuality:</span>
      {dots.map((filled, i) => (
        <div
          key={i}
          className={cn(
            "w-2 h-2 rounded-full",
            filled ? "bg-green-500" : "bg-muted"
          )}
        />
      ))}
      <span className="text-xs text-muted-foreground ml-1">{score}/{maxScore}</span>
    </div>
  );
}
