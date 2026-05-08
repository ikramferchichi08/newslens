"use client";

import { useState, useEffect, useCallback } from "react";
import { StoryCard } from "@/components/stories/story-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";

interface StoriesFeedProps {
  countryFilter: string;
  toneFilter: "" | "positive" | "neutral" | "negative";
}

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

type ApiResponse = {
  stories: Story[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  error?: string;
};

function StorySkeleton() {
  return (
    <Card className="p-6 space-y-4">
      <Skeleton className="h-6 w-3/4" />
      <div className="flex gap-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-24" />
      </div>
      <Skeleton className="h-3 w-full" />
      <div className="space-y-2">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
      <Skeleton className="h-10 w-full" />
    </Card>
  );
}

export function StoriesFeed({ countryFilter, toneFilter }: StoriesFeedProps) {
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [minSources, setMinSources] = useState(2);

  const fetchStories = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "12",
        min_sources: String(minSources),
      });
      if (countryFilter.trim()) {
        params.set("country", countryFilter.trim());
      }
      if (toneFilter) {
        params.set("tone", toneFilter);
      }
      const res = await fetch(`/api/stories?${params}`);
      const data: ApiResponse = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch stories");
      }

      setStories(Array.isArray(data.stories) ? data.stories : []);
      setTotalPages(data.totalPages || 1);
      setTotal(data.total || 0);
    } catch (err) {
      console.error("Failed to fetch stories:", err);
      setStories([]);
      setTotalPages(1);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, minSources, countryFilter, toneFilter]);

  useEffect(() => {
    fetchStories();
  }, [fetchStories]);

  const handleMinSourcesChange = (newMin: number) => {
    setMinSources(newMin);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Stories</h2>
          <p className="text-muted-foreground text-sm mt-1">
            {total} clustered stories — same events, multiple perspectives
          </p>
        </div>

        {/* Min Sources Filter */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm text-muted-foreground whitespace-nowrap font-medium">
            Min sources:
          </span>
          <div className="flex gap-1">
            {[2, 3, 5].map((n) => (
              <Button
                key={n}
                size="sm"
                variant={minSources === n ? "default" : "outline"}
                onClick={() => handleMinSourcesChange(n)}
                className="font-medium"
              >
                {n}+
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* Stats Bar */}
      {!loading && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground bg-muted/50 rounded-lg p-3 border">
          <span className="font-medium">
            📊 {total} stories found
          </span>
          {countryFilter.trim() && (
            <span className="flex items-center gap-1">
              📍 in "{countryFilter.trim()}"
            </span>
          )}
          {toneFilter && (
            <span className="flex items-center gap-1">
              💬 {toneFilter} tone
            </span>
          )}
          <span className="ml-auto text-xs">
            Showing {Math.min(stories.length, 12)} per page
          </span>
        </div>
      )}

      {/* Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => <StorySkeleton key={i} />)
          : stories.map((story, i) => <StoryCard key={i} story={story} />)}
      </div>

      {/* Empty state */}
      {!loading && stories.length === 0 && (
        <div className="text-center py-16 rounded-lg border border-dashed">
          <div className="text-muted-foreground space-y-2">
            <p className="text-lg font-medium">No stories found</p>
            <p className="text-sm">
              Try lowering the minimum sources threshold or adjusting your filters
            </p>
            {minSources > 2 && (
              <Button
                variant="link"
                size="sm"
                onClick={() => handleMinSourcesChange(2)}
                className="mt-2"
              >
                Reset to {minSources - 1}+ sources
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && !loading && (
        <div className="flex items-center justify-center gap-4 pt-6 border-t">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ← Previous
          </Button>
          <div className="flex items-center gap-2">
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum: number;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (page <= 3) {
                pageNum = i + 1;
              } else if (page >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = page - 2 + i;
              }
              return (
                <Button
                  key={pageNum}
                  variant={page === pageNum ? "default" : "outline"}
                  size="sm"
                  onClick={() => setPage(pageNum)}
                  className="min-w-10"
                >
                  {pageNum}
                </Button>
              );
            })}
          </div>
          <span className="text-sm text-muted-foreground whitespace-nowrap">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next →
          </Button>
        </div>
      )}
    </div>
  );
}
