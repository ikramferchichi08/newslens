"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Loader2, Sparkles } from "lucide-react";

type StoryArticle = {
  id: number;
  url: string;
  source_name: string;
  bias_score: number;
  factuality_score?: number;
  tone_score?: number;
};

interface RewriteButtonProps {
  title: string;
  articles: StoryArticle[];
  themes?: string[];
}

export function RewriteButton({ title, articles, themes = [] }: RewriteButtonProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rewrittenText, setRewrittenText] = useState<string>("");
  const [error, setError] = useState<string>("");

  const handleRewrite = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/stories/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          articles: articles.map((a) => ({
            url: a.url,
            source_name: a.source_name,
            bias_score: a.bias_score,
            factuality_score: a.factuality_score || 3,
            tone_score: a.tone_score || 0,
          })),
          themes,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to rewrite story");
      }

      const text = await response.text();
      setRewrittenText(text);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
      console.error("Rewrite error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="gap-2"
      >
        <Sparkles className="w-4 h-4" />
        Rewrite
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Neutralized Summary</DialogTitle>
            <DialogDescription>
              A balanced rewrite removing emotional language and synthesizing multiple perspectives
            </DialogDescription>
          </DialogHeader>

          {!rewrittenText ? (
            <div className="space-y-4">
              {error && (
                <div className="p-3 bg-red-50 text-red-900 rounded-md text-sm">
                  Error: {error}
                </div>
              )}
              <Button
                onClick={handleRewrite}
                disabled={loading}
                className="w-full gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Generating rewrite...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Generate Rewritten Version
                  </>
                )}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="prose prose-sm max-w-none p-4 bg-background rounded-lg border">
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                  {rewrittenText}
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  setRewrittenText("");
                  setError("");
                }}
                className="w-full"
              >
                Generate Another Version
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
