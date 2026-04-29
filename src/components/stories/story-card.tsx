"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BiasBadge } from "@/components/stories/bias-indicators";
import { RewrittenArticleDialog } from "@/components/story-detail/rewritten-article";

type BiasLabel = "Far Left" | "Left" | "Lean Left" | "Center" | "Lean Right" | "Right" | "Far Right";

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

export function StoryCard({ story }: { story: Story }) {
  const [isRewriteOpen, setIsRewriteOpen] = useState(false);
  const total = story.bias_spread.left + story.bias_spread.center + story.bias_spread.right;
  const leftPct = total > 0 ? (story.bias_spread.left / total) * 100 : 0;
  const centerPct = total > 0 ? (story.bias_spread.center / total) * 100 : 0;
  const rightPct = total > 0 ? (story.bias_spread.right / total) * 100 : 0;

  return (
    <Card className="p-5 space-y-4 hover:shadow-lg transition-shadow">
      {/* Title + date */}
      <div>
        <h3 className="font-semibold text-base leading-snug line-clamp-2">
          {story.title}
        </h3>
        <p className="text-xs text-muted-foreground mt-1">
          {story.published_at} · {story.source_count} sources
        </p>
      </div>

      {/* Bias distribution bar */}
      <div className="space-y-1">
        <div className="flex items-center gap-1 h-3 rounded-full overflow-hidden">
          {leftPct > 0 && (
            <div
              className="h-full bg-blue-500 rounded-l-full"
              style={{ width: `${leftPct}%` }}
            />
          )}
          {centerPct > 0 && (
            <div
              className="h-full bg-gray-400"
              style={{ width: `${centerPct}%` }}
            />
          )}
          {rightPct > 0 && (
            <div
              className="h-full bg-red-500 rounded-r-full"
              style={{ width: `${rightPct}%` }}
            />
          )}
        </div>
        <div className="flex justify-between text-[10px] text-muted-foreground">
          <span>{story.bias_spread.left} Left</span>
          <span>{story.bias_spread.center} Center</span>
          <span>{story.bias_spread.right} Right</span>
        </div>
      </div>

      {/* Top themes */}
      {story.theme_key && (
        <div className="flex flex-wrap gap-1">
          {story.theme_key.split(", ").slice(0, 3).map((theme) => (
            <Badge
              key={theme}
              variant="secondary"
              className="text-[10px] font-normal px-1.5 py-0"
            >
              {theme.replace(/^TAX_|^WB_\d+_|^EPU_|^UNGP_|^SOC_|^ENV_|^ECON_/g, "").replace(/_/g, " ")}
            </Badge>
          ))}
        </div>
      )}

      <Button
        variant="outline"
        className="w-full"
        onClick={() => setIsRewriteOpen(true)}
      >
        Read AI Reformulation
      </Button>

      <RewrittenArticleDialog
        open={isRewriteOpen}
        onOpenChange={setIsRewriteOpen}
        title={story.title}
        articles={story.articles.map((a) => ({
          url: a.url,
          source_name: a.source_name,
          bias_score: a.bias_score,
          factuality_score: a.factuality_score,
          tone_score: a.tone_score,
        }))}
        themes={story.theme_key ? story.theme_key.split(", ") : []}
      />

      {/* Sources list */}
      <div className="space-y-1.5">
        {story.articles.map((art) => (
          <a
            key={art.id}
            href={art.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-muted/50 hover:bg-muted transition-colors group"
          >
            <span className="text-sm truncate group-hover:underline">
              {art.source_name}
            </span>
            <BiasBadge
              label={art.bias_label as BiasLabel}
              score={art.bias_score}
              className="text-[10px] px-1.5 py-0 shrink-0"
            />
          </a>
        ))}
      </div>
    </Card>
  );
}
