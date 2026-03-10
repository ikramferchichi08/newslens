"use client";

import { useState } from "react";
import { ArticlesFeed } from "@/components/stories/articles-feed";
import { StoriesFeed } from "@/components/stories/stories-feed";

export default function Home() {
  const [view, setView] = useState<"stories" | "articles">("stories");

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
          <p className="text-sm text-muted-foreground hidden sm:block">
            Media Bias Analysis
          </p>
        </div>
      </header>

      {/* Content */}
      <div className="container mx-auto px-4 py-8">
        {view === "stories" ? <StoriesFeed /> : <ArticlesFeed />}
      </div>
    </main>
  );
}
