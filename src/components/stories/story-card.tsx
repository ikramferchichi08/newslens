"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BiasBadge } from "@/components/stories/bias-indicators";
import { Calendar, Lightbulb, Layers, Sparkles, RefreshCw, Loader2 } from "lucide-react";

type BiasLabel =
  | "Far Left"
  | "Left"
  | "Lean Left"
  | "Center"
  | "Lean Right"
  | "Right"
  | "Far Right";

type StoryArticle = {
  id: number;
  url: string;
  source_name: string;
  bias_score: number;
  factuality_score: number;
  bias_label: string;
  bias_color: string;
  tone_score: number;
  published_at: string;
};

type Story = {
  title: string;
  theme_key: string;
  articles: StoryArticle[];
  source_count: number;
  avg_bias: number;
  bias_spread: { left: number; center: number; right: number };
  published_at: string;
};

function formatTheme(theme: string): string {
  return theme
    .replace(/^(TAX_|WB_\d+_|CRISISLEX_\w+_|EPU_\w+_|UNGP_|ECON_|GEN_|SOC_|ENV_)/, "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getBiasColor(score: number): string {
  if (score < -0.5) return "bg-blue-500";
  if (score > 0.5) return "bg-red-500";
  return "bg-gray-400";
}

function getAverageBiasLabel(score: number): BiasLabel {
  if (score < -0.75) return "Far Left";
  if (score < -0.5) return "Left";
  if (score < -0.25) return "Lean Left";
  if (score < 0.25) return "Center";
  if (score < 0.5) return "Lean Right";
  if (score < 0.75) return "Right";
  return "Far Right";
}

export function StoryCard({ story }: { story: Story }) {
  const [rewriteContent, setRewriteContent] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total =
    story.bias_spread.left +
    story.bias_spread.center +
    story.bias_spread.right;
  const leftPct = total > 0 ? (story.bias_spread.left / total) * 100 : 0;
  const centerPct = total > 0 ? (story.bias_spread.center / total) * 100 : 0;
  const rightPct = total > 0 ? (story.bias_spread.right / total) * 100 : 0;

  const themes = story.theme_key
    ? story.theme_key.split(", ").map(formatTheme)
    : [];

  const avgBiasLabel = getAverageBiasLabel(story.avg_bias);
  const topArticles = story.articles.slice(0, 3);

  // Generate rewrite function (called on button click only)
  const generateRewrite = async () => {
    setIsGenerating(true);
    setError(null);
    setRewriteContent("");

    try {
      const res = await fetch("/api/stories/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: story.title,
          articles: story.articles.map((a) => ({
            url: a.url,
            source_name: a.source_name,
            bias_score: a.bias_score,
            factuality_score: a.factuality_score,
            tone_score: a.tone_score,
          })),
          themes,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to generate");
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No stream");

      const decoder = new TextDecoder();
      let text = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        setRewriteContent(text);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate reformulation"
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Card className="hover:shadow-lg transition-shadow overflow-hidden flex flex-col h-full">
      <CardHeader className="pb-3">
        {/* Title and Avg Bias Badge */}
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-base line-clamp-2 leading-snug">
              {story.title}
            </CardTitle>
          </div>
          <BiasBadge
            label={avgBiasLabel}
            score={story.avg_bias}
            className="shrink-0"
          />
        </div>

        {/* Meta info - Date and Sources */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {formatDate(story.published_at)}
          </span>
          <Badge variant="outline" className="text-xs">
            <Layers className="w-3 h-3 mr-1" />
            {story.source_count} sources
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-4">
        {/* Bias Distribution Bar */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-muted-foreground">
            Coverage Spread
          </div>
          <div className="flex items-center gap-1 h-3 rounded-full overflow-hidden bg-muted">
            {leftPct > 0 && (
              <div
                className="h-full bg-blue-500"
                style={{ width: `${leftPct}%` }}
                title={`Left: ${story.bias_spread.left}`}
              />
            )}
            {centerPct > 0 && (
              <div
                className="h-full bg-gray-400"
                style={{ width: `${centerPct}%` }}
                title={`Center: ${story.bias_spread.center}`}
              />
            )}
            {rightPct > 0 && (
              <div
                className="h-full bg-red-500"
                style={{ width: `${rightPct}%` }}
                title={`Right: ${story.bias_spread.right}`}
              />
            )}
          </div>
          <div className="flex justify-between text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-500" />
              {story.bias_spread.left}
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-gray-400" />
              {story.bias_spread.center}
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-500" />
              {story.bias_spread.right}
            </span>
          </div>
        </div>

        {/* Themes */}
        {themes.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-medium text-muted-foreground flex items-center gap-1">
              <Lightbulb className="w-3.5 h-3.5" />
              Topics
            </div>
            <div className="flex flex-wrap gap-1">
              {themes.slice(0, 4).map((theme, i) => (
                <Badge key={i} variant="secondary" className="text-xs">
                  {theme}
                </Badge>
              ))}
              {themes.length > 4 && (
                <Badge variant="secondary" className="text-xs">
                  +{themes.length - 4} more
                </Badge>
              )}
            </div>
          </div>
        )}

        {/* Top Sources */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-muted-foreground">
            Sources ({topArticles.length}/{story.source_count})
          </div>
          <div className="space-y-1.5">
            {topArticles.map((art) => (
              <a
                key={art.id}
                href={art.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-muted/50 hover:bg-muted/80 transition-colors group"
              >
                <span className="text-sm truncate group-hover:underline font-medium">
                  {art.source_name}
                </span>
                <BiasBadge
                  label={art.bias_label as BiasLabel}
                  score={art.bias_score}
                  className="text-[10px] px-1.5 py-0.5 shrink-0"
                />
              </a>
            ))}
            {story.articles.length > 3 && (
              <div className="text-xs text-muted-foreground px-3 py-2">
                +{story.articles.length - 3} more sources
              </div>
            )}
          </div>
        </div>

        {/* AI Reformulation Section */}
        <div className="space-y-2 border-t pt-4">
          {!rewriteContent ? (
            <Button
              onClick={() => generateRewrite()}
              disabled={isGenerating}
              className="w-full gap-2"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating AI Reformulation...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  AI Reformulation
                </>
              )}
            </Button>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <div className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Reformulation
                </div>
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => generateRewrite()}
                  disabled={isGenerating}
                  className="h-5 px-2 text-xs"
                >
                  <RefreshCw className={`w-3 h-3 ${isGenerating ? "animate-spin" : ""}`} />
                </Button>
              </div>

              {error && (
                <div className="text-xs text-red-500 bg-red-50 p-2 rounded">
                  {error}
                </div>
              )}

              {isGenerating ? (
                <div className="space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              ) : (
                <div className="text-sm leading-relaxed text-foreground prose prose-sm max-w-none">
                  {rewriteContent.split("\n").map((paragraph, i) => (
                    <p key={i} className="mb-2 last:mb-0">
                      {paragraph}
                    </p>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
