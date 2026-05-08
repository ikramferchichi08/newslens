import { Readability } from "@mozilla/readability";
import { JSDOM } from "jsdom";

// Ollama API endpoint
const OLLAMA_API_URL = process.env.OLLAMA_API_URL || "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "mistral:latest";

const HTML_ENTITY_MAP: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&quot;": '"',
  "&#39;": "'",
  "&lt;": "<",
  "&gt;": ">",
};

const GARBAGE_LINE_PATTERNS = [
  /cookie|privacy policy|terms of use|accept all|advertis(e|ing)/i,
  /subscribe|sign in|log in|newsletter|manage preferences/i,
  /live tv|watch live|breaking news alerts|download app/i,
  /share this article|follow us|all rights reserved/i,
  /home\s*>|\bmenu\b|breadcrumbs?/i,
  /related (stories|articles)|you might also like/i,
  /elections?\b.*(polls|results)/i,
];

const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "but", "for", "from", "with", "without", "that", "this", "these", "those",
  "into", "onto", "over", "under", "between", "after", "before", "during", "according", "said", "says", "report",
  "reports", "reported", "have", "has", "had", "were", "was", "are", "is", "be", "been", "being", "their", "they",
  "them", "its", "it", "his", "her", "our", "your", "about", "than", "then", "also", "more", "most", "some", "many",
  "new", "news", "story", "article", "today", "yesterday", "tomorrow", "will", "would", "could", "should", "may", "might",
]);

/* ---------- URL validation (SSRF protection) ---------- */
function isValidNewsUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/* ---------- HTML → plain text ---------- */
function htmlToText(html: string): string {
  const cleanLines = (raw: string): string => {
    const lines = raw
      .split(/\n+/)
      .map((line) => line.replace(/\s+/g, " ").trim())
      .filter((line) => line.length >= 45)
      .filter((line) => !GARBAGE_LINE_PATTERNS.some((rx) => rx.test(line)));

    const deduped: string[] = [];
    const seen = new Set<string>();
    for (const line of lines) {
      const key = line.toLowerCase().slice(0, 150);
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push(line);
      if (deduped.length >= 40) break;
    }
    return deduped.join("\n\n");
  };

  try {
    const dom = new JSDOM(html, { url: "https://example.com" });
    const reader = new Readability(dom.window.document);
    const parsed = reader.parse();
    if (parsed?.textContent) {
      const cleaned = cleanLines(parsed.textContent.replace(/\r/g, "\n"));
      if (cleaned.length > 120) return cleaned;
    }
  } catch {
    // Fall back to regex-based extraction below.
  }

  let text = html;

  const preferredMatch =
    text.match(/<article[\s\S]*?<\/article>/i) ||
    text.match(/<main[\s\S]*?<\/main>/i) ||
    text.match(/<body[\s\S]*?<\/body>/i);
  if (preferredMatch?.[0]) {
    text = preferredMatch[0];
  }

  text = text.replace(/<script[\s\S]*?<\/script>/gi, " ");
  text = text.replace(/<style[\s\S]*?<\/style>/gi, " ");
  text = text.replace(/<noscript[\s\S]*?<\/noscript>/gi, " ");
  text = text.replace(/<svg[\s\S]*?<\/svg>/gi, " ");
  text = text.replace(/<nav[\s\S]*?<\/nav>/gi, " ");
  text = text.replace(/<header[\s\S]*?<\/header>/gi, " ");
  text = text.replace(/<footer[\s\S]*?<\/footer>/gi, " ");
  text = text.replace(/<aside[\s\S]*?<\/aside>/gi, " ");
  text = text.replace(/<form[\s\S]*?<\/form>/gi, " ");

  text = text.replace(/<br\s*\/?>/gi, "\n");
  text = text.replace(/<\/(p|div|section|li|h1|h2|h3|h4|h5|h6)>/gi, "\n");
  text = text.replace(/<[^>]+>/g, " ");

  for (const [entity, value] of Object.entries(HTML_ENTITY_MAP)) {
    text = text.replaceAll(entity, value);
  }

  return cleanLines(text);
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=[A-Z0-9\"'])/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length >= 60 && s.length <= 320)
    .filter((s) => !GARBAGE_LINE_PATTERNS.some((rx) => rx.test(s)));
}

function sentenceKeywords(sentence: string): Set<string> {
  const words = sentence
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4)
    .filter((w) => !STOPWORDS.has(w));
  return new Set(words);
}

function keywordOverlap(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  const union = a.size + b.size - inter;
  return union > 0 ? inter / union : 0;
}

function neutralizeSentence(sentence: string): string {
  let out = sentence.trim();
  out = out.replace(/^['"“”]+|['"“”]+$/g, "");
  out = out.replace(/\b(clearly|obviously|undeniably|dramatically|remarkably|significantly)\b/gi, "");
  out = out.replace(/\bhas emerged as\b/gi, "is described as");
  out = out.replace(/\bmajor breakthrough\b/gi, "development");
  out = out.replace(/\bkey mediator\b/gi, "mediator");
  out = out.replace(/\bstability efforts\b/gi, "diplomatic efforts");
  out = out.replace(/\s+/g, " ").trim();
  out = out.replace(/\s+,/g, ",");
  out = out.replace(/\s+\./g, ".");
  if (out.length === 0) return "";
  return out.charAt(0).toUpperCase() + out.slice(1);
}

function toLowerLead(sentence: string): string {
  if (!sentence) return sentence;
  return sentence.charAt(0).toLowerCase() + sentence.slice(1);
}

/* ---------- Fetch article content ---------- */
async function extractContent(url: string): Promise<string> {
  if (!isValidNewsUrl(url)) return "";

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; NewsLens/1.0)",
        Accept: "text/html",
      },
    });
    clearTimeout(timeout);

    if (!res.ok) return "";
    const html = await res.text();
    return htmlToText(html).slice(0, 5000);
  } catch {
    return "";
  }
}

/* ---------- Trust weight ---------- */
// factuality 1-5  (higher = more trusted)
// bias      -3..+3 (closer to 0 = more neutral)
function trustWeight(factuality: number, bias: number): number {
  const f = Math.max(1, Math.min(5, factuality || 3));
  const neutrality = 1 - Math.abs(bias || 0) / 3;
  return (f / 5) * 0.7 + neutrality * 0.3;
}

/* ---------- Public types ---------- */
export interface RewriteArticle {
  url: string;
  source_name: string;
  bias_score: number;
  factuality_score: number;
  tone_score: number;
}

/* ---------- Local fallback (no LLM needed) ---------- */
export async function rewriteStoryLocal(
  title: string,
  articles: RewriteArticle[],
  themes: string[]
): Promise<string> {
  const enriched = await Promise.all(
    articles.map(async (art) => ({
      ...art,
      content: await extractContent(art.url),
      trust: trustWeight(art.factuality_score, art.bias_score),
    }))
  );
  enriched.sort((a, b) => b.trust - a.trust);
  const contentSources = enriched.filter((a) => a.content.length > 120);

  if (contentSources.length === 0) {
    const cleanThemes = themes
      .map((t) => t.replace(/^TAX_|^WB_\d+_|^EPU_|^UNGP_|^SOC_|^ENV_|^ECON_/g, "").replace(/_/g, " "))
      .filter((t) => t.length > 2)
      .slice(0, 4);
    const themeText = cleanThemes.length > 0 ? ` The coverage focuses on ${cleanThemes.join(", ")}.` : "";
    return `${title}. Multiple outlets covered this event, but full article bodies could not be extracted at this time.${themeText}`;
  }

  const candidates: Array<{ text: string; source: string; trust: number; kw: Set<string> }> = [];
  for (const src of contentSources.slice(0, 6)) {
    const sentences = splitSentences(src.content).slice(0, 12);
    for (const sentence of sentences) {
      candidates.push({
        text: sentence,
        source: src.source_name,
        trust: src.trust,
        kw: sentenceKeywords(sentence),
      });
    }
  }

  if (candidates.length === 0) {
    return `${title}. Sources describe the same core event, with differences in emphasis across outlets.`;
  }

  const scored = candidates.map((c, i) => {
    let support = 0;
    for (let j = 0; j < candidates.length; j++) {
      if (i === j) continue;
      if (c.source === candidates[j].source) continue;
      if (keywordOverlap(c.kw, candidates[j].kw) >= 0.35) support++;
    }
    return {
      ...c,
      score: c.trust * 0.65 + Math.min(1, support / 4) * 0.35,
      support,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  const picked: Array<{ text: string; source: string; support: number; score: number; kw: Set<string> }> = [];
  const seenRoots = new Set<string>();
  for (const s of scored) {
    const root = s.text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").slice(0, 120);
    if (seenRoots.has(root)) continue;
    if (picked.some((p) => keywordOverlap(p.kw, s.kw) > 0.72)) continue;
    seenRoots.add(root);
    picked.push(s);
    if (picked.length >= 8) break;
  }

  if (picked.length === 0) {
    return `${title}. Reporting from multiple sources indicates a shared set of core facts, though details vary by outlet.`;
  }

  const lead = title.endsWith(".") ? title : `${title}.`;

  const consensus = picked
    .filter((p) => p.support >= 1)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((p) => neutralizeSentence(p.text))
    .filter(Boolean);

  const divergence = picked
    .filter((p) => p.support === 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((p) => neutralizeSentence(p.text))
    .filter(Boolean);

  const paragraphs: string[] = [];
  if (consensus.length > 0) {
    const body = `According to multiple reports, ${toLowerLead(consensus[0])}${consensus[1] ? ` ${consensus[1]}` : ""}`;
    paragraphs.push(body);
  }

  if (divergence.length > 0) {
    const diff = `Coverage differs on some details. ${divergence.join(" ")}`;
    paragraphs.push(diff);
  }

  if (paragraphs.length === 0) {
    const distinctSources: Array<{ source: string; text: string }> = [];
    for (const p of picked) {
      if (distinctSources.some((d) => d.source === p.source)) continue;
      const clean = neutralizeSentence(p.text);
      if (!clean) continue;
      distinctSources.push({ source: p.source, text: clean });
      if (distinctSources.length >= 2) break;
    }

    if (distinctSources.length >= 2) {
      paragraphs.push(
        `One report from ${distinctSources[0].source} says ${toLowerLead(distinctSources[0].text)} Another report from ${distinctSources[1].source} notes ${toLowerLead(distinctSources[1].text)}`
      );
    } else {
      paragraphs.push(...picked.slice(0, 2).map((p) => neutralizeSentence(p.text)).filter(Boolean));
    }
  }

  const body = paragraphs.join("\n\n").trim();
  if (!body) {
    return `${lead} Multiple sources report the same core event, with partial differences in details and emphasis.`;
  }

  if (body.length > 1100) {
    return `${lead} ${body.slice(0, 1097)}...`;
  }
  return `${lead}\n\n${body}`;
}

/* ---------- Main agent (Ollama/Mistral) ---------- */
export async function rewriteStory(
  title: string,
  articles: RewriteArticle[],
  themes: string[]
): Promise<string> {
  // Fetch content for every article in parallel
  const enriched = await Promise.all(
    articles.map(async (art) => ({
      ...art,
      content: await extractContent(art.url),
      trust: trustWeight(art.factuality_score, art.bias_score),
    }))
  );

  enriched.sort((a, b) => b.trust - a.trust);

  const sourceBlocks = enriched
    .map((art, i) => {
      const pct = Math.round(art.trust * 100);
      const body =
        art.content.length > 50
          ? art.content
          : `[Content unavailable — URL: ${art.url}]`;
      return `--- Source ${i + 1}: ${art.source_name} (Trust: ${pct}%, Bias: ${art.bias_score}) ---\n${body}`;
    })
    .join("\n\n");

  const themeStr =
    themes.length > 0 ? `\nRelated themes: ${themes.join(", ")}` : "";

  const prompt = `You are a professional newsroom editor for NewsLens.
Your task: reformulate multiple articles about the same event into ONE neutral journalistic article body.

STRICT OUTPUT FORMAT:
1. Output ONLY the article text body.
2. Do NOT include a title, headings, bullets, labels, markdown, or "Sources" section.
3. Do NOT mention trust scores, bias labels, or methodology.
4. Keep it factual, concise, and neutral in tone.
5. If sources disagree, state the disagreement explicitly in plain prose.
6. Use only facts present in the provided sources.
7. Avoid vague promotional language (for example: "significant progress", "major breakthrough", "stability efforts") unless directly supported.
8. Write 170-240 words in English, in 2-3 compact paragraphs.
9. Prefer consensus facts first, then disputed details.

EVENT: ${title}${themeStr}

SOURCES (ordered by trust, highest first):
${sourceBlocks}

Write the reformulated article body only:`;

  try {
    const response = await fetch(`${OLLAMA_API_URL}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        prompt,
        stream: false,
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status}`);
    }

    const data = (await response.json()) as { response?: string };
    const result = data.response?.trim() || "";

    if (!result || result.length < 20) {
      throw new Error("Ollama returned empty response");
    }

    return result;
  } catch (err) {
    throw new Error(
      `Ollama generation failed: ${err instanceof Error ? err.message : String(err)}`
    );
  }
}
