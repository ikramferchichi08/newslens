import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function GET() {
  const supabase = await createClient();

  // Fetch first 5 articles — should match what you see in Supabase dashboard
  const { data: articles, error: articlesError } = await supabase
    .from("articles")
    .select("id, source_id, gkg_record_id, url")
    .order("id", { ascending: true })
    .limit(5);

  // Count total articles
  const { count } = await supabase
    .from("articles")
    .select("*", { count: "exact", head: true });

  // Count total sources
  const { count: sourcesCount } = await supabase
    .from("sources")
    .select("*", { count: "exact", head: true });

  return NextResponse.json({
    connected: !articlesError,
    total_articles: count,
    total_sources: sourcesCount,
    first_5_articles: articles,
  });
}
