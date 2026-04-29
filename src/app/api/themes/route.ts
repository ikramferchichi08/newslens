import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import { buildCountryCatalog, type CountryRecord } from "@/lib/country-filter";

export async function GET() {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("articles")
    .select("country_code, country_name")
    .order("id", { ascending: false })
    .range(0, 499);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const countries = buildCountryCatalog((data || []) as CountryRecord[]);

  return NextResponse.json({
    countries,
    categories: countries,
  });
}
