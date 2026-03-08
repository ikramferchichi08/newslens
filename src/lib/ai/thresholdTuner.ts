import { cosineSimilarity } from "./similarity"
import { ArticleEmbedding } from "./clustering"

export function autoTuneThreshold(articles: ArticleEmbedding[]) {
  const similarities: number[] = []

  for (let i = 0; i < articles.length; i++) {
    for (let j = i + 1; j < articles.length; j++) {
      similarities.push(
        cosineSimilarity(articles[i].embedding, articles[j].embedding)
      )
    }
  }

  similarities.sort((a, b) => a - b)
  // Set threshold at 90th percentile of similarities
  const index = Math.floor(similarities.length * 0.9)
  return similarities[index] || 0.85
}