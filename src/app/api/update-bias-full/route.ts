import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import fs from "fs";
import path from "path";

export async function POST() {
  try {
    const supabase = await createClient();

    // Step 1: Load Excel sources for known bias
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

    // Step 2: Get ALL sources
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

    // Step 3: For sources without Excel match, compute average tone_score
    // tone_score ranges from about -10 to +10 in GDELT
    // We'll map it to bias_score -3 to +3 range
    // Negative tone ≠ political bias, but it's the best proxy we have

    let excelUpdated = 0;
    let toneUpdated = 0;
    let noData = 0;
    const errors: string[] = [];

    for (const source of allSources) {
      const dbName = source.name.toLowerCase().replace("www.", "");
      const excelMatch = excelByDomain.get(dbName);

      if (excelMatch) {
        // Update from Excel (known bias)
        const { error } = await supabase
          .from("sources")
          .update({
            bias_score: Number(excelMatch.bias_score) || 0,
            factuality_score: Number(excelMatch.factuality_score) || 0,
            url: String(excelMatch.url || ""),
            country: String(excelMatch.country || ""),
            language: String(excelMatch.language || ""),
            category: String(excelMatch.category || ""),
          })
          .eq("id", source.id);

        if (error) {
          errors.push(`Excel update ${source.name}: ${error.message}`);
        } else {
          excelUpdated++;
        }
      } else {
        // Compute from average tone_score of articles from this source
        const { data: toneData } = await supabase
          .from("articles")
          .select("tone_score")
          .eq("source_id", source.id)
          .not("tone_score", "is", null)
          .limit(50); // sample up to 50 articles

        if (toneData && toneData.length > 0) {
          const avgTone =
            toneData.reduce((sum, a) => sum + (a.tone_score || 0), 0) /
            toneData.length;

          // Map tone to a softer bias estimate
          // GDELT tone: negative = negative sentiment, positive = positive
          // We clamp to [-2, 2] for estimated bias (less confident than Excel)
          const estimatedBias = Math.max(
            -2,
            Math.min(2, avgTone / 5)
          );
          // Round to 1 decimal
          const roundedBias = Math.round(estimatedBias * 10) / 10;

          // Estimate factuality: sources with extreme tone get lower factuality
          const absAvgTone = Math.abs(avgTone);
          const estimatedFactuality = absAvgTone > 6 ? 2 : absAvgTone > 3 ? 3 : 4;

          const { error } = await supabase
            .from("sources")
            .update({
              bias_score: roundedBias,
              factuality_score: estimatedFactuality,
              url: `https://${source.name}`,
              category: "General",
            })
            .eq("id", source.id);

          if (error) {
            if (errors.length < 10) errors.push(`Tone update ${source.name}: ${error.message}`);
          } else {
            toneUpdated++;
          }
        } else {
          // No articles for this source, set to center/unknown
          const { error } = await supabase
            .from("sources")
            .update({
              bias_score: 0,
              factuality_score: 3,
              url: `https://${source.name}`,
              category: "Unknown",
            })
            .eq("id", source.id);

          if (error) {
            if (errors.length < 10) errors.push(`Default update ${source.name}: ${error.message}`);
          } else {
            noData++;
          }
        }
      }
    }

    return NextResponse.json({
      message: "Full bias update complete",
      total_sources: allSources.length,
      excel_matched: excelUpdated,
      tone_estimated: toneUpdated,
      default_center: noData,
      errors_count: errors.length,
      sample_errors: errors.slice(0, 5),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
