import { cosineSimilarity } from "./similarity"
import { ArticleEmbedding, StoryCluster } from "./clustering"

export function clusteringConfidence(
  cluster: StoryCluster,
  articles: ArticleEmbedding[]
) {
  const repId = cluster.articles[0]
  const rep = articles.find((a) => a.id === repId)
  if (!rep) return 0

  let totalSim = 0
  cluster.articles.forEach((id) => {
    const a = articles.find((art) => art.id === id)
    if (a) totalSim += cosineSimilarity(rep.embedding, a.embedding)
  })

  return totalSim / cluster.articles.length
}