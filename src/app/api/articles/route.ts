import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { searchParams } = new URL(request.url);

  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");
  const bias = searchParams.get("bias"); // "left", "center", "right", or null for all
  const offset = (page - 1) * limit;

  // Build base query: articles joined with their source's bias info
  let query = supabase
    .from("articles")
    .select(
      `
      id,
      url,
      published_at,
      tone_score,
      positive_score,
      negative_score,
      country_code,
      country_name,
      themes,
      source_id,
      sources!inner (
        id,
        name,
        bias_score,
        factuality_score,
        category
      )
    `,
      { count: "exact" }
    )
    .not("sources.bias_score", "is", null)
    .order("published_at", { ascending: false })
    .range(offset, offset + limit - 1);

  // Filter by bias direction
  if (bias === "left") {
    query = query.lt("sources.bias_score", -0.5);
  } else if (bias === "center") {
    query = query.gte("sources.bias_score", -0.5).lte("sources.bias_score", 0.5);
  } else if (bias === "right") {
    query = query.gt("sources.bias_score", 0.5);
  }

  const { data: articles, error, count } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Transform articles with bias label
  const enriched = (articles || []).map((article) => {
    const source = article.sources as unknown as {
      id: number;
      name: string;
      bias_score: number;
      factuality_score: number;
      category: string;
    };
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
      id: article.id,
      url: article.url,
      published_at: article.published_at,
      tone_score: article.tone_score,
      country_code: article.country_code,
      country_name: article.country_name,
      themes: article.themes?.slice(0, 5) || [],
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

  return NextResponse.json({
    articles: enriched,
    pagination: {
      page,
      limit,
      total: count,
      totalPages: Math.ceil((count || 0) / limit),
    },
  });
}
