import { ArticlesFeed } from "@/components/stories/articles-feed";

export default function Home() {
  return (
    <main className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-500 via-gray-500 to-red-500" />
            <h1 className="text-xl font-bold tracking-tight">NewsLens</h1>
          </div>
          <p className="text-sm text-muted-foreground hidden sm:block">
            Media Bias Analysis Platform
          </p>
        </div>
      </header>

      {/* Content */}
      <div className="container mx-auto px-4 py-8">
        <ArticlesFeed />
      </div>
    </main>
  );
}
