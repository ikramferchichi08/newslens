//Embedding Generator (Gemini API)

type EmbeddingResponse = {
  embedding: number[]
}

const GEMINI_API_KEY = process.env.GEMINI_API_KEY!
const GEMINI_EMBEDDING_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/embedding-001:embedContent"

export async function generateEmbedding(text: string): Promise<number[]> {
  if (!text || text.trim().length === 0) {
    throw new Error("Cannot generate embedding for empty text.")
  }

  try {
    const response = await fetch(
      `${GEMINI_EMBEDDING_URL}?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content: {
            parts: [{ text }],
          },
        }),
      }
    )

    if (!response.ok) {
      const error = await response.text()
      throw new Error(`Gemini API Error: ${error}`)
    }

    const data: EmbeddingResponse = await response.json()

    return data.embedding
  } catch (error) {
    console.error("Embedding generation failed:", error)
    throw error
  }
}