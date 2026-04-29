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
  const noise = new Set(["TAX_FNCACT", "TAX_FNCACT_MAN", "TAX_ECON_PRICE", "CRISISLEX_T11_UPDATESSYMPATHY", "GENERAL", "OTHER"]);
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
    const stop = new Set(["html", "article", "news", "story", "index", "page", "http", "https", "www", "com", "amp", "live", "latest", "video"]);
    return new Set(words.filter(w => !stop.has(w)));
  } catch { return new Set(); }
}

function keywordOverlap(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let common = 0;
  for (const w of a) if (b.has(w)) common++;
  return common / Math.min(a.size, b.size);
}

const EVENT_TOKEN_STOP = new Set([
  "about", "after", "against", "before", "breaking", "comment", "exclusive", "feature",
  "first", "from", "into", "live", "latest", "media", "news", "opinion", "report",
  "reports", "says", "story", "today", "update", "video", "with", "world",
  "http", "https", "www", "com", "article", "articles", "nation", "international",
]);

function tokenizeEventText(text: string): Set<string> {
  const parts = text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 4 && !/^\d+$/.test(p) && !EVENT_TOKEN_STOP.has(p));
  return new Set(parts);
}

function eventTokens(url: string, themes: string[]): Set<string> {
  const out = new Set<string>();

  for (const token of tokenizeEventText(extractTitle(url))) out.add(token);
  for (const token of urlKeywords(url)) out.add(token);

  return out;
}

function sharedTokenCount(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let common = 0;
  for (const t of a) if (b.has(t)) common++;
  return common;
}

function combinedScore(
  themesA: string[],
  themesB: string[],
  keywordsA: Set<string>,
  keywordsB: Set<string>,
  themeWeight: number,
  urlWeight: number,
): number {
  const overlap = themeOverlap(themesA, themesB);
  const kwOverlap = keywordOverlap(keywordsA, keywordsB);

  // Guard against weak links: cluster only when we have some theme support
  // or very strong URL evidence.
  const hasThemeEvidence = overlap >= 0.08;
  const hasStrongUrlEvidence = kwOverlap >= 0.75;
  if (!hasThemeEvidence && !hasStrongUrlEvidence) return 0;

  return overlap * themeWeight + kwOverlap * urlWeight;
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

interface ClusterDebugPair {
  a_id: number;
  b_id: number;
  a_source: string;
  b_source: string;
  score: number;
  theme_overlap: number;
  url_overlap: number;
  shared_event_tokens: number;
  shared_event_token_sample: string[];
}

interface ClusterDebugItem {
  day: string;
  title: string;
  article_ids: number[];
  article_urls: string[];
  min_pair_score: number;
  avg_pair_score: number;
  min_shared_event_tokens: number;
  avg_event_overlap: number;
  pairs: ClusterDebugPair[];
}

const RAW_NOISE_THEMES = new Set([
  "TAX_FNCACT",
  "TAX_FNCACT_MAN",
  "TAX_ECON_PRICE",
  "CRISISLEX_T11_UPDATESSYMPATHY",
]);

function normalizeTheme(theme: string): string {
  const cleaned = theme
    .toUpperCase()
    .replace(/^(TAX_|WB_\d+_|CRISISLEX_\w+_|EPU_\w+_|UNGP_|ECON_|GEN_|SOC_|ENV_)/, "")
    .replace(/[^A-Z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");

  if (!cleaned || RAW_NOISE_THEMES.has(cleaned)) return "";

  const parts = cleaned.split("_").filter(Boolean);
  const hasAny = (tokens: string[]) => tokens.some((t) => parts.includes(t));

  // Keep canonical merges narrow to avoid over-clustering.
  if (hasAny(["KILL", "ATTACK", "BOMB", "BLAST", "SHOOT", "ASSAULT", "TERROR"])) return "VIOLENCE";
  if (hasAny(["SANCTIONS", "SANCTION", "EMBARGO", "TARIFF"])) return "SANCTIONS";
  if (hasAny(["DIPLOMACY", "NEGOTIATION", "NEGOTIATIONS", "MEDIATION", "PEACE"])) return "DIPLOMACY";
  if (hasAny(["ELECTION", "ELECTIONS", "VOTE", "VOTING", "CAMPAIGN"])) return "ELECTIONS";

  // Conservative merges: only strong conflict/economy markers.
  if (parts.includes("ARMEDCONFLICT") || parts.includes("WAR")) return "CONFLICT";
  if (hasAny(["INFLATION", "GDP", "RECESSION"])) return "ECONOMY";

  return cleaned;
}

function normalizeThemeList(themes: string[]): string[] {
  const mapped = themes.map(normalizeTheme).filter(Boolean);
  return [...new Set(mapped)];
}

async function loadNormalizedThemesFromView(
  supabase: Awaited<ReturnType<typeof createClient>>,
  articleIds: number[]
): Promise<{ map: Map<number, string[]>; usedView: boolean }> {
  const out = new Map<number, string[]>();
  if (articleIds.length === 0) return { map: out, usedView: false };

  const configured = process.env.THEME_NORMALIZATION_VIEW;
  const candidates = [
    configured,
    "articles_normalized",
    "article_themes_normalized",
    "normalized_themes",
    "theme_normalization",
    "v_normalized_themes",
    "v_article_themes",
  ].filter((v): v is string => Boolean(v));

  for (const viewName of candidates) {
    let data: Array<Record<string, unknown>> | null = null;
    for (const idColumn of ["article_id", "id"]) {
      const res = await supabase
        .from(viewName)
        .select("*")
        .in(idColumn, articleIds);
      if (!res.error && res.data && res.data.length > 0) {
        data = res.data as Array<Record<string, unknown>>;
        break;
      }
    }

    if (!data || data.length === 0) continue;

    const sample = data[0] as Record<string, unknown>;

    // Shape A: row-per-theme e.g. { article_id, normalized_theme }
    const themeColumn = [
      "normalized_theme",
      "theme_normalized",
      "canonical_theme",
      "theme_clean",
      "normalized",
      "theme",
    ].find((k) => typeof sample[k] === "string");

    if (themeColumn) {
      for (const row of data as Array<Record<string, unknown>>) {
        const articleId = row.article_id;
        const value = row[themeColumn];
        if (typeof articleId !== "number" || typeof value !== "string") continue;
        if (!out.has(articleId)) out.set(articleId, []);
        out.get(articleId)!.push(value);
      }
    } else {
      // Shape B: row-per-article e.g. { id, normalized_themes: string[] }
      const idKey = typeof sample.article_id === "number" ? "article_id" : (typeof sample.id === "number" ? "id" : null);
      const listKey = ["normalized_themes", "themes_normalized", "themes", "theme_list"].find(
        (k) => Array.isArray(sample[k])
      );
      if (!idKey || !listKey) continue;

      for (const row of data as Array<Record<string, unknown>>) {
        const articleId = row[idKey];
        const values = row[listKey];
        if (typeof articleId !== "number" || !Array.isArray(values)) continue;
        const asStrings = values.filter((v): v is string => typeof v === "string");
        out.set(articleId, asStrings);
      }
    }

    for (const [articleId, list] of out.entries()) {
      out.set(articleId, normalizeThemeList(list));
    }

    console.info(`[stories] using normalized theme view: ${viewName}`);
    return { map: out, usedView: true };
  }

  return { map: out, usedView: false };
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
  const includeDebug = ["1", "true", "yes"].includes((searchParams.get("debug") || "").toLowerCase());

  // Step 1: Fetch recent articles (no join — faster)
  const batchSize = 120;
  const { data: rawArticles, error: artErr } = await supabase
    .from("articles")
    .select("id, url, published_at, tone_score, themes, source_id, country_code")
    .order("id", { ascending: false })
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

  // Step 3: Combine articles with sources (use themes from articles table only)
  const normalizedUsedView = false;
  const articles = rawArticles
    .filter(a => sourceMap.has(a.source_id))
    .map(a => ({
      ...a,
      themes: normalizeThemeList(Array.isArray(a.themes) ? a.themes : []),
      sources: sourceMap.get(a.source_id)!,
    }));

  // Group articles by day first
  const byDay = new Map<string, typeof articles>();
  for (const art of articles) {
    const day = art.published_at ? art.published_at.slice(0, 10) : "unknown";
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day)!.push(art);
  }

  // Cluster articles within each day using theme overlap
  const thresholdParam = parseFloat(searchParams.get("threshold") || "");
  const THRESHOLD = Number.isFinite(thresholdParam) && thresholdParam > 0
    ? thresholdParam
    : normalizedUsedView
      ? parseFloat(process.env.STORY_CLUSTER_THRESHOLD_NORMALIZED || "0.35")
      : parseFloat(process.env.STORY_CLUSTER_THRESHOLD || "0.25");
  const THEME_WEIGHT = normalizedUsedView
    ? parseFloat(process.env.STORY_CLUSTER_THEME_WEIGHT_NORMALIZED || "0.55")
    : parseFloat(process.env.STORY_CLUSTER_THEME_WEIGHT || "0.70");
  const URL_WEIGHT = Math.max(0, 1 - THEME_WEIGHT);
  const MIN_MEMBER_SCORE = normalizedUsedView
    ? parseFloat(process.env.STORY_CLUSTER_MIN_MEMBER_SCORE_NORMALIZED || "0.22")
    : parseFloat(process.env.STORY_CLUSTER_MIN_MEMBER_SCORE || "0.16");
  const AVG_MEMBER_SCORE = normalizedUsedView
    ? parseFloat(process.env.STORY_CLUSTER_AVG_MEMBER_SCORE_NORMALIZED || "0.30")
    : parseFloat(process.env.STORY_CLUSTER_AVG_MEMBER_SCORE || "0.22");
  const MIN_EVENT_SHARED_TOKENS = normalizedUsedView
    ? parseFloat(process.env.STORY_CLUSTER_MIN_EVENT_SHARED_TOKENS_NORMALIZED || "2")
    : parseFloat(process.env.STORY_CLUSTER_MIN_EVENT_SHARED_TOKENS || "2");
  const MIN_EVENT_OVERLAP = normalizedUsedView
    ? parseFloat(process.env.STORY_CLUSTER_MIN_EVENT_OVERLAP_NORMALIZED || "0.30")
    : parseFloat(process.env.STORY_CLUSTER_MIN_EVENT_OVERLAP || "0.25");
  const allStories: Story[] = [];
  const debugClusters: ClusterDebugItem[] = [];

  for (const [day, dayArticles] of byDay) {
    const assigned = new Set<number>();
    const clusters: (typeof articles)[] = [];
    const keywordCache = new Map<number, Set<string>>();
    const eventTokenCache = new Map<number, Set<string>>();

    const getKeywords = (article: (typeof dayArticles)[number]): Set<string> => {
      const cached = keywordCache.get(article.id);
      if (cached) return cached;
      const kws = urlKeywords(article.url);
      keywordCache.set(article.id, kws);
      return kws;
    };

    const getEventTokens = (article: (typeof dayArticles)[number]): Set<string> => {
      const cached = eventTokenCache.get(article.id);
      if (cached) return cached;
      const tokens = eventTokens(article.url, article.themes || []);
      eventTokenCache.set(article.id, tokens);
      return tokens;
    };

    for (let i = 0; i < dayArticles.length; i++) {
      if (assigned.has(i)) continue;
      const clusterIndices = [i];
      const clusterSources = new Set<number>([dayArticles[i].source_id]);
      assigned.add(i);

      let expanded = true;
      while (expanded) {
        expanded = false;

        for (let j = i + 1; j < dayArticles.length; j++) {
          if (assigned.has(j)) continue;
          if (clusterSources.has(dayArticles[j].source_id)) continue;

          const candidate = dayArticles[j];
          const candidateKeywords = getKeywords(candidate);
          const candidateThemes = candidate.themes || [];
          const candidateEventTokens = getEventTokens(candidate);

          let minScore = Number.POSITIVE_INFINITY;
          let scoreSum = 0;
          let bestScore = 0;
          let minEventShared = Number.POSITIVE_INFINITY;
          let eventOverlapSum = 0;
          for (const memberIdx of clusterIndices) {
            const member = dayArticles[memberIdx];
            const score = combinedScore(
              member.themes || [],
              candidateThemes,
              getKeywords(member),
              candidateKeywords,
              THEME_WEIGHT,
              URL_WEIGHT,
            );
            if (score < minScore) minScore = score;
            scoreSum += score;
            if (score > bestScore) bestScore = score;

            const memberEventTokens = getEventTokens(member);
            const shared = sharedTokenCount(memberEventTokens, candidateEventTokens);
            if (shared < minEventShared) minEventShared = shared;
            eventOverlapSum += keywordOverlap(memberEventTokens, candidateEventTokens);
          }
          const avgScore = scoreSum / clusterIndices.length;
          const avgEventOverlap = eventOverlapSum / clusterIndices.length;

          const passesCliqueRule = minScore >= THRESHOLD;
          const passesEventRule = minEventShared >= MIN_EVENT_SHARED_TOKENS || avgEventOverlap >= MIN_EVENT_OVERLAP;
          const isConsistentWithCluster = minScore >= MIN_MEMBER_SCORE && avgScore >= AVG_MEMBER_SCORE;
          if (bestScore >= THRESHOLD && passesCliqueRule && passesEventRule && isConsistentWithCluster) {
            clusterIndices.push(j);
            clusterSources.add(candidate.source_id);
            assigned.add(j);
            expanded = true;
          }
        }
      }

      const cluster = clusterIndices.map((idx) => dayArticles[idx]);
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

      if (includeDebug) {
        const pairs: ClusterDebugPair[] = [];
        let minPairScore = Number.POSITIVE_INFINITY;
        let pairScoreSum = 0;
        let minSharedEventTokens = Number.POSITIVE_INFINITY;
        let pairEventOverlapSum = 0;
        let pairCount = 0;

        for (let m = 0; m < unique.length; m++) {
          for (let n = m + 1; n < unique.length; n++) {
            const a = unique[m];
            const b = unique[n];
            const aKeywords = getKeywords(a);
            const bKeywords = getKeywords(b);
            const aThemes = a.themes || [];
            const bThemes = b.themes || [];
            const aEventTokens = getEventTokens(a);
            const bEventTokens = getEventTokens(b);

            const score = combinedScore(aThemes, bThemes, aKeywords, bKeywords, THEME_WEIGHT, URL_WEIGHT);
            const tOverlap = themeOverlap(aThemes, bThemes);
            const uOverlap = keywordOverlap(aKeywords, bKeywords);
            const evtOverlap = keywordOverlap(aEventTokens, bEventTokens);

            const sharedTokens: string[] = [];
            for (const t of aEventTokens) {
              if (bEventTokens.has(t)) sharedTokens.push(t);
              if (sharedTokens.length >= 8) break;
            }
            const sharedCount = sharedTokenCount(aEventTokens, bEventTokens);

            if (score < minPairScore) minPairScore = score;
            pairScoreSum += score;
            if (sharedCount < minSharedEventTokens) minSharedEventTokens = sharedCount;
            pairEventOverlapSum += evtOverlap;
            pairCount++;

            pairs.push({
              a_id: a.id,
              b_id: b.id,
              a_source: a.sources.name,
              b_source: b.sources.name,
              score: Math.round(score * 1000) / 1000,
              theme_overlap: Math.round(tOverlap * 1000) / 1000,
              url_overlap: Math.round(uOverlap * 1000) / 1000,
              shared_event_tokens: sharedCount,
              shared_event_token_sample: sharedTokens,
            });
          }
        }

        debugClusters.push({
          day,
          title: bestTitle,
          article_ids: unique.map((a) => a.id),
          article_urls: unique.map((a) => a.url),
          min_pair_score: pairCount > 0 ? Math.round(minPairScore * 1000) / 1000 : 0,
          avg_pair_score: pairCount > 0 ? Math.round((pairScoreSum / pairCount) * 1000) / 1000 : 0,
          min_shared_event_tokens: pairCount > 0 ? minSharedEventTokens : 0,
          avg_event_overlap: pairCount > 0 ? Math.round((pairEventOverlapSum / pairCount) * 1000) / 1000 : 0,
          pairs,
        });
      }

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
            factuality_score: src.factuality_score ?? 3,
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
    ...(includeDebug
      ? {
          debug: {
            enabled: true,
            thresholds: {
              threshold: THRESHOLD,
              theme_weight: THEME_WEIGHT,
              url_weight: URL_WEIGHT,
              min_member_score: MIN_MEMBER_SCORE,
              avg_member_score: AVG_MEMBER_SCORE,
              min_event_shared_tokens: MIN_EVENT_SHARED_TOKENS,
              min_event_overlap: MIN_EVENT_OVERLAP,
            },
            clusters: debugClusters,
          },
        }
      : {}),
  });
}
