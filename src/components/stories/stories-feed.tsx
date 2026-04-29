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
    <Card className="p-5 space-y-4">
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-3 w-1/3" />
      <Skeleton className="h-3 w-full" />
      <div className="space-y-2">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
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
        limit: "10",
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold">Stories</h2>
          <p className="text-sm text-muted-foreground">
            Same event, multiple sources — compare the bias
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Min sources:</span>
          {[2, 3, 5].map((n) => (
            <Button
              key={n}
              size="sm"
              variant={minSources === n ? "default" : "outline"}
              onClick={() => { setMinSources(n); setPage(1); }}
            >
              {n}+
            </Button>
          ))}
        </div>
      </div>

      {/* Stats */}
      {!loading && (
        <p className="text-sm text-muted-foreground">
          {total} stories found with {minSources}+ sources
          {countryFilter.trim() ? ` in country "${countryFilter.trim()}"` : ""}
          {toneFilter ? ` with ${toneFilter} tone` : ""}
        </p>
      )}

      {/* Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => <StorySkeleton key={i} />)
          : stories.map((story, i) => <StoryCard key={i} story={story} />)
        }
      </div>

      {/* Empty state */}
      {!loading && stories.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          No stories found with {minSources}+ sources. Try lowering the minimum.
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4 pt-4">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
