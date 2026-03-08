import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import fs from "fs";
import path from "path";

export async function POST() {
  try {
    const supabase = await createClient();

    // Step 1: Load Excel sources
    const filePath = path.join(process.cwd(), "data", "NewsLens_Sources.xlsx");
    const workbook = XLSX.read(fs.readFileSync(filePath));
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const excelSources = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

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

    // Step 2: Get ALL sources in batches
    const allSources: { id: number; name: string }[] = [];
    let from = 0;
    const batchSize = 1000;
    while (true) {
      const { data } = await supabase
        .from("sources")
        .select("id, name")
        .range(from, from + batchSize - 1);
      if (!data || data.length === 0) break;
      allSources.push(...data);
      if (data.length < batchSize) break;
      from += batchSize;
    }

    // Step 3: Separate Excel-matched vs unknown
    const excelMatched: { id: number; name: string; excel: Record<string, unknown> }[] = [];
    const unknownIds: number[] = [];

    for (const source of allSources) {
      const dbName = source.name.toLowerCase().replace("www.", "");
      const match = excelByDomain.get(dbName);
      if (match) {
        excelMatched.push({ ...source, excel: match });
      } else {
        unknownIds.push(source.id);
      }
    }

    // Step 4: Update Excel-matched sources
    let excelUpdated = 0;
    for (const item of excelMatched) {
      const { error } = await supabase
        .from("sources")
        .update({
          bias_score: Number(item.excel.bias_score) || 0,
          factuality_score: Number(item.excel.factuality_score) || 0,
          url: String(item.excel.url || ""),
          country: String(item.excel.country || ""),
          language: String(item.excel.language || ""),
          category: String(item.excel.category || ""),
        })
        .eq("id", item.id);
      if (!error) excelUpdated++;
    }

    // Step 5: For unknown sources, compute average tone per source using SQL
    // Get average tone_score per source_id for all unknown sources
    // We'll do this in batches of source IDs
    let toneUpdated = 0;
    const chunkSize = 100;

    for (let i = 0; i < unknownIds.length; i += chunkSize) {
      const chunk = unknownIds.slice(i, i + chunkSize);

      // Get all articles for these sources with tone scores
      const { data: articleData } = await supabase
        .from("articles")
        .select("source_id, tone_score")
        .in("source_id", chunk)
        .not("tone_score", "is", null);

      // Compute averages per source
      const toneMap = new Map<number, { sum: number; count: number }>();
      for (const art of articleData || []) {
        const entry = toneMap.get(art.source_id) || { sum: 0, count: 0 };
        entry.sum += art.tone_score || 0;
        entry.count++;
        toneMap.set(art.source_id, entry);
      }

      // Update sources in this chunk
      for (const sourceId of chunk) {
        const toneInfo = toneMap.get(sourceId);
        let biasScore = 0;
        let factualityScore = 3;

        if (toneInfo && toneInfo.count > 0) {
          const avgTone = toneInfo.sum / toneInfo.count;
          // Map GDELT tone (-10 to +10) to bias (-2 to +2)
          biasScore = Math.round(Math.max(-2, Math.min(2, avgTone / 5)) * 10) / 10;
          const absTone = Math.abs(avgTone);
          factualityScore = absTone > 6 ? 2 : absTone > 3 ? 3 : 4;
        }

        const sourceName = allSources.find((s) => s.id === sourceId)?.name || "";

        const { error } = await supabase
          .from("sources")
          .update({
            bias_score: biasScore,
            factuality_score: factualityScore,
            url: `https://${sourceName}`,
            category: "General",
          })
          .eq("id", sourceId);

        if (!error) toneUpdated++;
      }
    }

    return NextResponse.json({
      message: "Full bias update complete!",
      total_sources: allSources.length,
      excel_matched: excelUpdated,
      tone_estimated: toneUpdated,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
