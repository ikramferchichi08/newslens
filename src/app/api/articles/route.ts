import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { matchesCountry, normalizeCountryFilter } from "@/lib/country-filter";
import { matchesTone, normalizeToneFilter } from "@/lib/tone-filter";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { searchParams } = new URL(request.url);

  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");
  const bias = searchParams.get("bias"); // "left", "center", "right", or null for all
  const countryFilter = normalizeCountryFilter(searchParams.get("country") || searchParams.get("theme") || "");
  const toneFilter = normalizeToneFilter(searchParams.get("tone") || "");
  const offset = (page - 1) * limit;

  type SourceRow = {
    id: number;
    name: string;
    bias_score: number;
    factuality_score: number;
    category: string;
  };

  let rawArticles: Array<Record<string, unknown>> = [];

  if (bias === "left" || bias === "center" || bias === "right") {
    // Bias-specific queries still need a join for server-side filtering.
    let query = supabase
      .from("articles")
      .select(
        `
        id,
        url,
        published_at,
        tone_score,
        country_code,
        country_name,
        themes,
        persons,
        organizations,
        source_id,
        sources!inner (
          id,
          name,
          bias_score,
          factuality_score,
          category
        )
      `
      )
      .not("sources.bias_score", "is", null)
      .order("id", { ascending: false })
      .range(countryFilter ? 0 : offset, countryFilter ? 499 : offset + limit - 1);

    if (bias === "left") {
      query = query.lt("sources.bias_score", -0.5);
    } else if (bias === "center") {
      query = query.gte("sources.bias_score", -0.5).lte("sources.bias_score", 0.5);
    } else {
      query = query.gt("sources.bias_score", 0.5);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    rawArticles = (data as Array<Record<string, unknown>>) || [];
  } else {
    // Fast path for default feed: fetch articles first, then hydrate sources in a second query.
    const { data: baseArticles, error: articlesError } = await supabase
      .from("articles")
      .select(
        `
        id,
        url,
        published_at,
        tone_score,
        country_code,
        country_name,
        themes,
        persons,
        organizations,
        source_id
      `
      )
      .order("id", { ascending: false })
      .range(countryFilter ? 0 : offset, countryFilter ? 499 : offset + limit - 1);

    if (articlesError) {
      return NextResponse.json({ error: articlesError.message }, { status: 500 });
    }

    const sourceIds = Array.from(
      new Set((baseArticles || []).map((a) => a.source_id).filter((id): id is number => typeof id === "number"))
    );

    const sourceMap = new Map<number, SourceRow>();
    if (sourceIds.length > 0) {
      const { data: sources, error: sourcesError } = await supabase
        .from("sources")
        .select("id, name, bias_score, factuality_score, category")
        .in("id", sourceIds)
        .not("bias_score", "is", null);

      if (sourcesError) {
        return NextResponse.json({ error: sourcesError.message }, { status: 500 });
      }

      for (const source of (sources || []) as SourceRow[]) {
        sourceMap.set(source.id, source);
      }
    }

    rawArticles = (baseArticles || [])
      .map((article) => ({ ...article, sources: sourceMap.get(article.source_id) }))
      .filter((article) => Boolean(article.sources)) as Array<Record<string, unknown>>;
  }

  // Transform articles with bias label
  const enriched = rawArticles.map((article) => {
    const source = article.sources as SourceRow;
    const biasScore = source?.bias_score ?? 0;

    let biasLabel: "Far Left" | "Left" | "Lean Left" | "Center" | "Lean Right" | "Right" | "Far Right";
    let biasColor: string;

    if (biasScore <= -2.5) {
      biasLabel = "Far Left";
      biasColor = "#1D4ED8"; // dark blue
    } else if (biasScore <= -1.5) {
      biasLabel = "Left";
      biasColor = "#3B82F6"; // blue
    } else if (biasScore <= -0.5) {
      biasLabel = "Lean Left";
      biasColor = "#60A5FA"; // light blue
    } else if (biasScore <= 0.5) {
      biasLabel = "Center";
      biasColor = "#6B7280"; // gray
    } else if (biasScore <= 1.5) {
      biasLabel = "Lean Right";
      biasColor = "#F87171"; // light red
    } else if (biasScore <= 2.5) {
      biasLabel = "Right";
      biasColor = "#EF4444"; // red
    } else {
      biasLabel = "Far Right";
      biasColor = "#B91C1C"; // dark red
    }

    return {
      id: article.id as number,
      url: article.url as string,
      published_at: article.published_at as string,
      tone_score: article.tone_score as number,
      country_code: article.country_code as string,
      country_name: article.country_name as string,
      themes: (Array.isArray(article.themes) ? article.themes : []).slice(0, 5),
      source: {
        name: source.name,
        bias_score: biasScore,
        bias_label: biasLabel,
        bias_color: biasColor,
        factuality_score: source.factuality_score,
        category: source.category,
      },
    };
  });

  const filteredByCountry = countryFilter
    ? enriched.filter((article) => matchesCountry({ country_code: article.country_code, country_name: article.country_name }, countryFilter))
    : enriched;

  const filteredByTone = toneFilter
    ? filteredByCountry.filter((article) => matchesTone(article.tone_score, toneFilter))
    : filteredByCountry;

  const paged = countryFilter || toneFilter
    ? filteredByTone.slice(offset, offset + limit)
    : enriched;

  const estimatedTotal = countryFilter || toneFilter
    ? filteredByTone.length
    : offset + paged.length + (paged.length === limit ? 1 : 0);

  return NextResponse.json({
    articles: paged,
    pagination: {
      page,
      limit,
      total: estimatedTotal,
      totalPages: Math.max(1, Math.ceil(estimatedTotal / limit)),
    },
  });
}
