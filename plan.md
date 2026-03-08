# NewsLens — Claude Code Task Prompts

> **How to use:** Start every new Claude Code session by pasting **Prompt 0 (Context)** first. Then paste the specific task prompt. Commit after each task. Space commits across days/weeks.

---

## Prompt 0 — Context (paste this EVERY session, no code generated)

```
READ THIS CONTEXT. DO NOT WRITE ANY CODE YET. Just confirm you understand.

You are helping me build **NewsLens**, an intelligent news aggregation platform with media bias analysis. This is my end-of-study university project.

**Team:**
- Khaled (me): Lead Developer & Technical Architect — full-stack architecture, AI integration (Gemini), ingestion pipeline, Supabase DB design, Vercel deployment
- Haider: Frontend Developer & UX — Next.js UI, React components, responsive design, data visualizations
- Malek: Backend Developer & AI Engineer — Next.js API routes, clustering logic, AI prompts, auth system
- Ikram: Data Engineer & Bias Analyst — source curation, bias/factuality dataset, RSS pipeline, data quality, testing

**Tech Stack:**
- Frontend: Next.js 14+ (App Router), React, TypeScript, Tailwind CSS, shadcn/ui
- Backend: Next.js Route Handlers (serverless)
- Database: Supabase (PostgreSQL + pgvector extension)
- AI/LLM: Google Gemini API (embeddings via text-embedding-004 at 768 dims, generation via gemini-2.0-flash)
- AI SDK: Vercel AI SDK (streaming, useChat/useCompletion hooks)
- Auth: Supabase Auth (OAuth Google/GitHub + magic links)
- Deployment: Vercel with CI/CD from GitHub
- Data Sources: NewsAPI + RSS feeds

**Database Tables:**
- sources: id, name, slug, url, logo_url, country, language, bias_score (-3 to +3), factuality_score (1-5), category, description
- articles: id, source_id (FK), title, description, content_url, url_hash (unique, SHA-256), published_at, language, image_url, category, embedding (vector 768)
- stories: id, title, slug, summary, category, article_count, bias_distribution (jsonb: {left, center, right}), is_blindspot, blindspot_direction, image_url
- story_articles: story_id (FK), article_id (FK) — junction table
- profiles: id (FK to auth.users), display_name, avatar_url
- user_saved: user_id (FK), story_id (FK), saved_at
- user_topics: id, user_id (FK), topic, unique(user_id, topic)
- reading_history: id, user_id (FK), story_id (FK), source_bias, read_at
- ai_cache: id, story_id (FK), summary_type ('neutral'|'comparison'), content, generated_at, unique(story_id, summary_type)

**Key Design Decisions:**
- Bias colors: Left = blue (#3B82F6), Center = gray (#6B7280), Right = red (#EF4444), Blindspot = amber (#F59E0B)
- No full article content stored — only title, description, link (legal compliance)
- Cosine similarity threshold for clustering: ~0.78
- Blindspot = story where >80% articles come from one bias direction
- Aggressive AI caching in ai_cache table (Gemini free tier is limited)
- HNSW index on embeddings for fast vector search
- RLS enabled on all tables: content is publicly readable, user data is private
- Server Components by default, "use client" only when interactivity needed

**Constraints:**
- NewsAPI free: 100 req/day, articles <24hrs old
- Gemini free tier: limited RPM/RPD
- Supabase free: 500MB storage, 2GB bandwidth
- Vercel Hobby: serverless functions 10s limit (60s Edge)
- Strict TypeScript, modular code, one component per file

Confirm you understand the full project context before I give you a task.
```

---

## Prompt 1 — Project Scaffold (Khaled)
**Commit message:** `feat: initialize Next.js project with TypeScript, Tailwind, and shadcn/ui`

```
Create the Next.js project scaffold. ONLY do the following, nothing else:

1. Initialize with: npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"

2. Install core dependencies:
   npm install @supabase/supabase-js @supabase/ssr
   npm install @google/generative-ai ai
   npm install swr rss-parser date-fns lucide-react recharts

3. Initialize shadcn/ui and add these components:
   npx shadcn@latest init (use New York style, neutral color, CSS variables yes)
   npx shadcn@latest add button card badge input skeleton tabs separator dropdown-menu sheet dialog avatar scroll-area tooltip

4. Create .env.local.example with placeholder keys:
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   SUPABASE_SERVICE_ROLE_KEY=
   GEMINI_API_KEY=
   NEWSAPI_KEY=
   CRON_SECRET=
   NEXT_PUBLIC_APP_URL=http://localhost:3000

5. Update .gitignore to include .env.local

6. Create an empty folder structure (just the directories, with .gitkeep files):
   src/app/api/
   src/components/ui/ (already exists from shadcn)
   src/components/layout/
   src/components/stories/
   src/components/story-detail/
   src/components/sources/
   src/components/dashboard/
   src/components/auth/
   src/lib/supabase/
   src/lib/ai/
   src/lib/ingestion/
   src/lib/bias/
   src/lib/blindspot/
   src/types/
   src/hooks/
   supabase/migrations/

7. Clean the default page.tsx to just show "NewsLens" as an h1 centered on screen.

8. Make sure `npm run build` passes with zero errors.

Do NOT create any actual components, API routes, or logic yet. Just the scaffold.
```

---

## Prompt 2 — Database Schema (Khaled)
**Commit message:** `feat: add Supabase database migration schema with pgvector`

```
Create the file supabase/migrations/001_initial_schema.sql with the full database schema.

Include:
1. Enable pgvector extension
2. All tables: sources, articles (with embedding vector(768)), stories, story_articles, profiles, user_saved, user_topics, reading_history, ai_cache
3. All constraints and checks (bias_score -3 to 3, factuality_score 1 to 5, summary_type in neutral/comparison)
4. Indexes: HNSW on articles.embedding, indexes on articles(source_id), articles(published_at), articles(url_hash), stories(created_at), stories(is_blindspot), stories(category), reading_history(user_id, read_at)
5. RLS policies: public read on content tables, user-only CRUD on personal tables
6. Functions:
   - match_articles(query_embedding, threshold, count) — vector similarity search
   - handle_new_user() trigger — auto-create profile on auth.users insert
   - update_story_metadata(story_id) — recalculate article_count, bias_distribution, is_blindspot

Only create this one SQL file. Nothing else.
```

---

## Prompt 3 — TypeScript Types & Supabase Clients (Khaled)
**Commit message:** `feat: add TypeScript types and Supabase client utilities`

```
Create these files:

1. src/types/index.ts — All TypeScript interfaces:
   - Source, Article, Story, BiasDistribution, UserProfile, ReadingHistoryEntry, AiCacheEntry
   - Helper functions: getBiasLabel(score) returns BiasLabel type, getBiasColor(score) returns hex string
   - BiasLabel type: 'far-left'|'left'|'center-left'|'center'|'center-right'|'right'|'far-right'
   - All types should match the database schema exactly

2. src/lib/supabase/client.ts — Browser Supabase client using createBrowserClient from @supabase/ssr

3. src/lib/supabase/server.ts — Server-side Supabase client using createServerClient with Next.js cookies()

4. src/lib/supabase/admin.ts — Service role client for backend operations (bypasses RLS), using SUPABASE_SERVICE_ROLE_KEY

5. src/lib/utils.ts — Update the existing shadcn utils file to also export:
   - formatTimeAgo(date: string): string — using date-fns
   - slugify(text: string): string
   - hashUrl(url: string): Promise<string> — SHA-256 hash

Make sure everything compiles. No components or pages yet.
```

---

## Prompt 4 — Root Layout & Theme Setup (Khaled)
**Commit message:** `feat: add root layout with Inter font, theme provider, and CSS variables`

```
Set up the root layout and theming:

1. src/app/globals.css — Add CSS custom properties for the bias color system:
   --bias-left: #3B82F6 (blue)
   --bias-center: #6B7280 (gray)
   --bias-right: #EF4444 (red)
   --blindspot: #F59E0B (amber)
   Keep the existing shadcn theme variables, add dark mode support.

2. src/app/layout.tsx — Root layout with:
   - Inter font from next/font/google
   - Proper metadata (title: "NewsLens - Bias-Aware News Aggregation", description, etc.)
   - ThemeProvider wrapper for dark mode (use next-themes — install it)
   - Clean HTML structure

3. Install next-themes: npm install next-themes

4. src/components/theme-provider.tsx — next-themes ThemeProvider wrapper component

Keep it minimal. The page.tsx should still just show the NewsLens heading.
```

---

## Prompt 5 — Header & Navigation Layout (Haider's territory, but Khaled scaffolds)
**Commit message:** `feat: add header component with navigation and dark mode toggle`

```
Create the app shell layout components:

1. src/components/layout/header.tsx — Main navigation header:
   - NewsLens logo/wordmark on the left
   - Navigation links: Home, Blindspots, (Search icon)
   - Dark mode toggle button (sun/moon icon from lucide-react, using next-themes useTheme)
   - Mobile: hamburger menu using shadcn Sheet component
   - Clean, minimal design. Think Vercel's nav bar aesthetic.

2. src/components/layout/footer.tsx — Simple footer with "NewsLens © 2026 — End-of-study project"

3. Update src/app/layout.tsx to include the Header and Footer wrapping the main content area.

4. Update src/app/page.tsx to show a simple placeholder:
   - "Top Stories" heading
   - A paragraph saying "Stories will appear here once the ingestion pipeline is running."

Keep it clean and functional. Responsive from the start.
```

---

## Prompt 6 — Gemini AI Client (Khaled)
**Commit message:** `feat: add Gemini AI client for embeddings and text generation`

```
Create the AI integration layer:

1. src/lib/ai/gemini.ts:
   - Initialize GoogleGenerativeAI with GEMINI_API_KEY
   - generateEmbedding(text: string): Promise<number[]> — uses text-embedding-004 model, returns 768-dim vector
   - generateEmbeddings(texts: string[]): Promise<number[][]> — batch version with rate limiting (small delay between calls)
   - getGenerativeModel() — returns gemini-2.0-flash model instance for text generation

2. src/lib/ai/prompts.ts — Export prompt template functions:
   - getNeutralSummaryPrompt(articles: {title, description, sourceName, biasLabel}[]): string
     → Instructs the AI to write a 2-3 paragraph neutral, factual summary
   - getFramingComparisonPrompt(articles: {title, description, sourceName, biasLabel}[]): string
     → Instructs the AI to analyze left/center/right framing differences
   Both prompts should group articles by bias direction and include source names.

3. src/lib/ai/cache.ts:
   - getCachedSummary(storyId: string, type: 'neutral'|'comparison'): fetch from ai_cache table
   - setCachedSummary(storyId: string, type, content): insert into ai_cache table
   Uses the admin Supabase client.

No API routes yet — just the library functions.
```

---

## Prompt 7 — Ingestion Pipeline: NewsAPI Fetcher (Khaled)
**Commit message:** `feat: implement NewsAPI article fetcher with deduplication`

```
Create the first part of the ingestion pipeline:

1. src/lib/ingestion/newsapi.ts:
   - fetchTopHeadlines(category?: string): fetch from NewsAPI /v2/top-headlines
   - fetchEverything(query: string): fetch from NewsAPI /v2/everything
   - Both return normalized article objects ready for DB insertion
   - Handle API errors gracefully, log warnings for rate limits
   - Map NewsAPI source names to our source IDs (lookup by name in sources table)

2. src/lib/ingestion/dedup.ts:
   - isDuplicate(urlHash: string): check if url_hash exists in articles table
   - deduplicateArticles(articles[]): filter out articles whose URL hash already exists
   Uses the hashUrl utility from lib/utils.ts

3. src/lib/ingestion/index.ts:
   - runIngestionPipeline(): the main orchestrator function that:
     a. Fetches articles from NewsAPI
     b. Deduplicates them
     c. Inserts new articles into Supabase (WITHOUT embeddings for now)
     d. Returns stats: { fetched: number, new: number, skipped: number }
   - Does NOT do embeddings or clustering yet — those come in the next prompts.

Use the admin Supabase client (bypasses RLS). Add proper error handling and logging.
```

---

## Prompt 8 — Ingestion Pipeline: Embeddings & Clustering (Khaled)
**Commit message:** `feat: add embedding generation and article clustering pipeline`

```
Extend the ingestion pipeline with embeddings and clustering:

1. src/lib/ingestion/embeddings.ts:
   - generateArticleEmbeddings(articleIds: string[]): 
     → Fetch articles without embeddings from DB
     → Generate embeddings via Gemini (use title + description concatenated)
     → Update each article's embedding column in Supabase
     → Add small delays between API calls to respect rate limits
     → Return count of articles processed

2. src/lib/ingestion/clustering.ts:
   - clusterNewArticles():
     → Get all articles that have embeddings but aren't in any story yet
     → For each unclustered article:
       a. Call match_articles() RPC with its embedding (threshold 0.78)
       b. If matches belong to an existing story → add article to that story via story_articles
       c. If matches exist but no story → create new story, add all matched articles
       d. If no matches → skip (will retry next cycle)
     → For each affected story, call update_story_metadata() RPC
     → Story title = title of the article from the highest-factuality source
     → Return stats: { storiesCreated, storiesUpdated, articlesAssigned }

3. Update src/lib/ingestion/index.ts — runIngestionPipeline() now:
   a. Fetch articles from NewsAPI
   b. Deduplicate
   c. Insert new articles
   d. Generate embeddings for new articles
   e. Run clustering
   f. Return combined stats

All using admin Supabase client. Proper error handling — if embedding fails for one article, skip it and continue.
```

---

## Prompt 9 — Cron API Route & Source Seed Data (Khaled)
**Commit message:** `feat: add cron ingestion endpoint and seed source database`

```
Create:

1. src/app/api/cron/ingest/route.ts:
   - POST handler that runs runIngestionPipeline()
   - Protected: check Authorization header against CRON_SECRET env var
   - Returns JSON with pipeline stats
   - Handles errors gracefully, returns 500 with error message

2. vercel.json — Add cron configuration:
   { "crons": [{ "path": "/api/cron/ingest", "schedule": "*/30 * * * *" }] }

3. supabase/seed.sql — Insert 25 initial news sources with real bias/factuality data:
   Include a mix of: AP, Reuters, BBC, CNN, Fox News, MSNBC, NPR, The Guardian, NY Times, Washington Post, Wall Street Journal, The Hill, Politico, Al Jazeera, ABC News, CBS News, NBC News, USA Today, Bloomberg, The Economist, Daily Mail, Breitbart, HuffPost, Vox, The Intercept.
   Each with realistic bias_score (-3 to +3) and factuality_score (1 to 5) based on AllSides/MBFC data.
   Include name, slug, url, country, language.

Only these files. No frontend changes.
```

---

## Prompt 10 — Stories API Routes (Malek's territory, but Khaled can scaffold)
**Commit message:** `feat: add API routes for stories and story details`

```
Create the core API routes:

1. src/app/api/stories/route.ts — GET handler:
   - Query params: category, bias (left/center/right), limit (default 20), offset (default 0), sort (coverage/recent)
   - bias filter: left = bias_distribution->left is dominant, etc.
   - sort=coverage → order by article_count desc
   - sort=recent → order by updated_at desc
   - Returns: { stories: Story[], total: number }
   - Uses server Supabase client

2. src/app/api/stories/[id]/route.ts — GET handler:
   - Returns full story with nested articles (join through story_articles)
   - Each article includes its source data (join sources table)
   - 404 if story not found

3. src/app/api/blindspots/route.ts — GET handler:
   - Returns stories where is_blindspot = true
   - Query param: direction (left/right/all)
   - Ordered by updated_at desc

4. src/app/api/sources/route.ts — GET handler:
   - Returns all sources, ordered by name
   - Optional query param: bias to filter by score range

5. src/app/api/sources/[id]/route.ts — GET handler:
   - Returns source with its recent articles (last 50)

Proper error handling, TypeScript types on all responses.
```

---

## Prompt 11 — AI Summary API Route with Streaming (Khaled + Malek)
**Commit message:** `feat: add AI summary endpoint with Gemini streaming and caching`

```
Create the AI summary streaming endpoint:

1. src/app/api/stories/[id]/summary/route.ts — GET handler:
   - Query param: type ('neutral' | 'comparison'), default 'neutral'
   - Flow:
     a. Check ai_cache for existing summary → if found, return as plain text response
     b. If not cached: fetch story's articles with source data
     c. Build prompt using getNeutralSummaryPrompt or getFramingComparisonPrompt
     d. Stream response using Vercel AI SDK's streamText() with the Gemini model
     e. After stream completes, cache the full response in ai_cache table
   - Use the google provider from 'ai' package: import { google } from '@ai-sdk/google'
   - Install @ai-sdk/google: npm install @ai-sdk/google

2. Update src/lib/ai/cache.ts if needed to support the streaming + caching pattern.

The endpoint should work with useCompletion() on the frontend (Vercel AI SDK hook).
Handle edge cases: story not found (404), no articles in story (400), Gemini API error (503 with retry message).
```

---

## Prompt 12 — BiasBar & StoryCard Components (Haider's territory)
**Commit message:** `feat: add BiasBar and StoryCard components`

```
Create the core story display components:

1. src/components/stories/bias-bar.tsx:
   - Props: distribution: BiasDistribution, size?: 'sm' | 'md' | 'lg'
   - Horizontal stacked bar: blue (left) | gray (center) | red (right)
   - Width proportional to counts. Rounded corners on the ends.
   - Show percentage tooltip on hover for each segment
   - If a segment is 0, don't render it
   - "sm" for story cards, "md" for story pages

2. src/components/stories/blindspot-badge.tsx:
   - Props: direction: 'left' | 'right'
   - Small amber badge with warning icon (AlertTriangle from lucide-react)
   - Text: "Left Blindspot" or "Right Blindspot"

3. src/components/stories/story-card.tsx:
   - Props: story: Story
   - Displays: title, article count ("12 sources"), mini BiasBar, representative image (or placeholder), relative time (formatTimeAgo), category badge, blindspot badge if applicable
   - Links to /story/[id]
   - Clean card design using shadcn Card component

4. src/components/stories/story-list.tsx:
   - Props: stories: Story[]
   - Responsive grid: 1 col mobile, 2 cols tablet, 3 cols desktop
   - Maps over stories rendering StoryCard for each
   - Shows skeleton loading state when stories is undefined

All components should be properly typed and use "use client" only if they need interactivity.
```

---

## Prompt 13 — Homepage with Real Data (Khaled + Haider)
**Commit message:** `feat: implement homepage with top stories feed`

```
Wire up the homepage to display real stories:

1. Update src/app/page.tsx (Server Component):
   - Fetch stories from /api/stories (or directly from Supabase using server client)
   - Default sort by article_count (most coverage first)
   - Display using StoryList component
   - Add category filter tabs at the top: All, Politics, Technology, Business, Sports, World, Science, Health
   - Show total story count

2. src/hooks/use-stories.ts:
   - SWR hook for client-side story fetching with filters
   - useSories(filters: { category?, bias?, sort?, limit? })
   - Returns { stories, isLoading, error, loadMore }

3. Add a loading.tsx in src/app/ for the Suspense fallback (skeleton cards).

Keep it clean and functional. The homepage should work end-to-end if the database has stories.
```

---

## Prompt 14 — Story Detail Page (Khaled + Haider)
**Commit message:** `feat: add story detail page with articles and AI summary`

```
Build the story detail page:

1. src/app/story/[id]/page.tsx (Server Component):
   - Fetch story with all articles and source data
   - Layout: story title, large BiasBar, article count, category, blindspot badge
   - Two-section layout:
     a. Left/main: AI summary section (tabs: Neutral Summary | Framing Comparison)
     b. Below: full article list with source badges

2. src/components/story-detail/ai-summary.tsx ("use client"):
   - Uses Vercel AI SDK useCompletion hook pointing to /api/stories/[id]/summary
   - Tab interface: "Neutral Summary" and "Framing Comparison"
   - Shows loading skeleton while streaming
   - Displays streamed text with proper paragraph formatting
   - "Regenerate" button to force new summary (bypass cache)

3. src/components/story-detail/article-list.tsx:
   - Lists all articles for this story
   - Each article shows: source name with bias color dot, title (links to original article), published time
   - Sortable by: source bias, recency, factuality

4. src/components/sources/source-badge.tsx:
   - Inline badge showing source name with a small colored dot indicating bias direction
   - Blue dot for left, gray for center, red for right

Generate proper metadata for SEO (title, description based on story).
```

---

## Prompt 15 — Blindspot Feed Page (Khaled + Malek)
**Commit message:** `feat: add blindspot detection feed page`

```
Build the blindspot feed:

1. src/app/blindspots/page.tsx:
   - Fetch blindspot stories from /api/blindspots
   - Two-tab layout: "Left Blindspots" (stories mostly covered by left media) and "Right Blindspots"
   - Uses StoryList component to display stories
   - Header explaining what blindspots are: "Stories disproportionately covered by one side of the political spectrum"

2. Update src/lib/blindspot/detection.ts:
   - isBlindspot(distribution: BiasDistribution): boolean — >80% from one direction
   - getBlindspotDirection(distribution): 'left' | 'right' | null
   (These might already be handled by the SQL function, but have JS helpers too for client-side use)

Simple page, reuses existing components.
```

---

## Prompt 16 — Auth System (Malek's territory)
**Commit message:** `feat: add Supabase authentication with Google OAuth`

```
Implement the auth flow:

1. src/components/auth/auth-provider.tsx:
   - Context provider that manages Supabase auth state
   - Provides: user, session, signIn, signOut, isLoading
   - Listens to onAuthStateChange

2. src/app/auth/login/page.tsx — Login page with:
   - Google OAuth button
   - GitHub OAuth button
   - Magic link email input
   - Redirect to homepage after login

3. src/app/auth/signup/page.tsx — Same as login (Supabase handles both)

4. src/app/auth/callback/route.ts — OAuth callback handler:
   - Exchange code for session using Supabase
   - Redirect to homepage

5. Update header.tsx:
   - If logged in: show user avatar + dropdown (Profile, Dashboard, Saved, Sign Out)
   - If not logged in: show "Sign In" button

6. src/middleware.ts — Supabase auth middleware to refresh sessions on every request.

Follow Supabase SSR auth docs pattern exactly.
```

---

## Prompt 17 — User Features: Bookmarks & History (Malek)
**Commit message:** `feat: add bookmark, follow topics, and reading history features`

```
Add user personalization features:

1. src/app/api/user/saved/route.ts:
   - GET: fetch user's bookmarked stories (with story data)
   - POST: bookmark a story { storyId }
   - DELETE: remove bookmark { storyId }
   - All protected: require auth, use user_id from session

2. src/app/api/user/history/route.ts:
   - GET: fetch reading history with story and source data
   - POST: log a read { storyId, sourceBias }

3. src/app/api/user/topics/route.ts:
   - GET: fetch followed topics
   - POST: follow a topic { topic }
   - DELETE: unfollow { topic }

4. src/hooks/use-auth.ts — Hook wrapping the auth provider context.

5. Add a bookmark button to story-card.tsx and the story detail page (heart/bookmark icon, toggles on click).

6. Add reading history tracking: when a user clicks an article link on the story detail page, log it to reading_history.
```

---

## Prompt 18 — Search Page (Haider + Malek)
**Commit message:** `feat: add full-text story search`

```
Implement search:

1. src/app/api/search/route.ts:
   - GET with query param: q (search query), limit, offset
   - Search stories by title using Supabase ilike or full-text search
   - Also search articles by title and return their parent stories
   - Return deduplicated stories sorted by relevance

2. src/app/search/page.tsx:
   - Search input at top (auto-focus)
   - Debounced search (300ms) using SWR
   - Display results using StoryList
   - Empty state: "Search for any news story"
   - No results state: "No stories found for '{query}'"

3. Update header search icon to link to /search page (or open a search dialog).
```

---

## Prompt 19 — Dashboard: My Bias (Haider + Khaled)
**Commit message:** `feat: add personal reading bias dashboard`

```
Build the user dashboard (protected route):

1. src/app/dashboard/page.tsx:
   - Protected: redirect to /auth/login if not authenticated
   - Fetch user's reading history and compute stats

2. src/components/dashboard/reading-stats.tsx:
   - Total articles read
   - Reading streak (consecutive days)
   - Most-read category
   - Favorite source
   - Display as stat cards

3. src/components/dashboard/bias-chart.tsx:
   - Pie/donut chart (recharts) showing distribution of bias in articles the user has read
   - Uses the blue/gray/red color scheme
   - Labels: "Your reading leans [left/center/right]"

4. Below the chart: list of recent reading history with story titles and timestamps.

This page uses client-side data fetching with SWR.
```

---

## Prompt 20 — Source Profile Pages (Ikram + Haider)
**Commit message:** `feat: add source profile page with bias details and articles`

```
Build source profile pages:

1. src/app/source/[id]/page.tsx:
   - Fetch source details and its recent articles
   - Display: source name, logo, URL, country, bias score with label and color, factuality score with label
   - Visual bias indicator (position on a left-to-right scale)
   - List of recent articles from this source
   - Link each article to its parent story (if clustered)

2. src/components/sources/source-card.tsx:
   - Reusable card for source lists
   - Shows: name, bias badge, factuality badge, article count

Add source links from article-list.tsx on the story detail page (source names link to /source/[id]).
```

---

## Prompt 21 — Responsive Polish & Dark Mode (Haider)
**Commit message:** `feat: responsive design polish and dark mode improvements`

```
Final UI polish pass:

1. Ensure all pages are fully responsive:
   - Mobile: single column, hamburger nav, full-width cards
   - Tablet: 2-column grid
   - Desktop: 3-column grid, sidebar navigation

2. Dark mode: verify all components look good in both themes
   - BiasBar colors should work on both light and dark backgrounds
   - Cards, badges, and text have proper contrast
   - Charts use theme-aware colors

3. Add loading states everywhere:
   - Skeleton cards on homepage while loading
   - Skeleton text on story detail while AI generates
   - Spinner on search while querying

4. Add proper error boundaries and empty states for each page.

5. src/app/not-found.tsx — Custom 404 page.

This is a polish-only commit. No new features.
```

---

## Prompt 22 — RSS Feed Integration (Ikram)
**Commit message:** `feat: add RSS feed parser for additional news sources`

```
Extend the ingestion pipeline to support RSS feeds:

1. src/lib/ingestion/rss.ts:
   - parseRssFeed(feedUrl: string, sourceId: string): fetches and parses RSS feed using rss-parser
   - Returns normalized article objects matching the same format as NewsAPI fetcher
   - Handle various RSS formats (RSS 2.0, Atom)
   - Extract: title, description, link, pubDate, image (from enclosure or media:content)

2. Create a config file src/lib/ingestion/feeds.ts:
   - Export an array of RSS feed configs: { url, sourceId, category? }
   - Include 10-15 feeds from major sources (Reuters, BBC, NPR, Al Jazeera, etc.)

3. Update src/lib/ingestion/index.ts:
   - runIngestionPipeline() now also fetches from all configured RSS feeds
   - RSS articles go through the same dedup → store → embed → cluster pipeline
   - Stats now include rss_fetched count

Handle feed errors gracefully — if one feed fails, continue with the others.
```

---

## Notes for Realistic Git History

**Spacing:** Don't commit all of these in one day. Space them over 6-8 weeks:
- Week 1-2: Prompts 1-4 (scaffold, DB, types, layout)
- Week 3-4: Prompts 5-9 (UI shell, AI client, ingestion pipeline, seed data)
- Week 5-6: Prompts 10-14 (API routes, components, homepage, story page)
- Week 7-8: Prompts 15-18 (blindspots, auth, user features, search)
- Week 9-10: Prompts 19-22 (dashboard, sources, polish, RSS)

**Team commits:** Your teammates should also be committing:
- Haider: UI components, responsive design, charts
- Malek: API routes, auth, clustering logic
- Ikram: Source database, RSS feeds, testing
- Have them push from their own GitHub accounts

**Branch strategy:** Use feature branches and PRs:
- `feature/ingestion-pipeline` → PR → merge to main
- `feature/story-page` → PR → merge to main
- This shows proper team workflow