import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

// Extract a readable title from a GDELT URL
function extractTitle(url: string): string {
  try {
    const path = new URL(url).pathname;
    // Get the last meaningful segment
    const segments = path.split("/").filter(Boolean);
    const last = segments[segments.length - 1] || "";
    // Remove extensions and IDs
    const cleaned = last
      .replace(/\.html?$|\.php$|\.aspx?$|\.htm$/i, "")
      .replace(/[-_]/g, " ")
      .replace(/\b[a-f0-9]{8,}\b/gi, "") // hex IDs
      .replace(/\b\d{5,}\b/g, "") // long numbers
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length > 10) {
      return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    }
  } catch { /* fallback below */ }
  return url;
}

// Compute theme overlap score (Jaccard similarity)
function themeOverlap(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  // Filter out generic/noisy themes
  const noise = new Set(["TAX_FNCACT", "TAX_FNCACT_MAN", "TAX_ECON_PRICE", "CRISISLEX_T11_UPDATESSYMPATHY"]);
  const fa = a.filter(t => !noise.has(t));
  const fb = b.filter(t => !noise.has(t));
  if (!fa.length || !fb.length) return 0;
  const setA = new Set(fa);
  const setB = new Set(fb);
  let intersection = 0;
  for (const t of setA) if (setB.has(t)) intersection++;
  const union = setA.size + setB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

// Extract key words from URL for additional matching
function urlKeywords(url: string): Set<string> {
  try {
    const path = new URL(url).pathname.toLowerCase();
    const words = path.split(/[-_/.]/).filter(w => w.length > 3 && !/^\d+$/.test(w));
    // Remove common web words
    const stop = new Set(["html", "article", "news", "story", "index", "page", "http", "https", "www", "com"]);
    return new Set(words.filter(w => !stop.has(w)));
  } catch { return new Set(); }
}

interface Article {
  id: number;
  url: string;
  published_at: string;
  tone_score: number;
  themes: string[];
  source_id: number;
  country_code: string;
  sources: {
    id: number;
    name: string;
    bias_score: number;
    factuality_score: number;
  };
}

interface Story {
  title: string;
  theme_key: string;
  articles: {
    id: number;
    url: string;
    source_name: string;
    bias_score: number;
    bias_label: string;
    bias_color: string;
    tone_score: number;
    published_at: string;
  }[];
  source_count: number;
  avg_bias: number;
  bias_spread: { left: number; center: number; right: number };
  published_at: string;
}

function biasLabel(score: number): { label: string; color: string } {
  if (score <= -2.5) return { label: "Far Left", color: "#1D4ED8" };
  if (score <= -1.5) return { label: "Left", color: "#3B82F6" };
  if (score <= -0.5) return { label: "Lean Left", color: "#60A5FA" };
  if (score <= 0.5) return { label: "Center", color: "#6B7280" };
  if (score <= 1.5) return { label: "Lean Right", color: "#F87171" };
  if (score <= 2.5) return { label: "Right", color: "#EF4444" };
  return { label: "Far Right", color: "#B91C1C" };
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { searchParams } = new URL(request.url);

  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "10");
  const minSources = parseInt(searchParams.get("min_sources") || "2");

  // Step 1: Fetch recent articles (no join — faster)
  const batchSize = 300;
  const { data: rawArticles, error: artErr } = await supabase
    .from("articles")
    .select("id, url, published_at, tone_score, themes, source_id, country_code")
    .order("published_at", { ascending: false })
    .range(0, batchSize - 1);

  if (artErr) {
    return NextResponse.json({ error: artErr.message }, { status: 500 });
  }
  if (!rawArticles || rawArticles.length === 0) {
    return NextResponse.json({ stories: [], total: 0 });
  }

  // Step 2: Get unique source IDs and fetch their bias info
  const sourceIds = [...new Set(rawArticles.map(a => a.source_id))];
  const { data: sourcesData, error: srcErr } = await supabase
    .from("sources")
    .select("id, name, bias_score, factuality_score")
    .in("id", sourceIds)
    .not("bias_score", "is", null);

  if (srcErr) {
    return NextResponse.json({ error: srcErr.message }, { status: 500 });
  }

  const sourceMap = new Map<number, { id: number; name: string; bias_score: number; factuality_score: number }>();
  for (const s of sourcesData || []) {
    sourceMap.set(s.id, s);
  }

  // Step 3: Combine articles with sources
  const articles = rawArticles
    .filter(a => sourceMap.has(a.source_id))
    .map(a => ({ ...a, sources: sourceMap.get(a.source_id)! }));

  // Group articles by day first
  const byDay = new Map<string, typeof articles>();
  for (const art of articles) {
    const day = art.published_at ? art.published_at.slice(0, 10) : "unknown";
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day)!.push(art);
  }

  // Cluster articles within each day using theme overlap
  const THRESHOLD = 0.25; // min Jaccard similarity to be in same story
  const allStories: Story[] = [];

  for (const [day, dayArticles] of byDay) {
    const assigned = new Set<number>();
    const clusters: (typeof articles)[] = [];

    for (let i = 0; i < dayArticles.length; i++) {
      if (assigned.has(i)) continue;
      const cluster = [dayArticles[i]];
      assigned.add(i);
      const kw_i = urlKeywords(dayArticles[i].url);

      for (let j = i + 1; j < dayArticles.length; j++) {
        if (assigned.has(j)) continue;
        // Same source = different articles
        if (dayArticles[i].source_id === dayArticles[j].source_id) continue;

        const themes_i = dayArticles[i].themes || [];
        const themes_j = dayArticles[j].themes || [];
        const overlap = themeOverlap(themes_i, themes_j);

        // Also check URL keyword overlap
        const kw_j = urlKeywords(dayArticles[j].url);
        let kwOverlap = 0;
        if (kw_i.size > 0 && kw_j.size > 0) {
          let common = 0;
          for (const w of kw_i) if (kw_j.has(w)) common++;
          kwOverlap = common / Math.min(kw_i.size, kw_j.size);
        }

        // Combine: theme overlap is primary, URL keywords boost
        const score = overlap * 0.7 + kwOverlap * 0.3;
        if (score >= THRESHOLD) {
          cluster.push(dayArticles[j]);
          assigned.add(j);
        }
      }

      clusters.push(cluster);
    }

    // Convert clusters with multiple sources into stories
    for (const cluster of clusters) {
      // Deduplicate by source (keep one article per source)
      const seenSources = new Set<number>();
      const unique = cluster.filter(a => {
        const src = (a.sources as unknown as { id: number }).id;
        if (seenSources.has(src)) return false;
        seenSources.add(src);
        return true;
      });

      if (unique.length < minSources) continue;

      // Pick best title (longest meaningful URL path)
      const titles = unique.map(a => ({ title: extractTitle(a.url), url: a.url }));
      const bestTitle = titles.sort((a, b) => b.title.length - a.title.length)[0].title;

      // Compute bias distribution
      const biases = unique.map(a => (a.sources as unknown as { bias_score: number }).bias_score);
      const avgBias = biases.reduce((s, b) => s + b, 0) / biases.length;

      const spread = { left: 0, center: 0, right: 0 };
      for (const b of biases) {
        if (b < -0.5) spread.left++;
        else if (b > 0.5) spread.right++;
        else spread.center++;
      }

      // Use top shared themes as key
      const allThemes = unique.flatMap(a => a.themes || []);
      const themeCounts = new Map<string, number>();
      for (const t of allThemes) themeCounts.set(t, (themeCounts.get(t) || 0) + 1);
      const topThemes = [...themeCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([t]) => t);

      allStories.push({
        title: bestTitle,
        theme_key: topThemes.join(", "),
        articles: unique.map(a => {
          const src = a.sources as unknown as { id: number; name: string; bias_score: number; factuality_score: number };
          const bl = biasLabel(src.bias_score);
          return {
            id: a.id,
            url: a.url,
            source_name: src.name,
            bias_score: src.bias_score,
            bias_label: bl.label,
            bias_color: bl.color,
            tone_score: a.tone_score,
            published_at: a.published_at,
          };
        }),
        source_count: unique.length,
        avg_bias: Math.round(avgBias * 100) / 100,
        bias_spread: spread,
        published_at: day,
      });
    }
  }

  // Sort by number of sources (most covered stories first)
  allStories.sort((a, b) => b.source_count - a.source_count);

  // Paginate
  const total = allStories.length;
  const offset = (page - 1) * limit;
  const paginated = allStories.slice(offset, offset + limit);

  return NextResponse.json({
    stories: paginated,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  });
}
