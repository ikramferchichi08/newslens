import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function GET() {
  const supabase = await createClient();

  const { data } = await supabase
    .from("sources")
    .select("id, name, bias_score, factuality_score, category")
    .not("bias_score", "is", null)
    .order("bias_score", { ascending: true });

  return NextResponse.json({ sources_with_bias: data });
}
