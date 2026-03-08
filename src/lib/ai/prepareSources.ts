//Convert to Supabase Ready JSON
//Later we can insert this into Supabase.

import { Source } from "./loadSources"

export function prepareForDatabase(sources: Source[]) {
  return sources.map((source) => ({
    ...source,
    created_at: new Date().toISOString(),
  }))
}