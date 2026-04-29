"use client";

import { useState, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

interface ArticleData {
  url: string;
  source_name: string;
  bias_score: number;
  factuality_score: number;
  tone_score: number;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  articles: ArticleData[];
  themes: string[];
}

export function RewrittenArticleDialog({
  open,
  onOpenChange,
  title,
  articles,
  themes,
}: Props) {
  const [completion, setCompletion] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rewriteMode, setRewriteMode] = useState<"gemini" | "local" | null>(null);

  const handleGenerate = useCallback(async () => {
    setCompletion("");
    setIsLoading(true);
    setError(null);
    setRewriteMode(null);

    try {
      const res = await fetch("/api/stories/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, articles, themes }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to generate");
      }

      const mode = res.headers.get("x-rewrite-mode");
      if (mode === "gemini" || mode === "local") {
        setRewriteMode(mode);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No stream");

      const decoder = new TextDecoder();
      let text = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        setCompletion(text);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsLoading(false);
    }
  }, [title, articles, themes]);

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setCompletion("");
      setError(null);
      setRewriteMode(null);
    }
    onOpenChange(newOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="text-lg">✨</span>
            AI Reformulated Article
          </DialogTitle>
          <DialogDescription>
            Reformulation from {articles.length} sources, prioritized by trust.
            {rewriteMode === "local" ? " Local fallback mode is active." : ""}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh] pr-4">
          {/* Initial state — Generate button */}
          {!completion && !isLoading && !error && (
            <div className="text-center py-8 space-y-4">
              <p className="text-sm text-muted-foreground">
                The AI agent will fetch content from {articles.length} sources,
                weigh them by trustworthiness, and write a balanced article.
              </p>
              <Button onClick={handleGenerate} size="lg">
                Generate Article
              </Button>
            </div>
          )}

          {/* Loading skeleton */}
          {isLoading && !completion && (
            <div className="space-y-3 py-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className="animate-spin inline-block">⏳</span>
                Fetching articles and synthesizing…
              </div>
              <div className="space-y-2">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-4 bg-muted rounded animate-pulse"
                    style={{ width: `${100 - i * 15}%` }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Streamed article */}
          {completion && (
            <article className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap">
              {completion}
            </article>
          )}

          {/* Error state */}
          {error && (
            <div className="py-4 space-y-3">
              <p className="text-sm text-destructive font-medium">
                Failed to generate article
              </p>
              <p className="text-xs text-muted-foreground">
                {error.includes("quota")
                  ? "Gemini API quota exceeded. Wait for daily reset or use a new API key from a different Google Cloud project."
                  : error}
              </p>
              <Button variant="outline" size="sm" onClick={handleGenerate}>
                Retry
              </Button>
            </div>
          )}
        </ScrollArea>

        {/* Footer after generation */}
        {completion && !isLoading && (
          <div className="flex items-center justify-between pt-2 border-t text-xs text-muted-foreground">
            <span>
              {rewriteMode === "gemini"
                ? "Generated by Gemini"
                : rewriteMode === "local"
                  ? "Generated by local fallback synthesizer"
                  : "Generated by NewsLens AI Agent"}
            </span>
            <span>{articles.length} sources analyzed</span>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
