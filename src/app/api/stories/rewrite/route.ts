import { rewriteStory, type RewriteArticle } from "@/lib/ai/rewriteAgent";
import { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { title, articles, themes } = body as {
    title: string;
    articles: RewriteArticle[];
    themes: string[];
  };

  if (!title || !articles?.length) {
    return new Response(
      JSON.stringify({ error: "Missing title or articles" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  // Use Gemini LLM only
  try {
    const text = await rewriteStory(title, articles, themes || []);
    return new Response(text, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Rewrite-Mode": "gemini",
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to generate rewrite with Gemini";
    return new Response(
      JSON.stringify({ error: msg }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
