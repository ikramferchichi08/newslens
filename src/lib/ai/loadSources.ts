//loadind data

import fs from "fs"
import path from "path"
import * as XLSX from "xlsx"

// Type for the final structured source
export type Source = {
  name: string
  url: string
  logo_url: string
  country: string
  language: string
  bias_score: number
  factuality_score: number
  category: string
  rss_feed_url: string
  notes?: string
}

// Type for raw Excel row (cells can be empty, scores can be string or number)
type RawSourceRow = {
  name?: string
  url?: string
  logo_url?: string
  country?: string
  language?: string
  bias_score?: string | number
  factuality_score?: string | number
  category?: string
  rss_feed_url?: string
  notes?: string
}

// Function to load sources from Excel file
export function loadSourcesFromExcel(): Source[] {
  const filePath = path.join(process.cwd(), "data", "NewsLens_Sources.xlsx")

  if (!fs.existsSync(filePath)) {
    throw new Error("Sources dataset not found in /data folder.")
  }

  const workbook = XLSX.readFile(filePath)
  const sheetName = workbook.SheetNames[0]
  const sheet = workbook.Sheets[sheetName]

  // Use the typed RawSourceRow instead of `any`
  const rawData = XLSX.utils.sheet_to_json<RawSourceRow>(sheet)

  const cleaned: Source[] = rawData.map((row) => ({
    name: row.name?.trim() || "",
    url: row.url?.trim() || "",
    logo_url: row.logo_url?.trim() || "",
    country: row.country?.trim() || "",
    language: row.language?.trim() || "",
    bias_score: Number(row.bias_score) || 0,
    factuality_score: Number(row.factuality_score) || 0,
    category: row.category?.trim() || "",
    rss_feed_url: row.rss_feed_url?.trim() || "",
    notes: row.notes?.trim() || "",
  }))

  return cleaned
}