/**
 * evaluate-clustering.js
 * Evaluates the story clustering model on real Supabase data.
 * 
 * Metrics computed:
 *  1. Cluster count & size distribution
 *  2. Intra-cluster Jaccard cohesion (how similar articles within a cluster are)
 *  3. Inter-cluster separation (how different clusters are from each other)
 *  4. Silhouette-like score (cohesion vs separation)
 *  5. Source diversity per cluster
 *  6. Singleton ratio (articles that couldn't be grouped)
 *  7. Coverage (% of articles that ended up in multi-source stories)
 *  8. Theme consistency
 */

const { createClient } = require("@supabase/supabase-js");

const SUPABASE_URL = "https://keqvqgelphkslumzrcki.supabase.co";
const SUPABASE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtlcXZxZ2VscGhrc2x1bXpyY2tpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE3OTc2NTAsImV4cCI6MjA4NzM3MzY1MH0.crR5x-F9g-6Su6kdkKEU32aG8vw9OirKigN97eaRGuI";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

let THEME_WEIGHT = 0.7;
let URL_WEIGHT = 0.3;

/* ---------- Duplicate functions from route.ts ---------- */

const NOISE_THEMES = new Set([
  "TAX_FNCACT", "TAX_FNCACT_MAN", "TAX_ECON_PRICE",
  "CRISISLEX_T11_UPDATESSYMPATHY",
]);

function normalizeTheme(theme) {
  const cleaned = String(theme || "")
    .toUpperCase()
    .replace(/^(TAX_|WB_\d+_|CRISISLEX_\w+_|EPU_\w+_|UNGP_|ECON_|GEN_|SOC_|ENV_)/, "")
    .replace(/[^A-Z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");

  if (!cleaned || NOISE_THEMES.has(cleaned)) return "";

  const parts = cleaned.split("_").filter(Boolean);
  const hasAny = (tokens) => tokens.some((t) => parts.includes(t));

  if (hasAny(["KILL", "ATTACK", "BOMB", "BLAST", "SHOOT", "ASSAULT", "TERROR"])) return "VIOLENCE";
  if (hasAny(["SANCTIONS", "SANCTION", "EMBARGO", "TARIFF"])) return "SANCTIONS";
  if (hasAny(["DIPLOMACY", "NEGOTIATION", "NEGOTIATIONS", "MEDIATION", "PEACE"])) return "DIPLOMACY";
  if (hasAny(["ELECTION", "ELECTIONS", "VOTE", "VOTING", "CAMPAIGN"])) return "ELECTIONS";

  if (parts.includes("ARMEDCONFLICT") || parts.includes("WAR")) return "CONFLICT";
  if (hasAny(["INFLATION", "GDP", "RECESSION"])) return "ECONOMY";

  return cleaned;
}

function normalizeThemeList(themes) {
  return [...new Set((themes || []).map(normalizeTheme).filter(Boolean))];
}

async function loadNormalizedThemesFromView(supabaseClient, articleIds) {
  const out = new Map();
  if (!articleIds.length) return out;

  const configured = process.env.THEME_NORMALIZATION_VIEW;
  const candidates = [
    configured,
    "articles_normalized",
    "article_themes_normalized",
    "normalized_themes",
    "theme_normalization",
    "v_normalized_themes",
    "v_article_themes",
  ].filter(Boolean);

  for (const viewName of candidates) {
    let data = null;
    for (const idColumn of ["article_id", "id"]) {
      const res = await supabaseClient
        .from(viewName)
        .select("*")
        .in(idColumn, articleIds);
      if (!res.error && res.data && res.data.length > 0) {
        data = res.data;
        break;
      }
    }

    if (!data || data.length === 0) continue;

    const sample = data[0] || {};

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
      for (const row of data) {
        const articleId = row.article_id;
        const value = row[themeColumn];
        if (typeof articleId !== "number" || typeof value !== "string") continue;
        if (!out.has(articleId)) out.set(articleId, []);
        out.get(articleId).push(value);
      }
    } else {
      // Shape B: row-per-article e.g. { id, normalized_themes: string[] }
      const idKey = typeof sample.article_id === "number" ? "article_id" : (typeof sample.id === "number" ? "id" : null);
      const listKey = ["normalized_themes", "themes_normalized", "themes", "theme_list"].find(
        (k) => Array.isArray(sample[k])
      );
      if (!idKey || !listKey) continue;

      for (const row of data) {
        const articleId = row[idKey];
        const values = row[listKey];
        if (typeof articleId !== "number" || !Array.isArray(values)) continue;
        out.set(articleId, values.filter((v) => typeof v === "string"));
      }
    }

    for (const [articleId, list] of out.entries()) {
      out.set(articleId, normalizeThemeList(list));
    }

    console.log(`  -> using normalized theme view: ${viewName}`);
    return out;
  }

  return out;
}

function themeOverlap(a, b) {
  if (!a.length || !b.length) return 0;
  const fa = a.filter((t) => !NOISE_THEMES.has(t));
  const fb = b.filter((t) => !NOISE_THEMES.has(t));
  if (!fa.length || !fb.length) return 0;
  const setA = new Set(fa);
  const setB = new Set(fb);
  let intersection = 0;
  for (const t of setA) if (setB.has(t)) intersection++;
  const union = setA.size + setB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

function urlKeywords(url) {
  try {
    const path = new URL(url).pathname.toLowerCase();
    const words = path
      .split(/[-_/.]/)
      .filter((w) => w.length > 3 && !/^\d+$/.test(w));
    const stop = new Set([
      "html", "article", "news", "story", "index", "page",
      "http", "https", "www", "com", "amp", "live", "latest", "video",
    ]);
    return new Set(words.filter((w) => !stop.has(w)));
  } catch {
    return new Set();
  }
}

function keywordOverlap(a, b) {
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

function tokenizeEventText(text) {
  const parts = String(text || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 4 && !/^\d+$/.test(p) && !EVENT_TOKEN_STOP.has(p));
  return new Set(parts);
}

function eventTokens(url, themes) {
  const out = new Set();
  for (const token of tokenizeEventText(extractTitleFromUrl(url))) out.add(token);
  for (const token of urlKeywords(url)) out.add(token);
  return out;
}

function sharedTokenCount(a, b) {
  if (a.size === 0 || b.size === 0) return 0;
  let common = 0;
  for (const t of a) if (b.has(t)) common++;
  return common;
}

function extractTitleFromUrl(url) {
  try {
    const path = new URL(url).pathname;
    const segments = path.split("/").filter(Boolean);
    const last = segments[segments.length - 1] || "";
    const cleaned = last
      .replace(/\.html?$|\.php$|\.aspx?$|\.htm$/i, "")
      .replace(/[-_]/g, " ")
      .replace(/\b[a-f0-9]{8,}\b/gi, "")
      .replace(/\b\d{5,}\b/g, "")
      .replace(/\s+/g, " ")
      .trim();
    return cleaned.length > 10 ? cleaned : url;
  } catch {
    return url;
  }
}

function combinedScore(artA, artB) {
  const tOverlap = themeOverlap(artA.themes || [], artB.themes || []);
  const kwA = urlKeywords(artA.url);
  const kwB = urlKeywords(artB.url);
  const kwOverlap = keywordOverlap(kwA, kwB);

  const hasThemeEvidence = tOverlap >= 0.08;
  const hasStrongUrlEvidence = kwOverlap >= 0.75;
  if (!hasThemeEvidence && !hasStrongUrlEvidence) return 0;

  return tOverlap * THEME_WEIGHT + kwOverlap * URL_WEIGHT;
}

/* ---------- Clustering (same as route.ts) ---------- */

function clusterArticles(articles, threshold = 0.25) {
  const byDay = new Map();
  for (const art of articles) {
    const day = art.published_at ? art.published_at.slice(0, 10) : "unknown";
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(art);
  }

  const allClusters = [];
  const singletons = [];
  const minMemberScore = threshold >= 0.3 ? 0.22 : 0.16;
  const avgMemberScore = threshold >= 0.3 ? 0.30 : 0.22;
  const minEventSharedTokens = 2;
  const minEventOverlap = threshold >= 0.3 ? 0.30 : 0.25;

  for (const [day, dayArticles] of byDay) {
    const assigned = new Set();
    const keywordCache = new Map();
    const eventTokenCache = new Map();
    const getKeywords = (article) => {
      if (keywordCache.has(article.id)) return keywordCache.get(article.id);
      const kws = urlKeywords(article.url);
      keywordCache.set(article.id, kws);
      return kws;
    };
    const getEventTokens = (article) => {
      if (eventTokenCache.has(article.id)) return eventTokenCache.get(article.id);
      const tokens = eventTokens(article.url, article.themes || []);
      eventTokenCache.set(article.id, tokens);
      return tokens;
    };

    for (let i = 0; i < dayArticles.length; i++) {
      if (assigned.has(i)) continue;
      const clusterIndices = [i];
      const clusterSources = new Set([dayArticles[i].source_id]);
      assigned.add(i);

      let expanded = true;
      while (expanded) {
        expanded = false;

        for (let j = i + 1; j < dayArticles.length; j++) {
          if (assigned.has(j)) continue;
          if (clusterSources.has(dayArticles[j].source_id)) continue;

          const candidate = dayArticles[j];
          let minScore = Number.POSITIVE_INFINITY;
          let scoreSum = 0;
          let bestScore = 0;
          let minEventShared = Number.POSITIVE_INFINITY;
          let eventOverlapSum = 0;
          for (const memberIdx of clusterIndices) {
            const member = dayArticles[memberIdx];
            const score = combinedScore(
              { ...member, keywords: getKeywords(member) },
              { ...candidate, keywords: getKeywords(candidate) }
            );
            if (score < minScore) minScore = score;
            scoreSum += score;
            if (score > bestScore) bestScore = score;

            const memberEventTokens = getEventTokens(member);
            const candidateEventTokens = getEventTokens(candidate);
            const shared = sharedTokenCount(memberEventTokens, candidateEventTokens);
            if (shared < minEventShared) minEventShared = shared;
            eventOverlapSum += keywordOverlap(memberEventTokens, candidateEventTokens);
          }
          const avgScore = scoreSum / clusterIndices.length;
          const avgEventOverlap = eventOverlapSum / clusterIndices.length;

          const passesCliqueRule = minScore >= threshold;
          const passesEventRule = minEventShared >= minEventSharedTokens || avgEventOverlap >= minEventOverlap;
          const isConsistentWithCluster = minScore >= minMemberScore && avgScore >= avgMemberScore;
          if (bestScore >= threshold && passesCliqueRule && passesEventRule && isConsistentWithCluster) {
            clusterIndices.push(j);
            clusterSources.add(candidate.source_id);
            assigned.add(j);
            expanded = true;
          }
        }
      }

      const cluster = clusterIndices.map((idx) => dayArticles[idx]);

      // Deduplicate by source
      const seenSrc = new Set();
      const unique = cluster.filter((a) => {
        if (seenSrc.has(a.source_id)) return false;
        seenSrc.add(a.source_id);
        return true;
      });

      if (unique.length >= 2) {
        allClusters.push({ day, articles: unique });
      } else {
        singletons.push(...unique);
      }
    }
  }
  return { clusters: allClusters, singletons };
}

/* ---------- Evaluation metrics ---------- */

function intraCohesion(cluster) {
  const arts = cluster.articles;
  if (arts.length < 2) return 1;
  let sum = 0, count = 0;
  for (let i = 0; i < arts.length; i++) {
    for (let j = i + 1; j < arts.length; j++) {
      sum += combinedScore(arts[i], arts[j]);
      count++;
    }
  }
  return count > 0 ? sum / count : 0;
}

function interSeparation(clusters) {
  if (clusters.length < 2) return 1;
  let sum = 0, count = 0;
  for (let i = 0; i < Math.min(clusters.length, 50); i++) {
    for (let j = i + 1; j < Math.min(clusters.length, 50); j++) {
      // Compare representative articles (first from each cluster)
      const a = clusters[i].articles[0];
      const b = clusters[j].articles[0];
      sum += combinedScore(a, b);
      count++;
    }
  }
  return count > 0 ? sum / count : 0;
}

function sourceDiversity(cluster) {
  const sources = new Set(cluster.articles.map((a) => a.source_id));
  return sources.size;
}

function themeConsistency(cluster) {
  // What fraction of themes are shared by at least 2 articles?
  const arts = cluster.articles;
  if (arts.length < 2) return 1;
  const allThemes = arts.flatMap((a) => (a.themes || []).filter((t) => !NOISE_THEMES.has(t)));
  const counts = new Map();
  for (const t of allThemes) counts.set(t, (counts.get(t) || 0) + 1);
  const uniqueThemes = counts.size;
  const sharedThemes = [...counts.values()].filter((c) => c >= 2).length;
  return uniqueThemes > 0 ? sharedThemes / uniqueThemes : 0;
}

function biasDiversity(cluster, sourceMap) {
  const biases = cluster.articles.map(
    (a) => sourceMap.get(a.source_id)?.bias_score ?? 0
  );
  if (biases.length < 2) return 0;
  const min = Math.min(...biases);
  const max = Math.max(...biases);
  return max - min; // bias range (0 = all same, 6 = full spectrum)
}

/* ---------- Main ---------- */

async function main() {
  console.log("=".repeat(60));
  console.log("  NEWSLENS STORY CLUSTERING — MODEL EVALUATION");
  console.log("=".repeat(60));
  console.log();

  // Fetch data
  console.log("Fetching articles from Supabase...");
  const { data: batch1, error: e1 } = await supabase
    .from("articles")
    .select("id, url, published_at, tone_score, themes, source_id, country_code")
    .order("id", { ascending: false })
    .range(0, 99);
  if (e1) { console.error("Error:", e1.message); return; }

  const { data: batch2, error: e2 } = await supabase
    .from("articles")
    .select("id, url, published_at, tone_score, themes, source_id, country_code")
    .order("id", { ascending: false })
    .range(100, 199);
  if (e2) { console.error("Error:", e2.message); return; }

  const rawArticles = [...(batch1 || []), ...(batch2 || [])];

  console.log(`  → ${rawArticles.length} articles fetched`);

  // Use only themes from the articles table (no normalized view).
  THEME_WEIGHT = parseFloat(process.env.STORY_CLUSTER_THEME_WEIGHT || "0.70");
  URL_WEIGHT = Math.max(0, 1 - THEME_WEIGHT);

  const sourceIds = [...new Set(rawArticles.map((a) => a.source_id))];
  const { data: sourcesData } = await supabase
    .from("sources")
    .select("id, name, bias_score, factuality_score")
    .in("id", sourceIds)
    .not("bias_score", "is", null);

  const sourceMap = new Map();
  for (const s of sourcesData || []) sourceMap.set(s.id, s);

  const articles = rawArticles
    .filter((a) => sourceMap.has(a.source_id))
    .map((a) => ({
      ...a,
      themes: normalizeThemeList(Array.isArray(a.themes) ? a.themes : []),
    }));
  console.log(`  → ${articles.length} articles with known sources`);
  console.log(`  → ${sourceMap.size} unique sources`);

  // Count days
  const days = new Set(articles.map((a) => (a.published_at || "").slice(0, 10)));
  console.log(`  → ${days.size} distinct days`);
  console.log();

  // Run clustering with different thresholds
  const thresholds = [0.15, 0.20, 0.25, 0.30, 0.35, 0.40];

  console.log("-".repeat(60));
  console.log("  THRESHOLD SWEEP");
  console.log("-".repeat(60));
  console.log(
    "Thresh | Clusters | Singletons | Coverage | Avg Size | Cohesion | Separation | Silhouette"
  );
  console.log("-".repeat(95));

  let bestSilhouette = -1;
  let bestThreshold = 0.25;
  const results = [];

  for (const t of thresholds) {
    const { clusters, singletons } = clusterArticles(articles, t);
    const totalInClusters = clusters.reduce((s, c) => s + c.articles.length, 0);
    const coverage = articles.length > 0 ? totalInClusters / articles.length : 0;
    const avgSize =
      clusters.length > 0
        ? totalInClusters / clusters.length
        : 0;

    const cohesions = clusters.map(intraCohesion);
    const avgCohesion =
      cohesions.length > 0
        ? cohesions.reduce((s, c) => s + c, 0) / cohesions.length
        : 0;

    const avgSep = interSeparation(clusters);

    // Silhouette-like: (cohesion - separation) / max(cohesion, separation)
    const silhouette =
      Math.max(avgCohesion, avgSep) > 0
        ? (avgCohesion - avgSep) / Math.max(avgCohesion, avgSep)
        : 0;

    console.log(
      `  ${t.toFixed(2)}  |   ${String(clusters.length).padStart(4)}   |    ${String(singletons.length).padStart(5)}   |  ${(coverage * 100).toFixed(1).padStart(5)}%  |   ${avgSize.toFixed(1).padStart(4)}   |  ${avgCohesion.toFixed(3).padStart(5)}   |   ${avgSep.toFixed(4).padStart(6)}   |   ${silhouette.toFixed(3).padStart(5)}`
    );

    results.push({ t, clusters, singletons, coverage, avgSize, avgCohesion, avgSep, silhouette });
    if (silhouette > bestSilhouette) {
      bestSilhouette = silhouette;
      bestThreshold = t;
    }
  }

  console.log("-".repeat(95));
  console.log(`  Best threshold: ${bestThreshold} (silhouette: ${bestSilhouette.toFixed(3)})`);
  console.log();

  // Detailed analysis at configured threshold (default 0.35)
  const CURRENT_THRESHOLD = parseFloat(process.env.STORY_CLUSTER_THRESHOLD_NORMALIZED || "0.40");
  const current = results.find((r) => r.t === CURRENT_THRESHOLD) || results.find((r) => r.t === 0.35) || results[0];
  const { clusters, singletons } = current;

  console.log("=".repeat(60));
  console.log(`  DETAILED ANALYSIS (threshold = ${current.t.toFixed(2)})`);
  console.log("=".repeat(60));
  console.log();

  // 1. Cluster size distribution
  const sizes = clusters.map((c) => c.articles.length);
  const sizeHist = {};
  for (const s of sizes) sizeHist[s] = (sizeHist[s] || 0) + 1;
  console.log("1. CLUSTER SIZE DISTRIBUTION");
  for (const [size, count] of Object.entries(sizeHist).sort((a, b) => +a[0] - +b[0])) {
    const bar = "█".repeat(Math.min(count, 50));
    console.log(`   ${size} articles: ${String(count).padStart(4)} clusters ${bar}`);
  }
  console.log();

  // 2. Source diversity
  const srcDivs = clusters.map(sourceDiversity);
  const avgSrcDiv = srcDivs.reduce((s, d) => s + d, 0) / srcDivs.length;
  console.log("2. SOURCE DIVERSITY");
  console.log(`   Avg sources/cluster: ${avgSrcDiv.toFixed(2)}`);
  console.log(`   Max sources in one cluster: ${Math.max(...srcDivs)}`);
  console.log();

  // 3. Theme consistency
  const tcs = clusters.map(themeConsistency);
  const avgTC = tcs.reduce((s, d) => s + d, 0) / tcs.length;
  console.log("3. THEME CONSISTENCY (shared themes ratio)");
  console.log(`   Avg: ${(avgTC * 100).toFixed(1)}%`);
  console.log(`   Min: ${(Math.min(...tcs) * 100).toFixed(1)}%`);
  console.log(`   Max: ${(Math.max(...tcs) * 100).toFixed(1)}%`);
  console.log();

  // 4. Bias diversity
  const biasRanges = clusters.map((c) => biasDiversity(c, sourceMap));
  const avgBiasRange = biasRanges.reduce((s, d) => s + d, 0) / biasRanges.length;
  const storiesWithSpread = biasRanges.filter((r) => r >= 1).length;
  console.log("4. BIAS PERSPECTIVE DIVERSITY");
  console.log(`   Avg bias range: ${avgBiasRange.toFixed(2)} (0=same, 6=full spectrum)`);
  console.log(`   Stories with diverse perspectives (range≥1): ${storiesWithSpread}/${clusters.length} (${((storiesWithSpread / clusters.length) * 100).toFixed(1)}%)`);
  console.log();

  // 5. Intra-cluster cohesion distribution
  const cohesions = clusters.map(intraCohesion);
  const highCohesion = cohesions.filter((c) => c >= 0.3).length;
  const medCohesion = cohesions.filter((c) => c >= 0.15 && c < 0.3).length;
  const lowCohesion = cohesions.filter((c) => c < 0.15).length;
  console.log("5. INTRA-CLUSTER COHESION DISTRIBUTION");
  console.log(`   High (≥0.30): ${highCohesion} (${((highCohesion / clusters.length) * 100).toFixed(1)}%)`);
  console.log(`   Medium (0.15-0.30): ${medCohesion} (${((medCohesion / clusters.length) * 100).toFixed(1)}%)`);
  console.log(`   Low (<0.15): ${lowCohesion} (${((lowCohesion / clusters.length) * 100).toFixed(1)}%)`);
  console.log();

  // 6. Coverage stats
  const totalInClusters = clusters.reduce((s, c) => s + c.articles.length, 0);
  console.log("6. COVERAGE STATISTICS");
  console.log(`   Total articles: ${articles.length}`);
  console.log(`   In clusters: ${totalInClusters} (${((totalInClusters / articles.length) * 100).toFixed(1)}%)`);
  console.log(`   Singletons: ${singletons.length} (${((singletons.length / articles.length) * 100).toFixed(1)}%)`);
  console.log(`   Total stories formed: ${clusters.length}`);
  console.log();

  // 7. Top 5 best clusters (by cohesion * size)
  const ranked = clusters
    .map((c, i) => ({
      idx: i,
      cohesion: cohesions[i],
      size: c.articles.length,
      score: cohesions[i] * Math.log2(c.articles.length + 1),
      sources: [...new Set(c.articles.map((a) => sourceMap.get(a.source_id)?.name || "?"))],
      themes: c.articles[0]?.themes?.filter((t) => !NOISE_THEMES.has(t)).slice(0, 3) || [],
    }))
    .sort((a, b) => b.score - a.score);

  console.log("7. TOP 5 BEST CLUSTERS (cohesion × diversity)");
  for (const r of ranked.slice(0, 5)) {
    console.log(`   Cluster #${r.idx + 1}: ${r.size} articles, cohesion=${r.cohesion.toFixed(3)}`);
    console.log(`     Sources: ${r.sources.join(", ")}`);
    console.log(`     Themes: ${r.themes.join(", ")}`);
    console.log();
  }

  // 8. Summary scorecard
  console.log("=".repeat(60));
  console.log("  FINAL SCORECARD");
  console.log("=".repeat(60));
  const avgCohesion = cohesions.reduce((s, c) => s + c, 0) / cohesions.length;
  const separation = interSeparation(clusters);
  const silhouette =
    Math.max(avgCohesion, separation) > 0
      ? (avgCohesion - separation) / Math.max(avgCohesion, separation)
      : 0;
  const coveragePct = (totalInClusters / articles.length) * 100;

  console.log(`   Intra-cluster cohesion:     ${avgCohesion.toFixed(3)}`);
  console.log(`   Inter-cluster separation:   ${separation.toFixed(4)}`);
  console.log(`   Silhouette score:           ${silhouette.toFixed(3)}`);
  console.log(`   Coverage:                   ${coveragePct.toFixed(1)}%`);
  console.log(`   Avg source diversity:       ${avgSrcDiv.toFixed(2)} sources/story`);
  console.log(`   Theme consistency:          ${(avgTC * 100).toFixed(1)}%`);
  console.log(`   Bias perspective diversity: ${avgBiasRange.toFixed(2)}/6`);
  console.log();

  // Grade
  let grade = "F";
  if (silhouette >= 0.7 && coveragePct >= 30) grade = "A";
  else if (silhouette >= 0.5 && coveragePct >= 20) grade = "B";
  else if (silhouette >= 0.3 && coveragePct >= 10) grade = "C";
  else if (silhouette >= 0.1) grade = "D";

  console.log(`   OVERALL GRADE: ${grade}`);
  console.log("=".repeat(60));
}

main().catch(console.error);
