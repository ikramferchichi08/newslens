"use client";

import { useEffect, useState } from "react";
import { ArticlesFeed } from "@/components/stories/articles-feed";
import { StoriesFeed } from "@/components/stories/stories-feed";

type ThemeOption = {
  value: string;
  label: string;
  count: number;
};

type ToneOption = {
  value: "" | "positive" | "neutral" | "negative";
  label: string;
};

const TONE_OPTIONS: ToneOption[] = [
  { value: "", label: "All tones" },
  { value: "positive", label: "Positive" },
  { value: "neutral", label: "Neutral" },
  { value: "negative", label: "Negative" },
];

export default function Home() {
  const [view, setView] = useState<"stories" | "articles">("stories");
  const [countryFilter, setCountryFilter] = useState("");
  const [toneFilter, setToneFilter] = useState<"" | "positive" | "neutral" | "negative">("");
  const [countryOptions, setCountryOptions] = useState<ThemeOption[]>([]);

  useEffect(() => {
    const loadThemeOptions = async () => {
      try {
        const res = await fetch("/api/themes");
        const data = await res.json();
        if (!res.ok) return;
        setCountryOptions(Array.isArray(data.countries) ? data.countries : Array.isArray(data.categories) ? data.categories : []);
      } catch {
        setCountryOptions([]);
      }
    };
    void loadThemeOptions();
  }, []);

  return (
    <main className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-500 via-gray-500 to-red-500" />
            <h1 className="text-xl font-bold tracking-tight">NewsLens</h1>
          </div>
          <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
            <button
              onClick={() => setView("stories")}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                view === "stories"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Stories
            </button>
            <button
              onClick={() => setView("articles")}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                view === "articles"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Articles
            </button>
          </div>
          <div className="hidden lg:flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Country:</span>
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="h-8 w-56 rounded-md border border-input bg-background px-2 text-sm"
            >
              <option value="">All countries</option>
              {countryOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} ({opt.count})
                </option>
              ))}
            </select>
            <span className="text-sm text-muted-foreground ml-2">Tone:</span>
            <select
              value={toneFilter}
              onChange={(e) => setToneFilter(e.target.value as "" | "positive" | "neutral" | "negative")}
              className="h-8 w-40 rounded-md border border-input bg-background px-2 text-sm"
            >
              {TONE_OPTIONS.map((opt) => (
                <option key={opt.value || "all"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="container mx-auto px-4 py-8">
        {view === "stories" ? (
          <StoriesFeed countryFilter={countryFilter} toneFilter={toneFilter} />
        ) : (
          <ArticlesFeed countryFilter={countryFilter} toneFilter={toneFilter} />
        )}
      </div>
    </main>
  );
}
