//AI framing engine

const GEMINI_API_KEY = process.env.GEMINI_API_KEY!
const GEMINI_TEXT_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"

type SummaryType = "neutral" | "left" | "right" | "center"

function buildPrompt(content: string, type: SummaryType): string {
  switch (type) {
    case "neutral":
      return `Provide a strictly neutral, factual summary of the following news content. Avoid emotional or political framing.\n\n${content}`

    case "left":
      return `Summarize this news story from a left-leaning framing perspective.\n\n${content}`

    case "right":
      return `Summarize this news story from a right-leaning framing perspective.\n\n${content}`

    case "center":
      return `Summarize this news story from a centrist perspective.\n\n${content}`

    default:
      return content
  }
}

export async function generateSummary(
  content: string,
  type: SummaryType = "neutral"
): Promise<string> {
  const prompt = buildPrompt(content, type)

  const response = await fetch(
    `${GEMINI_TEXT_URL}?key=${GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
      }),
    }
  )

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Gemini summary error: ${error}`)
  }

  const data = await response.json()

  return data.candidates?.[0]?.content?.parts?.[0]?.text || ""
}