import fs from "fs"
import path from "path"
import { generateEmbedding } from "./embeddings"

const CACHE_FILE = path.join(process.cwd(), "data", "embeddingCache.json")

let cache: Record<string, number[]> = {}

if (fs.existsSync(CACHE_FILE)) {
  cache = JSON.parse(fs.readFileSync(CACHE_FILE, "utf8"))
}

export async function getEmbeddingCached(text: string): Promise<number[]> {
  if (cache[text]) return cache[text]

  const embedding = await generateEmbedding(text)
  cache[text] = embedding
  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2))
  return embedding
}