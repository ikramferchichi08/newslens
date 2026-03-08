import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function GET() {
  const supabase = await createClient();

  // Get 3 sources with all columns
  const { data: sources, error: srcErr } = await supabase
    .from("sources")
    .select("*")
    .limit(3);

  // Get 3 articles with all columns
  const { data: articles, error: artErr } = await supabase
    .from("articles")
    .select("*")
    .limit(3);

  return NextResponse.json({
    sources_sample: sources,
    sources_error: srcErr?.message,
    articles_sample: articles,
    articles_error: artErr?.message,
  });
}
