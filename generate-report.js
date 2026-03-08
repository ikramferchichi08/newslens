const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");

const doc = new PDFDocument({
  size: "A4",
  margins: { top: 60, bottom: 60, left: 55, right: 55 },
  info: {
    Title: "NewsLens — Rapport Technique : Connexion Supabase & Analyse de Bias",
    Author: "Ikram Ferchichi — NewsLens Team",
    Subject: "Rapport technique du projet NewsLens",
  },
});

const outputPath = path.join(__dirname, "rapport_technique_newslens.pdf");
const stream = fs.createWriteStream(outputPath);
doc.pipe(stream);

// ─── Colors ──────────────────────────────────────────
const BLUE = "#2563EB";
const DARK = "#1E293B";
const GRAY = "#64748B";
const LIGHT_BG = "#F1F5F9";
const WHITE = "#FFFFFF";
const LEFT_COLOR = "#3B82F6";
const CENTER_COLOR = "#6B7280";
const RIGHT_COLOR = "#EF4444";

// ─── Helper Functions ────────────────────────────────
function heading(text, level = 1) {
  doc.moveDown(level === 1 ? 1.5 : 1);
  const sizes = { 1: 22, 2: 16, 3: 13 };
  doc
    .font("Helvetica-Bold")
    .fontSize(sizes[level] || 16)
    .fillColor(DARK)
    .text(text);
  if (level === 1) {
    doc.moveDown(0.3);
    doc
      .moveTo(doc.x, doc.y)
      .lineTo(doc.x + 485, doc.y)
      .strokeColor(BLUE)
      .lineWidth(2)
      .stroke();
  }
  doc.moveDown(0.5);
}

function paragraph(text) {
  doc.font("Helvetica").fontSize(10.5).fillColor(DARK).text(text, {
    lineGap: 4,
    align: "justify",
  });
  doc.moveDown(0.4);
}

function bullet(text, indent = 15) {
  doc
    .font("Helvetica")
    .fontSize(10.5)
    .fillColor(DARK)
    .text(`•  ${text}`, doc.x + indent, doc.y, {
      lineGap: 3,
      indent: -indent,
      width: 470 - indent,
    });
  doc.moveDown(0.2);
}

function codeBlock(code) {
  doc.moveDown(0.3);
  const startY = doc.y;
  // Measure text height first
  const textHeight = doc.font("Courier").fontSize(9).heightOfString(code, { width: 460 });
  // Draw background
  doc
    .roundedRect(doc.x, startY, 485, textHeight + 16, 4)
    .fill(LIGHT_BG);
  // Draw code text
  doc
    .font("Courier")
    .fontSize(9)
    .fillColor("#334155")
    .text(code, doc.x + 10, startY + 8, { width: 460 });
  doc.moveDown(0.5);
}

function tableRow(cells, isHeader = false) {
  const colWidths = [160, 100, 225];
  const startX = doc.x;
  const startY = doc.y;
  const font = isHeader ? "Helvetica-Bold" : "Helvetica";
  const bg = isHeader ? BLUE : null;
  const textColor = isHeader ? WHITE : DARK;

  if (bg) {
    doc.rect(startX, startY, 485, 20).fill(bg);
  }

  let x = startX;
  cells.forEach((cell, i) => {
    doc
      .font(font)
      .fontSize(9.5)
      .fillColor(textColor)
      .text(String(cell), x + 5, startY + 5, {
        width: colWidths[i] - 10,
        lineBreak: false,
      });
    x += colWidths[i];
  });

  if (!isHeader) {
    doc
      .moveTo(startX, startY + 20)
      .lineTo(startX + 485, startY + 20)
      .strokeColor("#E2E8F0")
      .lineWidth(0.5)
      .stroke();
  }

  doc.y = startY + 22;
}

// ═══════════════════════════════════════════════════════
//                    PAGE DE GARDE
// ═══════════════════════════════════════════════════════

doc.rect(0, 0, 595.28, 842).fill(DARK);

// Gradient bar
doc.rect(0, 320, 595.28, 6).fill(LEFT_COLOR);
doc.rect(198, 320, 199, 6).fill(CENTER_COLOR);
doc.rect(397, 320, 198, 6).fill(RIGHT_COLOR);

doc
  .font("Helvetica-Bold")
  .fontSize(42)
  .fillColor(WHITE)
  .text("NewsLens", 55, 200, { align: "center" });

doc
  .font("Helvetica")
  .fontSize(16)
  .fillColor("#94A3B8")
  .text("Media Bias Analysis Platform", 55, 260, { align: "center" });

doc.moveDown(6);

doc
  .font("Helvetica-Bold")
  .fontSize(18)
  .fillColor(WHITE)
  .text("Rapport Technique", 55, 370, { align: "center" });

doc
  .font("Helvetica")
  .fontSize(14)
  .fillColor("#94A3B8")
  .text("Connexion Supabase & Système d'Analyse de Bias", 55, 400, {
    align: "center",
  });

doc.moveDown(4);
doc
  .font("Helvetica")
  .fontSize(11)
  .fillColor("#94A3B8")
  .text("Réalisé par : Ikram Ferchichi", 55, 520, { align: "center" });
doc
  .font("Helvetica")
  .fontSize(11)
  .fillColor("#94A3B8")
  .text("Rôle : Data Engineer & Bias Analyst", 55, 540, { align: "center" });
doc
  .font("Helvetica")
  .fontSize(11)
  .fillColor("#64748B")
  .text("Date : 7 Mars 2026", 55, 580, { align: "center" });

doc
  .font("Helvetica")
  .fontSize(9)
  .fillColor("#475569")
  .text("Projet de fin d'études — Équipe NewsLens", 55, 750, { align: "center" });

// ═══════════════════════════════════════════════════════
//                TABLE DES MATIÈRES
// ═══════════════════════════════════════════════════════
doc.addPage();

heading("Table des Matières");
doc.moveDown(0.5);

const toc = [
  ["1.", "Contexte du Projet"],
  ["2.", "Architecture Technique"],
  ["3.", "Étape 1 — Connexion à Supabase"],
  ["4.", "Étape 2 — Analyse des Sources de Données"],
  ["5.", "Étape 3 — Migration de la Base de Données"],
  ["6.", "Étape 4 — Mise à Jour des Bias Scores"],
  ["7.", "Étape 5 — API REST pour les Articles"],
  ["8.", "Étape 6 — Interface Utilisateur (UI)"],
  ["9.", "Résultats & Statistiques"],
  ["10.", "Fichiers Créés / Modifiés"],
];

toc.forEach(([num, title]) => {
  doc
    .font("Helvetica")
    .fontSize(11)
    .fillColor(DARK)
    .text(`${num}  ${title}`, { indent: 10 });
  doc.moveDown(0.3);
});

// ═══════════════════════════════════════════════════════
//           1. CONTEXTE DU PROJET
// ═══════════════════════════════════════════════════════
doc.addPage();

heading("1. Contexte du Projet");
paragraph(
  "NewsLens est une plateforme intelligente d'agrégation de nouvelles avec analyse du biais médiatique. " +
  "C'est un projet de fin d'études universitaire. L'objectif principal est de permettre aux utilisateurs " +
  "de visualiser le biais politique (Left, Center, Right) de chaque article provenant de différentes sources médiatiques."
);

heading("Équipe", 2);
bullet("Khaled — Lead Developer & Technical Architect");
bullet("Haider — Frontend Developer & UX");
bullet("Malek — Backend Developer & AI Engineer");
bullet("Ikram — Data Engineer & Bias Analyst");

heading("Stack Technique", 2);
bullet("Frontend : Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui");
bullet("Backend : Next.js Route Handlers (serverless)");
bullet("Base de données : Supabase (PostgreSQL)");
bullet("Données : GDELT Global Knowledge Graph (GKG) — 77 500+ articles");
bullet("Sources de biais : Dataset Excel personnalisé (70 médias avec bias_score)");

// ═══════════════════════════════════════════════════════
//           2. ARCHITECTURE TECHNIQUE
// ═══════════════════════════════════════════════════════
heading("2. Architecture Technique");
paragraph(
  "Le système suit une architecture en couches :"
);

doc.moveDown(0.3);
codeBlock(
  "┌─────────────────────────────────────────────────┐\n" +
  "│              Interface (Next.js UI)              │\n" +
  "│  ArticlesFeed → ArticleCard → BiasBadge/BiasBar │\n" +
  "├─────────────────────────────────────────────────┤\n" +
  "│           API Routes (Next.js /api)              │\n" +
  "│  /api/articles  /api/update-bias  /api/health    │\n" +
  "├─────────────────────────────────────────────────┤\n" +
  "│        Client Supabase (SSR + Client)            │\n" +
  "│  src/lib/supabase/server.ts + client.ts          │\n" +
  "├─────────────────────────────────────────────────┤\n" +
  "│            Supabase PostgreSQL                   │\n" +
  "│  Tables: sources (6482) + articles (77 500+)     │\n" +
  "└─────────────────────────────────────────────────┘"
);

paragraph(
  "Le flux de données est : Supabase DB → Client Supabase (server.ts) → API Route → " +
  "React Component (fetch côté client) → Affichage avec indicateurs de biais."
);

// ═══════════════════════════════════════════════════════
//           3. CONNEXION À SUPABASE
// ═══════════════════════════════════════════════════════
doc.addPage();
heading("3. Étape 1 — Connexion à Supabase");

paragraph(
  "Le projet n'était pas connecté à Supabase. Il manquait le fichier .env.local et les fichiers client. " +
  "Voici les étapes réalisées :"
);

heading("3.1 Création du fichier .env.local", 3);
paragraph("Ce fichier contient les variables d'environnement nécessaires pour se connecter à Supabase :");

codeBlock(
  "NEXT_PUBLIC_SUPABASE_URL=https://keqvqgelphkslumzrcki.supabase.co\n" +
  "NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIs...\n" +
  "NEXT_PUBLIC_APP_URL=http://localhost:3000"
);

heading("3.2 Client Supabase côté serveur (server.ts)", 3);
paragraph(
  "Fichier : src/lib/supabase/server.ts — Utilise @supabase/ssr avec createServerClient " +
  "pour les Server Components et API Routes. Gère les cookies automatiquement via next/headers."
);

codeBlock(
  'import { createServerClient } from "@supabase/ssr";\n' +
  'import { cookies } from "next/headers";\n\n' +
  "export async function createClient() {\n" +
  "  const cookieStore = await cookies();\n" +
  "  return createServerClient(\n" +
  "    process.env.NEXT_PUBLIC_SUPABASE_URL!,\n" +
  "    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,\n" +
  "    { cookies: { getAll, setAll } }\n" +
  "  );\n" +
  "}"
);

heading("3.3 Client Supabase côté navigateur (client.ts)", 3);
paragraph(
  "Fichier : src/lib/supabase/client.ts — Utilise createBrowserClient pour les composants " +
  'marqués "use client".'
);

heading("3.4 Vérification de la connexion", 3);
paragraph(
  "Un endpoint /api/health a été créé pour tester la connexion. Résultat :"
);
codeBlock('{ "connected": true, "data": [{ "count": 6473 }] }');
paragraph("La connexion fonctionne : 6 473 sources trouvées dans la base Supabase.");

// ═══════════════════════════════════════════════════════
//           4. ANALYSE DES SOURCES
// ═══════════════════════════════════════════════════════
heading("4. Étape 2 — Analyse des Sources de Données");
paragraph("Deux sources de données ont été identifiées :");

heading("4.1 Base GDELT (dans Supabase)", 3);
bullet("6 482 sources (domaines de sites web comme foxnews.com, bbc.com, etc.)");
bullet("77 500+ articles avec : url, tone_score, positive_score, negative_score, themes, persons, organizations");
bullet("Les sources ne contenaient que id et name — pas de bias_score");

heading("4.2 Fichier Excel (NewsLens_Sources.xlsx)", 3);
bullet("70 médias internationaux manuellement annotés");
bullet("Chaque source a : bias_score (-3 à +3), factuality_score (1-5), url, country, category");
bullet("Basé sur AllSides, MBFC (Media Bias / Fact Check) et évaluation de l'équipe");

doc.addPage();
heading("4.3 Résultat du matching", 3);
paragraph(
  "Un endpoint d'analyse /api/analyze-sources a été créé pour comparer les deux datasets. " +
  "Résultat : 32 sources de l'Excel correspondent à des sources GDELT dans la base."
);

// Table of matched sources
tableRow(["Source", "Bias Score", "Direction"], true);
tableRow(["The Guardian", "-2", "Left"]);
tableRow(["HuffPost", "-2", "Left"]);
tableRow(["Al Jazeera", "-1", "Lean Left"]);
tableRow(["CNN", "-1", "Lean Left"]);
tableRow(["Independent", "-1", "Lean Left"]);
tableRow(["BBC News", "0", "Center"]);
tableRow(["CNBC", "0", "Center"]);
tableRow(["Forbes", "+1", "Lean Right"]);
tableRow(["Fox News", "+2", "Right"]);
tableRow(["Breitbart", "+3", "Far Right"]);

// ═══════════════════════════════════════════════════════
//           5. MIGRATION DB
// ═══════════════════════════════════════════════════════
heading("5. Étape 3 — Migration de la Base de Données");
paragraph(
  "La table sources n'avait que 2 colonnes (id, name). Il fallait ajouter les colonnes " +
  "pour stocker le bias. La migration SQL suivante a été exécutée dans le SQL Editor de Supabase :"
);

codeBlock(
  "ALTER TABLE sources ADD COLUMN IF NOT EXISTS bias_score FLOAT;\n" +
  "ALTER TABLE sources ADD COLUMN IF NOT EXISTS factuality_score FLOAT;\n" +
  "ALTER TABLE sources ADD COLUMN IF NOT EXISTS url TEXT;\n" +
  "ALTER TABLE sources ADD COLUMN IF NOT EXISTS country TEXT;\n" +
  "ALTER TABLE sources ADD COLUMN IF NOT EXISTS language TEXT;\n" +
  "ALTER TABLE sources ADD COLUMN IF NOT EXISTS category TEXT;\n\n" +
  "CREATE INDEX IF NOT EXISTS idx_sources_bias_score ON sources(bias_score);"
);

paragraph(
  "Fichier de migration enregistré : supabase/migrations/20260224000000_add_bias_to_sources.sql"
);

// ═══════════════════════════════════════════════════════
//           6. MISE À JOUR DES BIAS SCORES
// ═══════════════════════════════════════════════════════
heading("6. Étape 4 — Mise à Jour des Bias Scores");
paragraph("Deux stratégies ont été utilisées pour remplir les bias_score de toutes les sources :");

heading("6.1 Sources connues (Excel match) — 32 sources", 3);
paragraph(
  "Pour les sources qui correspondent au dataset Excel, le bias_score exact a été copié " +
  "directement depuis le fichier. Exemple : Fox News = +2 (Right), BBC = 0 (Center)."
);

heading("6.2 Sources inconnues (estimation par tone) — 6 450 sources", 3);
paragraph(
  "Pour les sources sans correspondance Excel, un bias_score estimé a été calculé " +
  "à partir de la moyenne du tone_score GDELT de leurs articles :"
);

codeBlock(
  "// Formule d'estimation :\n" +
  "avgTone = moyenne des tone_score des articles de la source\n" +
  "estimatedBias = clamp(avgTone / 5, -2, +2)\n\n" +
  "// Factualité estimée :\n" +
  "Si |avgTone| > 6 → factuality = 2 (faible)\n" +
  "Si |avgTone| > 3 → factuality = 3 (moyen)\n" +
  "Sinon           → factuality = 4 (bon)"
);

paragraph(
  "Note : Le tone_score GDELT mesure le sentiment, pas le biais politique. C'est une approximation, " +
  "pas une mesure exacte. Les 32 sources matchées avec l'Excel ont un score fiable."
);

// ═══════════════════════════════════════════════════════
//           7. API REST
// ═══════════════════════════════════════════════════════
doc.addPage();
heading("7. Étape 5 — API REST pour les Articles");

paragraph("L'API GET /api/articles retourne les articles enrichis avec les informations de biais :");

heading("7.1 Paramètres", 3);
bullet("page (défaut: 1) — Numéro de page pour la pagination");
bullet("limit (défaut: 20) — Nombre d'articles par page");
bullet('bias — Filtre optionnel : "left", "center", ou "right"');

heading("7.2 Logique de classification", 3);

codeBlock(
  "Bias Score → Label        → Couleur\n" +
  "─────────────────────────────────────\n" +
  "≤ -2.5    → Far Left      → #1D4ED8\n" +
  "≤ -1.5    → Left          → #3B82F6\n" +
  "≤ -0.5    → Lean Left     → #60A5FA\n" +
  "≤ +0.5    → Center        → #6B7280\n" +
  "≤ +1.5    → Lean Right    → #F87171\n" +
  "≤ +2.5    → Right         → #EF4444\n" +
  "> +2.5    → Far Right     → #B91C1C"
);

heading("7.3 Exemple de réponse", 3);
codeBlock(
  '{\n' +
  '  "articles": [{\n' +
  '    "id": 77003,\n' +
  '    "url": "https://www.foxnews.com/...",\n' +
  '    "published_at": "2026-03-07T01:15:00+00:00",\n' +
  '    "tone_score": 1.57,\n' +
  '    "source": {\n' +
  '      "name": "foxnews.com",\n' +
  '      "bias_score": 2,\n' +
  '      "bias_label": "Right",\n' +
  '      "bias_color": "#EF4444",\n' +
  '      "factuality_score": 3\n' +
  '    }\n' +
  '  }],\n' +
  '  "pagination": { "page": 1, "total": 78000 }\n' +
  '}'
);

// ═══════════════════════════════════════════════════════
//           8. INTERFACE UTILISATEUR
// ═══════════════════════════════════════════════════════
heading("8. Étape 6 — Interface Utilisateur (UI)");
paragraph("Trois composants React ont été créés pour afficher le biais :");

heading("8.1 BiasBadge", 3);
paragraph(
  "Badge coloré affichant le label et le score. Bleu pour Left, gris pour Center, rouge pour Right. " +
  "7 niveaux de couleur distincts selon le score."
);

heading("8.2 BiasBar", 3);
paragraph(
  "Barre horizontale avec un dégradé bleu → gris → rouge et un indicateur circulaire " +
  "positionné selon le bias_score de la source (-3 à gauche, +3 à droite)."
);

heading("8.3 FactualityScore", 3);
paragraph(
  "Affichage en points verts (remplis/vides) du score de factualité de 1 à 5."
);

heading("8.4 ArticleCard", 3);
paragraph(
  "Carte complète par article affichant : titre extrait de l'URL, badge de biais, nom de la source, " +
  "catégorie, date, pays, barre de biais, score de factualité, tone_score et thèmes GDELT."
);

heading("8.5 ArticlesFeed", 3);
paragraph(
  "Page principale avec : boutons de filtre All/Left/Center/Right, barre de distribution du biais " +
  "sur la page courante, grille responsive de cartes (3 colonnes), et pagination."
);

// ═══════════════════════════════════════════════════════
//           9. RÉSULTATS
// ═══════════════════════════════════════════════════════
doc.addPage();
heading("9. Résultats & Statistiques");

doc.moveDown(0.3);
tableRow(["Métrique", "Valeur", "Détail"], true);
tableRow(["Total sources", "6 482", "Domaines de médias uniques"]);
tableRow(["Sources avec bias Excel", "32", "Bias vérifié (AllSides/MBFC)"]);
tableRow(["Sources avec bias estimé", "6 450", "Basé sur tone_score GDELT"]);
tableRow(["Total articles", "78 000+", "Articles GDELT indexés"]);
tableRow(["Articles avec bias", "78 000+", "Tous via leur source"]);
tableRow(["Endpoints API", "6", "health, articles, inspect, check-bias, etc."]);
tableRow(["Composants UI", "5", "BiasBadge, BiasBar, Factuality, Card, Feed"]);

heading("Distribution du Biais (sources connues)", 2);
doc.moveDown(0.3);

// Visual bias bar
const barY = doc.y;
const barWidth = 400;
const barHeight = 30;
const barX = 90;

// Left section (blue)
doc.rect(barX, barY, barWidth * 0.3, barHeight).fill(LEFT_COLOR);
doc.font("Helvetica-Bold").fontSize(10).fillColor(WHITE)
  .text("Left", barX + 10, barY + 9, { width: barWidth * 0.3 - 20 });

// Center section (gray)
doc.rect(barX + barWidth * 0.3, barY, barWidth * 0.2, barHeight).fill(CENTER_COLOR);
doc.font("Helvetica-Bold").fontSize(10).fillColor(WHITE)
  .text("Center", barX + barWidth * 0.3 + 5, barY + 9, { width: barWidth * 0.2 - 10 });

// Right section (red)
doc.rect(barX + barWidth * 0.5, barY, barWidth * 0.5, barHeight).fill(RIGHT_COLOR);
doc.font("Helvetica-Bold").fontSize(10).fillColor(WHITE)
  .text("Right", barX + barWidth * 0.5 + 10, barY + 9, { width: barWidth * 0.5 - 20 });

doc.y = barY + barHeight + 20;

// ═══════════════════════════════════════════════════════
//           10. FICHIERS
// ═══════════════════════════════════════════════════════
heading("10. Fichiers Créés / Modifiés");
doc.moveDown(0.3);

const files = [
  [".env.local", "Créé", "Variables d'environnement Supabase"],
  ["src/lib/supabase/server.ts", "Créé", "Client Supabase côté serveur"],
  ["src/lib/supabase/client.ts", "Créé", "Client Supabase côté navigateur"],
  ["src/app/api/health/route.ts", "Créé", "Test de connexion DB"],
  ["src/app/api/articles/route.ts", "Créé", "API articles avec bias"],
  ["src/app/api/test-db/route.ts", "Créé", "Inspection de la DB"],
  ["src/app/api/update-bias-batch/route.ts", "Créé", "Mise à jour batch des bias"],
  ["src/components/stories/bias-indicators.tsx", "Créé", "BiasBadge, BiasBar, Factuality"],
  ["src/components/stories/article-card.tsx", "Créé", "Carte d'article avec bias"],
  ["src/components/stories/articles-feed.tsx", "Créé", "Feed principal avec filtres"],
  ["src/app/page.tsx", "Modifié", "Page d'accueil avec ArticlesFeed"],
  ["src/app/layout.tsx", "Modifié", "Titre et description mis à jour"],
  ["supabase/migrations/20260224...sql", "Créé", "Migration SQL pour les colonnes bias"],
];

tableRow(["Fichier", "Action", "Description"], true);
files.forEach((row) => tableRow(row));

// Footer
doc.moveDown(2);
doc
  .moveTo(55, doc.y)
  .lineTo(540, doc.y)
  .strokeColor("#CBD5E1")
  .lineWidth(0.5)
  .stroke();
doc.moveDown(0.5);
doc
  .font("Helvetica")
  .fontSize(9)
  .fillColor(GRAY)
  .text(
    "Ce rapport a été généré automatiquement le 7 Mars 2026 dans le cadre du projet NewsLens.",
    { align: "center" }
  );

// ─── Finalize ────────────────────────────────────────
doc.end();

stream.on("finish", () => {
  console.log(`PDF generated: ${outputPath}`);
});
