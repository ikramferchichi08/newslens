const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");

const doc = new PDFDocument({
  size: "A4",
  margins: { top: 45, bottom: 45, left: 50, right: 50 },
  info: {
    Title: "NewsLens — Résumé du Projet",
    Author: "Ikram Ferchichi",
  },
});

const outputPath = path.join(__dirname, "resume_newslens.pdf");
const stream = fs.createWriteStream(outputPath);
doc.pipe(stream);

const BLUE = "#2563EB";
const DARK = "#1E293B";
const GRAY = "#64748B";
const GREEN = "#16A34A";
const RED = "#DC2626";
const ORANGE = "#EA580C";

const W = 495; // usable width

// ─── Helpers ───
function heading(text) {
  doc.moveDown(0.8);
  doc.font("Helvetica-Bold").fontSize(15).fillColor(BLUE).text(text);
  doc.moveDown(0.15);
  doc.moveTo(doc.x, doc.y).lineTo(doc.x + W, doc.y).strokeColor(BLUE).lineWidth(1.5).stroke();
  doc.moveDown(0.5);
}

function bold(text) {
  doc.font("Helvetica-Bold").fontSize(10).fillColor(DARK).text(text, { continued: true });
  return doc;
}

function para(text) {
  doc.font("Helvetica").fontSize(10).fillColor(DARK).text(text, { lineGap: 3.5, align: "justify" });
  doc.moveDown(0.2);
}

function bullet(text) {
  doc.font("Helvetica").fontSize(10).fillColor(DARK).text(`  •  ${text}`, { lineGap: 3 });
}

function smallGap() { doc.moveDown(0.3); }

// ═══════════════════════════════════════════════════════════
//  PAGE 1 — Titre + Vue d'ensemble + Pipeline
// ═══════════════════════════════════════════════════════════

// Header band
doc.rect(0, 0, 595, 100).fill(BLUE);
doc.font("Helvetica-Bold").fontSize(28).fillColor("#FFFFFF").text("NewsLens", 50, 25);
doc.font("Helvetica").fontSize(13).fillColor("#E0E7FF").text("Analyse de Biais Médiatiques — Résumé du Projet", 50, 58);
doc.font("Helvetica").fontSize(9).fillColor("#CBD5E1").text("Ikram Ferchichi  ·  Mars 2026", 50, 80);

doc.y = 115;
doc.x = 50;

// ─── 1. Objectif ───
heading("1. Objectif du Projet");
para(
  "NewsLens est une plateforme d'analyse de biais médiatiques. Elle collecte des articles de presse " +
  "à partir de la base GDELT (Global Database of Events, Language and Tone), les associe à leurs " +
  "sources, puis attribue un score de biais politique à chaque source/article sur une échelle de " +
  "-3 (Extrême Gauche) à +3 (Extrême Droite)."
);
smallGap();
para("L'objectif : permettre au lecteur de visualiser instantanément l'orientation politique d'un article.");

// ─── 2. Stack Technique ───
heading("2. Stack Technique");
const stack = [
  ["Frontend", "Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui"],
  ["Backend", "API Routes Next.js (serverless)"],
  ["Base de données", "Supabase (PostgreSQL hébergé)"],
  ["Données", "GDELT GKG — 77 500+ articles, 6 482 sources"],
  ["Référentiel biais", "Excel (AllSides / MBFC) — 70 sources annotées manuellement"],
];
stack.forEach(([key, val]) => {
  doc.font("Helvetica-Bold").fontSize(10).fillColor(DARK).text(`${key} : `, { continued: true });
  doc.font("Helvetica").fontSize(10).fillColor(GRAY).text(val);
});

// ─── 3. Pipeline ───
heading("3. Pipeline de Données (5 étapes)");

const steps = [
  {
    num: "①",
    title: "Analyse des sources",
    desc: "Lecture du fichier Excel (70 sources annotées avec bias_score et factuality_score). " +
          "Matching avec les 6 482 sources de la base GDELT → 32 correspondances exactes."
  },
  {
    num: "②",
    title: "Migration SQL",
    desc: "Ajout de colonnes à la table sources : bias_score (FLOAT), factuality_score (FLOAT), " +
          "url, country, language, category. Index créé sur bias_score."
  },
  {
    num: "③",
    title: "Attribution du biais",
    desc: "Deux stratégies combinées :\n" +
          "  • 32 sources → biais exact depuis l'Excel (AllSides/MBFC)\n" +
          "  • 6 450 sources → estimation via le tone_score GDELT : bias = clamp(avgTone / 5, -2, +2)"
  },
  {
    num: "④",
    title: "API REST",
    desc: "Endpoint /api/articles : pagination, filtrage par biais (left/center/right), " +
          "jointure articles ↔ sources, classification automatique en 7 catégories."
  },
  {
    num: "⑤",
    title: "Interface utilisateur",
    desc: "Composants React : BiasBadge (badge coloré), BiasBar (barre de position), " +
          "ArticleCard, ArticlesFeed avec filtres et statistiques de distribution."
  },
];

steps.forEach((s) => {
  doc.font("Helvetica-Bold").fontSize(11).fillColor(BLUE).text(`${s.num}  ${s.title}`);
  doc.font("Helvetica").fontSize(9.5).fillColor(DARK).text(s.desc, { lineGap: 3, align: "justify" });
  doc.moveDown(0.35);
});

// ═══════════════════════════════════════════════════════════
//  PAGE 2 — Classification + Résultats + Schéma
// ═══════════════════════════════════════════════════════════
doc.addPage();

// ─── 4. Échelle de biais ───
heading("4. Classification du Biais (7 niveaux)");

const biasLevels = [
  { label: "Far Left",   range: "≤ -2.5",       color: "#1D4ED8" },
  { label: "Left",       range: "-2.5 à -1.5",  color: "#3B82F6" },
  { label: "Lean Left",  range: "-1.5 à -0.5",  color: "#60A5FA" },
  { label: "Center",     range: "-0.5 à +0.5",  color: "#6B7280" },
  { label: "Lean Right", range: "+0.5 à +1.5",  color: "#F87171" },
  { label: "Right",      range: "+1.5 à +2.5",  color: "#EF4444" },
  { label: "Far Right",  range: "> +2.5",        color: "#B91C1C" },
];

// Draw color spectrum bar
const barY = doc.y;
const barH = 22;
const segW = W / biasLevels.length;
biasLevels.forEach((b, i) => {
  doc.rect(50 + i * segW, barY, segW, barH).fill(b.color);
  doc.font("Helvetica-Bold").fontSize(7).fillColor("#FFFFFF")
    .text(b.label, 50 + i * segW + 2, barY + 4, { width: segW - 4, align: "center" });
  doc.font("Helvetica").fontSize(6.5).fillColor("#FFFFFF")
    .text(b.range, 50 + i * segW + 2, barY + 13, { width: segW - 4, align: "center" });
});
doc.y = barY + barH + 8;
doc.x = 50;

smallGap();
para(
  "Chaque article hérite du bias_score de sa source. Le score est ensuite traduit en label " +
  "et en couleur pour un affichage immédiat dans l'interface."
);

// ─── 5. Formule d'estimation ───
heading("5. Estimation du Biais (sources sans annotation)");
para(
  "Pour les 6 450 sources non présentes dans le fichier Excel, le biais est estimé " +
  "à partir du tone_score moyen (score de tonalité GDELT, calculé par analyse linguistique) :"
);
smallGap();

// Formula box
const fBoxY = doc.y;
doc.roundedRect(50, fBoxY, W, 40, 4).fill("#F8FAFC").stroke("#E2E8F0");
doc.font("Helvetica-Bold").fontSize(11).fillColor(BLUE)
  .text("bias_score  =  clamp( avgTone / 5 ,  -2 ,  +2 )", 50, fBoxY + 12, { width: W, align: "center" });
doc.y = fBoxY + 50;
doc.x = 50;

para(
  "• avgTone : moyenne du tone_score de tous les articles de la source\n" +
  "• Division par 5 : normalisation (tone GDELT va de ~-10 à +10)\n" +
  "• clamp(-2, +2) : limitation pour éviter les extrêmes non justifiés"
);

// ─── 6. Résultats ───
heading("6. Résultats Clés");

const results = [
  ["Articles analysés", "77 500+"],
  ["Sources enrichies", "6 482 (100%)"],
  ["Sources — biais exact (Excel)", "32"],
  ["Sources — biais estimé (tone)", "6 450"],
  ["Catégories de biais", "7 (Far Left → Far Right)"],
  ["API", "/api/articles avec pagination + filtres"],
];

// Table
const tableX = 50;
let tableY = doc.y;
const col1W = 250;
const col2W = W - col1W;
const rowH = 22;

// Header row
doc.rect(tableX, tableY, W, rowH).fill(BLUE);
doc.font("Helvetica-Bold").fontSize(9).fillColor("#FFFFFF");
doc.text("Métrique", tableX + 8, tableY + 6, { width: col1W });
doc.text("Valeur", tableX + col1W + 8, tableY + 6, { width: col2W });
tableY += rowH;

results.forEach(([metric, value], i) => {
  const bg = i % 2 === 0 ? "#F8FAFC" : "#FFFFFF";
  doc.rect(tableX, tableY, W, rowH).fill(bg);
  doc.font("Helvetica").fontSize(9).fillColor(DARK)
    .text(metric, tableX + 8, tableY + 6, { width: col1W });
  doc.font("Helvetica-Bold").fontSize(9).fillColor(BLUE)
    .text(value, tableX + col1W + 8, tableY + 6, { width: col2W });
  tableY += rowH;
});

doc.y = tableY + 10;
doc.x = 50;

// ─── 7. Architecture ───
heading("7. Architecture Simplifiée");

const archY = doc.y;
const boxes = [
  { x: 50,  label: "Excel\n70 sources", color: "#DBEAFE" },
  { x: 170, label: "GDELT\n77 500 articles", color: "#DBEAFE" },
  { x: 290, label: "Supabase\n(PostgreSQL)", color: "#D1FAE5" },
  { x: 410, label: "Next.js API\n/api/articles", color: "#FEF3C7" },
];

boxes.forEach((b) => {
  doc.roundedRect(b.x, archY, 110, 42, 5).fill(b.color);
  doc.font("Helvetica-Bold").fontSize(8).fillColor(DARK)
    .text(b.label, b.x + 5, archY + 10, { width: 100, align: "center" });
});

// Arrows
const arrowY = archY + 21;
[160, 280, 400].forEach((x) => {
  doc.moveTo(x, arrowY).lineTo(x + 10, arrowY).strokeColor(GRAY).lineWidth(1.5).stroke();
  doc.moveTo(x + 10, arrowY - 3).lineTo(x + 10, arrowY + 3).lineTo(x + 15, arrowY).fill(GRAY);
});

doc.y = archY + 55;
doc.x = 50;

// UI box
doc.roundedRect(180, doc.y, 230, 32, 5).fill("#FCE7F3");
doc.font("Helvetica-Bold").fontSize(9).fillColor(DARK)
  .text("Interface React — ArticlesFeed + BiasBadge + BiasBar", 185, doc.y + 10, { width: 220, align: "center" });

doc.y += 50;
doc.x = 50;

// ─── Footer ───
doc.moveDown(1);
doc.moveTo(50, doc.y).lineTo(50 + W, doc.y).strokeColor("#E2E8F0").lineWidth(0.5).stroke();
doc.moveDown(0.5);
doc.font("Helvetica").fontSize(8).fillColor(GRAY)
  .text("NewsLens — Résumé Projet  ·  Ikram Ferchichi  ·  Mars 2026  ·  2 pages", { align: "center" });

// ─── Done ───
doc.end();
stream.on("finish", () => {
  console.log("PDF généré :", outputPath);
});
