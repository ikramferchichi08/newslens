"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BiasBadge, BiasBar, FactualityScore } from "./bias-indicators";
import { ExternalLink, Globe, Calendar } from "lucide-react";

type Article = {
  id: number;
  url: string;
  published_at: string;
  tone_score: number;
  country_code: string;
  country_name: string;
  themes: string[];
  source: {
    name: string;
    bias_score: number;
    bias_label: string;
    bias_color: string;
    factuality_score: number;
    category: string;
  };
};

function extractTitle(url: string): string {
  try {
    const parts = new URL(url).pathname
      .split("/")
      .filter(Boolean)
      .pop();
    if (!parts) return url;
    return parts
      .replace(/[-_]/g, " ")
      .replace(/\.\w+$/, "")
      .split(" ")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ")
      .slice(0, 80);
  } catch {
    return url;
  }
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTheme(theme: string): string {
  return theme
    .replace(/^(TAX_|WB_\d+_|CRISISLEX_\w+_|EPU_\w+_|UNGP_|ECON_|GEN_|SOC_)/, "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function ArticleCard({ article }: { article: Article }) {
  const title = extractTitle(article.url);

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-base line-clamp-2">
              <a
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline flex items-center gap-1"
              >
                {title}
                <ExternalLink className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
              </a>
            </CardTitle>
          </div>
          <BiasBadge
            label={article.source.bias_label as Parameters<typeof BiasBadge>[0]["label"]}
            score={article.source.bias_score}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Source & Meta */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">
            {article.source.name}
          </span>
          {article.source.category && (
            <Badge variant="outline" className="text-xs">
              {article.source.category}
            </Badge>
          )}
          <span className="flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {formatDate(article.published_at)}
          </span>
          {article.country_name && (
            <span className="flex items-center gap-1">
              <Globe className="w-3.5 h-3.5" />
              {article.country_name}
            </span>
          )}
        </div>

        {/* Bias Bar */}
        <BiasBar score={article.source.bias_score} />

        {/* Factuality */}
        <FactualityScore score={article.source.factuality_score} />

        {/* Tone */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Tone:</span>
          <span
            className={
              article.tone_score > 0
                ? "text-green-600"
                : article.tone_score < 0
                ? "text-red-500"
                : "text-gray-500"
            }
          >
            {article.tone_score > 0 ? "+" : ""}
            {article.tone_score.toFixed(1)}
          </span>
        </div>

        {/* Themes */}
        {article.themes.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {article.themes.map((theme, i) => (
              <Badge key={i} variant="secondary" className="text-xs">
                {formatTheme(theme)}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
