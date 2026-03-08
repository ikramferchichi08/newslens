import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import fs from "fs";
import path from "path";

export async function GET() {
  try {
  // Load Excel sources
  const filePath = path.join(process.cwd(), "data", "NewsLens_Sources.xlsx");
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "Excel file not found" }, { status: 404 });
  }

  const workbook = XLSX.read(fs.readFileSync(filePath));
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const excelSources = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

  // Get all DB source names
  const supabase = await createClient();
  const { data: dbSources } = await supabase
    .from("sources")
    .select("id, name");

  // Extract domain from Excel URLs for matching
  const excelByDomain = new Map<string, Record<string, unknown>>();
  for (const row of excelSources) {
    const url = String(row.url || row.URL || "").trim();
    const name = String(row.name || row.Name || "").trim().toLowerCase();
    // Try to extract domain
    let domain = name;
    try {
      if (url.startsWith("http")) {
        domain = new URL(url).hostname.replace("www.", "");
      }
    } catch { /* use name */ }
    excelByDomain.set(domain, row);
  }

  // Match
  let matched = 0;
  let unmatched = 0;
  const matchedSamples: unknown[] = [];
  const unmatchedSamples: string[] = [];

  for (const dbSource of dbSources || []) {
    const dbName = dbSource.name.toLowerCase().replace("www.", "");
    if (excelByDomain.has(dbName)) {
      matched++;
      if (matchedSamples.length < 5) {
        matchedSamples.push({
          db_name: dbSource.name,
          excel: excelByDomain.get(dbName),
        });
      }
    } else {
      unmatched++;
      if (unmatchedSamples.length < 5) {
        unmatchedSamples.push(dbSource.name);
      }
    }
  }

  return NextResponse.json({
    excel_total: excelSources.length,
    excel_columns: Object.keys(excelSources[0] || {}),
    excel_sample: excelSources.slice(0, 3),
    db_sources_total: dbSources?.length,
    matched,
    unmatched,
    matched_samples: matchedSamples,
    unmatched_samples: unmatchedSamples,
  });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message, stack: err instanceof Error ? err.stack : undefined }, { status: 500 });
  }
}
