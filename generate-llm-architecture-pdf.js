/**
 * generate-llm-architecture-pdf.js
 * Generates a PDF that documents the LLM rewrite architecture in NewsLens.
 */

const PDFDocument = require("pdfkit");
const fs = require("fs");

function drawHeader(doc, title, subtitle) {
  doc.rect(0, 0, 595.28, 86).fill("#0F172A");
  doc.fill("#FFFFFF").font("Helvetica-Bold").fontSize(20).text(title, 50, 24);
  doc.fill("#CBD5E1").font("Helvetica").fontSize(11).text(subtitle, 50, 52);
  doc.moveDown();
}

function section(doc, text) {
  doc.moveDown(0.8);
  doc.fill("#1E3A8A").font("Helvetica-Bold").fontSize(13).text(text);
  doc.moveDown(0.4);
  doc.fill("#111827").font("Helvetica").fontSize(10);
}

function bullet(doc, text) {
  doc.text(`- ${text}`, { indent: 14, paragraphGap: 4, lineGap: 1 });
}

function codeLine(doc, text) {
  doc.font("Courier").fontSize(9).fill("#111827").text(text, { indent: 12, lineGap: 1 });
  doc.font("Helvetica").fontSize(10).fill("#111827");
}

function ensurePage(doc, minY = 740) {
  if (doc.y > minY) {
    doc.addPage();
  }
}

function main() {
  const outputPath = "llm_architecture_newslens.pdf";
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 50, bottom: 50, left: 50, right: 50 },
  });

  doc.pipe(fs.createWriteStream(outputPath));

  drawHeader(
    doc,
    "NewsLens LLM Architecture",
    `Project-specific documentation | Generated: ${new Date().toLocaleString()}`
  );

  doc.moveDown(2.2);

  section(doc, "1) Goal In This Project");
  bullet(doc, "Generate one reformulated news article from multiple sources that cover the same event.");
  bullet(doc, "Prioritize sources by trust score and keep output factual, neutral, and concise.");
  bullet(doc, "Return plain article body text only (no sections, no metadata blocks). ");

  section(doc, "2) Runtime Components");
  bullet(doc, "UI trigger: Story card button opens the rewrite dialog.");
  bullet(doc, "Client request: POST /api/stories/rewrite with title, article list, and themes.");
  bullet(doc, "API route: validates input, attempts Gemini generation first, then falls back locally.");
  bullet(doc, "LLM adapter: @ai-sdk/google + ai generateText using model gemini-2.0-flash.");
  bullet(doc, "Local fallback: deterministic synthesis built from fetched article text excerpts.");

  section(doc, "3) End-to-End Flow");
  bullet(doc, "Step 1: User clicks AI Rewrite from a story cluster.");
  bullet(doc, "Step 2: Dialog posts title + cluster articles + themes to the rewrite route.");
  bullet(doc, "Step 3: Route calls rewriteStory() when GEMINI_API_KEY exists.");
  bullet(doc, "Step 4: rewriteStory() fetches article pages, extracts text, computes trust, and prompts Gemini.");
  bullet(doc, "Step 5: If Gemini fails (quota/network/empty output), route calls rewriteStoryLocal().");
  bullet(doc, "Step 6: Route returns text/plain response. UI streams and displays the article body.");

  ensurePage(doc);
  section(doc, "4) Trust Weighting Logic");
  doc.text("Each source gets a trust score from factuality and ideological neutrality:");
  doc.moveDown(0.3);
  codeLine(doc, "neutrality = 1 - abs(bias_score) / 3");
  codeLine(doc, "trust = (factuality/5) * 0.7 + neutrality * 0.3");
  doc.moveDown(0.3);
  bullet(doc, "Factuality (1-5) has higher weight (70%).");
  bullet(doc, "Bias distance from center contributes 30%.");
  bullet(doc, "Sources are sorted by trust before prompt assembly.");

  section(doc, "5) Prompting Strategy (Gemini Path)");
  bullet(doc, "Input to model includes event title, optional themes, and source blocks ordered by trust.");
  bullet(doc, "Prompt enforces strict output format: article body only.");
  bullet(doc, "Prompt explicitly forbids headings, bullets, labels, and methodology disclosure.");
  bullet(doc, "Prompt instructs disagreement handling in plain prose when sources conflict.");
  bullet(doc, "Output length target is constrained to a compact article range.");

  section(doc, "6) Local Fallback Strategy");
  bullet(doc, "Extract content from article URLs with timeout and basic HTML paragraph parsing.");
  bullet(doc, "Pick one useful paragraph from top trusted sources and deduplicate near repeats.");
  bullet(doc, "Compose a clean text article body from title + selected paragraphs.");
  bullet(doc, "If no content can be extracted, return a short metadata-based reformulation.");

  ensurePage(doc, 720);
  section(doc, "7) Reliability and Safety Controls");
  bullet(doc, "URL protocol validation (http/https only) before fetch.");
  bullet(doc, "Request timeout via AbortController during content extraction.");
  bullet(doc, "Route-level input validation returns 400 when title/articles are missing.");
  bullet(doc, "Gemini failure is caught and logged, then local fallback guarantees availability.");
  bullet(doc, "Response is text/plain for direct render in the dialog.");

  section(doc, "8) API Contract Used By UI");
  doc.text("Request body:");
  codeLine(doc, "{ title: string, themes: string[], articles: [{ url, source_name, bias_score, factuality_score, tone_score }] }");
  doc.moveDown(0.2);
  doc.text("Response:");
  codeLine(doc, "200 text/plain => reformulated article body");
  codeLine(doc, "400/500 application/json => { error: string }");

  section(doc, "9) Current Behavior In Your Repository");
  bullet(doc, "The rewrite output has been simplified to plain reformulation text only.");
  bullet(doc, "The old verbose sections (overview, bias analysis, sources list) were removed.");
  bullet(doc, "When Gemini quota is exhausted, local fallback still returns usable article text.");

  section(doc, "10) Suggested Next Upgrades");
  bullet(doc, "Add citation markers [1], [2] mapped to sources for transparency without verbosity.");
  bullet(doc, "Cache extracted page text to reduce latency and duplicate fetches.");
  bullet(doc, "Add language selection and style presets (brief, standard, deep).");
  bullet(doc, "Store generation traces (model used, fallback used, latency) for observability.");

  doc.moveDown(1.4);
  doc.font("Helvetica-Oblique").fontSize(9).fill("#4B5563");
  doc.text("This report documents the architecture currently implemented in NewsLens as observed from the codebase.", {
    align: "left",
  });

  doc.end();
  console.log(`PDF generated: ${outputPath}`);
}

main();
