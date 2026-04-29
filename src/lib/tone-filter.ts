export type ToneFilter = "" | "positive" | "neutral" | "negative";

export function normalizeToneFilter(input: string): ToneFilter {
  const value = (input || "").trim().toLowerCase();
  if (value === "positive" || value === "neutral" || value === "negative") return value;
  return "";
}

export function matchesTone(toneScore: number, filter: ToneFilter): boolean {
  if (!filter) return true;
  const score = Number.isFinite(toneScore) ? toneScore : 0;
  if (filter === "positive") return score > 1;
  if (filter === "negative") return score < -1;
  return score >= -1 && score <= 1;
}