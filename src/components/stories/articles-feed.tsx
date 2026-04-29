"use client";

import { useState, useEffect, useCallback } from "react";
import { ArticleCard } from "@/components/stories/article-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";

interface ArticlesFeedProps {
  countryFilter: string;
  toneFilter: "" | "positive" | "neutral" | "negative";
}

type BiasFilter = "all" | "left" | "center" | "right";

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

type ApiResponse = {
  articles: Article[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  total?: number;
  totalPages?: number;
  error?: string;
};

const filterOptions: { value: BiasFilter; label: string; color: string }[] = [
  { value: "all", label: "All", color: "bg-foreground text-background" },
  { value: "left", label: "Left", color: "bg-blue-500 text-white" },
  { value: "center", label: "Center", color: "bg-gray-500 text-white" },
  { value: "right", label: "Right", color: "bg-red-500 text-white" },
];

function ArticleSkeleton() {
  return (
    <Card className="p-6 space-y-3">
      <div className="flex justify-between">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-2 w-full" />
      <Skeleton className="h-4 w-1/3" />
      <div className="flex gap-1">
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-5 w-20 rounded-full" />
      </div>
    </Card>
  );
}

export function ArticlesFeed({ countryFilter, toneFilter }: ArticlesFeedProps) {
  const [articles, setArticles] = useState<Article[]>([]);
  const [filter, setFilter] = useState<BiasFilter>("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchArticles = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "12",
      });
      if (filter !== "all") {
        params.set("bias", filter);
      }
      if (countryFilter.trim()) {
        params.set("country", countryFilter.trim());
      }
      if (toneFilter) {
        params.set("tone", toneFilter);
      }

      const res = await fetch(`/api/articles?${params}`);
      const data: ApiResponse = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch articles");
      }

      const safeArticles = Array.isArray(data.articles) ? data.articles : [];
      const safeTotalPages = data.pagination?.totalPages ?? data.totalPages ?? 1;
      const safeTotal = data.pagination?.total ?? data.total ?? safeArticles.length;

      setArticles(safeArticles);
      setTotalPages(safeTotalPages);
      setTotal(safeTotal);
    } catch (err) {
      console.error("Failed to fetch articles:", err);
      setArticles([]);
      setTotalPages(1);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, filter, countryFilter, toneFilter]);

  useEffect(() => {
    fetchArticles();
  }, [fetchArticles]);

  const handleFilterChange = (newFilter: BiasFilter) => {
    setFilter(newFilter);
    setPage(1);
  };

  // Count per bias direction from current stats
  const biasStats = articles.reduce(
    (acc, a) => {
      const score = a.source.bias_score;
      if (score < -0.5) acc.left++;
      else if (score > 0.5) acc.right++;
      else acc.center++;
      return acc;
    },
    { left: 0, center: 0, right: 0 }
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Articles</h2>
          <p className="text-muted-foreground text-sm">
            {total} articles from sources with known bias ratings
          </p>
        </div>

        {/* Bias filter buttons */}
        <div className="flex gap-2">
          {filterOptions.map((opt) => (
            <Button
              key={opt.value}
              variant={filter === opt.value ? "default" : "outline"}
              size="sm"
              onClick={() => handleFilterChange(opt.value)}
              className={
                filter === opt.value
                  ? opt.color
                  : ""
              }
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Bias distribution bar */}
      {!loading && articles.length > 0 && (
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground shrink-0">Page distribution:</span>
          <div className="flex h-3 flex-1 rounded-full overflow-hidden">
            {biasStats.left > 0 && (
              <div
                className="bg-blue-500 transition-all"
                style={{
                  width: `${(biasStats.left / articles.length) * 100}%`,
                }}
                title={`Left: ${biasStats.left}`}
              />
            )}
            {biasStats.center > 0 && (
              <div
                className="bg-gray-400 transition-all"
                style={{
                  width: `${(biasStats.center / articles.length) * 100}%`,
                }}
                title={`Center: ${biasStats.center}`}
              />
            )}
            {biasStats.right > 0 && (
              <div
                className="bg-red-500 transition-all"
                style={{
                  width: `${(biasStats.right / articles.length) * 100}%`,
                }}
                title={`Right: ${biasStats.right}`}
              />
            )}
          </div>
          <div className="flex gap-3 text-xs text-muted-foreground shrink-0">
            <span className="text-blue-500">{biasStats.left}L</span>
            <span className="text-gray-500">{biasStats.center}C</span>
            <span className="text-red-500">{biasStats.right}R</span>
          </div>
        </div>
      )}

      {/* Articles grid */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <ArticleSkeleton key={i} />
          ))}
        </div>
      ) : articles.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          No articles found for this filter.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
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
            Page {page} of {totalPages}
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
