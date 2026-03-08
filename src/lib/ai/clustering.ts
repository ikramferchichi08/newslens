//clustering prototype

import { cosineSimilarity } from "./similarity"

export type ArticleEmbedding = {
  id: string
  embedding: number[]
}

export type StoryCluster = {
  clusterId: string
  articles: string[]
}

const SIMILARITY_THRESHOLD = 0.85

export function clusterArticles(
  articles: ArticleEmbedding[]
): StoryCluster[] {
  const clusters: StoryCluster[] = []

  for (const article of articles) {
    let placed = false

    for (const cluster of clusters) {
      const representativeId = cluster.articles[0]
      const representative = articles.find(a => a.id === representativeId)

      if (!representative) continue

      const similarity = cosineSimilarity(
        article.embedding,
        representative.embedding
      )

      if (similarity >= SIMILARITY_THRESHOLD) {
        cluster.articles.push(article.id)
        placed = true
        break
      }
    }

    if (!placed) {
      clusters.push({
        clusterId: crypto.randomUUID(),
        articles: [article.id],
      })
    }
  }

  return clusters
}