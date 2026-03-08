import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import fs from "fs";
import path from "path";

export async function POST() {
  try {
    const supabase = await createClient();

    // Step 1: Add columns to sources table (using SQL via RPC or direct query)
    // Since we can't run raw SQL with anon key, we'll update via the API

    // Step 2: Load Excel sources
    const filePath = path.join(process.cwd(), "data", "NewsLens_Sources.xlsx");
    const workbook = XLSX.read(fs.readFileSync(filePath));
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const excelSources = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

    // Step 3: Get all DB sources
    const { data: dbSources, error: fetchErr } = await supabase
      .from("sources")
      .select("id, name");

    if (fetchErr || !dbSources) {
      return NextResponse.json({ error: fetchErr?.message || "Failed to fetch sources" }, { status: 500 });
    }

    // Build Excel lookup by domain
    const excelByDomain = new Map<string, Record<string, unknown>>();
    for (const row of excelSources) {
      const url = String(row.url || "").trim();
      try {
        if (url.startsWith("http")) {
          const domain = new URL(url).hostname.replace("www.", "");
          excelByDomain.set(domain, row);
        }
      } catch { /* skip */ }
    }

    // Step 4: Match and update
    const updates: { id: number; bias_score: number; factuality_score: number; url: string; country: string; category: string }[] = [];

    for (const dbSource of dbSources) {
      const dbName = dbSource.name.toLowerCase().replace("www.", "");
      const match = excelByDomain.get(dbName);
      if (match) {
        updates.push({
          id: dbSource.id,
          bias_score: Number(match.bias_score) || 0,
          factuality_score: Number(match.factuality_score) || 0,
          url: String(match.url || ""),
          country: String(match.country || ""),
          category: String(match.category || ""),
        });
      }
    }

    // Perform updates
    let successCount = 0;
    const errors: string[] = [];

    for (const update of updates) {
      const { error } = await supabase
        .from("sources")
        .update({
          bias_score: update.bias_score,
          factuality_score: update.factuality_score,
          url: update.url,
          country: update.country,
          category: update.category,
        })
        .eq("id", update.id);

      if (error) {
        errors.push(`Source ${update.id}: ${error.message}`);
      } else {
        successCount++;
      }
    }

    return NextResponse.json({
      message: "Bias scores update complete",
      matched: updates.length,
      updated: successCount,
      errors,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
