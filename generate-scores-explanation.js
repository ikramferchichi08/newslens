const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");

const doc = new PDFDocument({
  size: "A4",
  margins: { top: 45, bottom: 45, left: 50, right: 50 },
  info: {
    Title: "NewsLens — Comment les Scores de Biais ont été Obtenus",
    Author: "Ikram Ferchichi",
  },
});

const outputPath = path.join(__dirname, "explication_scores.pdf");
const stream = fs.createWriteStream(outputPath);
doc.pipe(stream);

const BLUE = "#2563EB";
const DARK = "#1E293B";
const GRAY = "#64748B";
const W = 495;

function heading(text) {
  doc.moveDown(0.7);
  doc.font("Helvetica-Bold").fontSize(14).fillColor(BLUE).text(text);
  doc.moveDown(0.1);
  doc.moveTo(50, doc.y).lineTo(50 + W, doc.y).strokeColor(BLUE).lineWidth(1.5).stroke();
  doc.moveDown(0.4);
}

function para(text) {
  doc.font("Helvetica").fontSize(10).fillColor(DARK).text(text, { lineGap: 3.5, align: "justify" });
  doc.moveDown(0.2);
}

function boldPara(label, text) {
  doc.font("Helvetica-Bold").fontSize(10).fillColor(DARK).text(label, { continued: true });
  doc.font("Helvetica").fontSize(10).fillColor(DARK).text("  " + text, { lineGap: 3.5 });
  doc.moveDown(0.15);
}

// ═══════════════════════════════════════════
//  HEADER
// ═══════════════════════════════════════════
doc.rect(0, 0, 595, 85).fill(BLUE);
doc.font("Helvetica-Bold").fontSize(24).fillColor("#FFFFFF").text("NewsLens", 50, 20);
doc.font("Helvetica").fontSize(12).fillColor("#E0E7FF").text("Comment les scores de biais ont été obtenus", 50, 48);
doc.font("Helvetica").fontSize(8.5).fillColor("#CBD5E1").text("Ikram Ferchichi  ·  Mars 2026", 50, 67);

doc.y = 100;
doc.x = 50;

// ═══════════════════════════════════════════
//  1. Deux sources de données
// ═══════════════════════════════════════════
heading("1. Deux sources de données");

boldPara("Source A — Fichier Excel (NewsLens_Sources.xlsx) :",
  "70 médias annotés manuellement avec un bias_score (-3 à +3) et un factuality_score (1 à 5), " +
  "basés sur les évaluations de AllSides et Media Bias/Fact Check (MBFC)."
);

boldPara("Source B — Base GDELT (via Supabase) :",
  "6 482 sources et 77 500+ articles. Chaque article possède un tone_score " +
  "(score de tonalité calculé automatiquement par GDELT via analyse linguistique)."
);

// ═══════════════════════════════════════════
//  2. Matching
// ═══════════════════════════════════════════
heading("2. Matching Excel ↔ Base de données");

para(
  "On compare le nom de chaque source Excel avec les noms dans la base GDELT. " +
  "Résultat : 32 sources sur 70 trouvent une correspondance exacte. " +
  "Ces 32 sources reçoivent directement le bias_score et factuality_score du fichier Excel."
);

doc.moveDown(0.2);

// Mini table
const tX = 80;
let tY = doc.y;
const rowH = 20;
doc.rect(tX, tY, 400, rowH).fill(BLUE);
doc.font("Helvetica-Bold").fontSize(8.5).fillColor("#FFF");
doc.text("Catégorie", tX + 8, tY + 5, { width: 200 });
doc.text("Nombre", tX + 220, tY + 5, { width: 80 });
doc.text("Méthode", tX + 300, tY + 5, { width: 100 });
tY += rowH;

const rows = [
  ["Sources avec correspondance Excel", "32", "Biais exact"],
  ["Sources sans correspondance", "6 450", "Estimation tone"],
  ["Total sources enrichies", "6 482", "100 %"],
];
rows.forEach(([a, b, c], i) => {
  doc.rect(tX, tY, 400, rowH).fill(i % 2 === 0 ? "#F8FAFC" : "#FFF");
  doc.font("Helvetica").fontSize(8.5).fillColor(DARK);
  doc.text(a, tX + 8, tY + 5, { width: 200 });
  doc.font("Helvetica-Bold").text(b, tX + 220, tY + 5, { width: 80 });
  doc.font("Helvetica").fillColor(GRAY).text(c, tX + 300, tY + 5, { width: 100 });
  tY += rowH;
});
doc.y = tY + 10;
doc.x = 50;

// ═══════════════════════════════════════════
//  3. Estimation
// ═══════════════════════════════════════════
heading("3. Estimation pour les 6 450 sources restantes");

para(
  "Pour chaque source sans annotation Excel, on calcule la moyenne du tone_score " +
  "de tous ses articles, puis on applique la formule :"
);

doc.moveDown(0.3);
const fY = doc.y;
doc.roundedRect(80, fY, 400, 38, 4).fill("#F0F9FF").stroke("#BFDBFE");
doc.font("Helvetica-Bold").fontSize(12).fillColor(BLUE)
  .text("bias_score  =  clamp( avgTone / 5 ,  -2 ,  +2 )", 80, fY + 11, { width: 400, align: "center" });
doc.y = fY + 48;
doc.x = 50;

boldPara("avgTone :", "moyenne arithmétique du tone_score de tous les articles de la source.");
boldPara("÷ 5 :", "normalisation — le tone GDELT va de ~-10 à +10, on ramène à ~-2 / +2.");
boldPara("clamp(-2, +2) :", "on borne le résultat pour éviter les extrêmes non vérifiés (pas de Far Left/Right estimé).");

// ═══════════════════════════════════════════
//  4. Classification
// ═══════════════════════════════════════════
heading("4. Classification finale en 7 catégories");

const levels = [
  { label: "Far Left",   range: "≤ -2.5",       color: "#1D4ED8" },
  { label: "Left",       range: "-2.5 à -1.5",  color: "#3B82F6" },
  { label: "Lean Left",  range: "-1.5 à -0.5",  color: "#60A5FA" },
  { label: "Center",     range: "-0.5 à +0.5",  color: "#6B7280" },
  { label: "Lean Right", range: "+0.5 à +1.5",  color: "#F87171" },
  { label: "Right",      range: "+1.5 à +2.5",  color: "#EF4444" },
  { label: "Far Right",  range: "> +2.5",        color: "#B91C1C" },
];

const barY = doc.y;
const segW = W / levels.length;
levels.forEach((b, i) => {
  doc.rect(50 + i * segW, barY, segW, 20).fill(b.color);
  doc.font("Helvetica-Bold").fontSize(6.5).fillColor("#FFF")
    .text(b.label, 50 + i * segW, barY + 3, { width: segW, align: "center" });
  doc.font("Helvetica").fontSize(6).fillColor("#FFF")
    .text(b.range, 50 + i * segW, barY + 12, { width: segW, align: "center" });
});
doc.y = barY + 28;
doc.x = 50;

para(
  "Chaque article hérite du score de sa source. Le score numérique est converti " +
  "en label (ex: \"Lean Left\") et en couleur pour l'affichage dans l'interface."
);

// ═══════════════════════════════════════════
//  5. Résumé visuel
// ═══════════════════════════════════════════
heading("5. Résumé du processus");

doc.moveDown(0.2);
const steps = [
  { icon: "①", text: "Lecture du fichier Excel → 70 sources avec biais annoté" },
  { icon: "②", text: "Matching avec la base GDELT → 32 correspondances exactes" },
  { icon: "③", text: "Pour les 32 : insertion directe du bias_score Excel dans Supabase" },
  { icon: "④", text: "Pour les 6 450 autres : calcul avgTone → formule → bias_score estimé" },
  { icon: "⑤", text: "Résultat : 6 482 sources (100%) ont un bias_score → 77 500+ articles classifiés" },
];

steps.forEach((s) => {
  doc.font("Helvetica-Bold").fontSize(10).fillColor(BLUE).text(s.icon, { continued: true });
  doc.font("Helvetica").fontSize(10).fillColor(DARK).text("  " + s.text);
  doc.moveDown(0.15);
});

// Footer
doc.moveDown(1.5);
doc.moveTo(50, doc.y).lineTo(50 + W, doc.y).strokeColor("#E2E8F0").lineWidth(0.5).stroke();
doc.moveDown(0.4);
doc.font("Helvetica").fontSize(8).fillColor(GRAY)
  .text("NewsLens — Explication des Scores  ·  Ikram Ferchichi  ·  Mars 2026  ·  1 page", { align: "center" });

// Done
doc.end();
stream.on("finish", () => {
  console.log("PDF généré :", outputPath);
});
