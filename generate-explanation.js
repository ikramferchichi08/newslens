const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");

const doc = new PDFDocument({
  size: "A4",
  margins: { top: 50, bottom: 50, left: 50, right: 50 },
  info: {
    Title: "NewsLens — Explication Technique : Bias Analysis Pipeline",
    Author: "Ikram Ferchichi",
  },
});

const outputPath = path.join(__dirname, "explication_bias_pipeline.pdf");
const stream = fs.createWriteStream(outputPath);
doc.pipe(stream);

// Colors
const BLUE = "#2563EB";
const DARK = "#1E293B";
const GRAY = "#64748B";
const LIGHT = "#F1F5F9";
const WHITE = "#FFFFFF";

// Helpers
function title(text) {
  doc.moveDown(1.2);
  doc.font("Helvetica-Bold").fontSize(20).fillColor(DARK).text(text);
  doc.moveDown(0.2);
  doc.moveTo(doc.x, doc.y).lineTo(doc.x + 495, doc.y).strokeColor(BLUE).lineWidth(2).stroke();
  doc.moveDown(0.6);
}

function subtitle(text) {
  doc.moveDown(0.8);
  doc.font("Helvetica-Bold").fontSize(14).fillColor(BLUE).text(text);
  doc.moveDown(0.4);
}

function sub2(text) {
  doc.moveDown(0.5);
  doc.font("Helvetica-Bold").fontSize(11.5).fillColor(DARK).text(text);
  doc.moveDown(0.3);
}

function para(text) {
  doc.font("Helvetica").fontSize(10.5).fillColor(DARK).text(text, { lineGap: 4, align: "justify" });
  doc.moveDown(0.3);
}

function bullet(text) {
  doc.font("Helvetica").fontSize(10.5).fillColor(DARK).text(`  •  ${text}`, { lineGap: 3 });
  doc.moveDown(0.15);
}

function code(text) {
  doc.moveDown(0.2);
  const h = doc.font("Courier").fontSize(9).heightOfString(text, { width: 470 });
  const y = doc.y;
  doc.roundedRect(doc.x, y, 495, h + 14, 4).fill(LIGHT);
  doc.font("Courier").fontSize(9).fillColor("#334155").text(text, doc.x + 12, y + 7, { width: 470 });
  doc.moveDown(0.4);
}

function tableHeader(cols, widths) {
  const y = doc.y;
  doc.rect(doc.x, y, 495, 22).fill(BLUE);
  let x = doc.x;
  cols.forEach((col, i) => {
    doc.font("Helvetica-Bold").fontSize(9.5).fillColor(WHITE).text(col, x + 5, y + 6, { width: widths[i] - 10, lineBreak: false });
    x += widths[i];
  });
  doc.y = y + 24;
}

function tableRow(cols, widths, highlight = false) {
  const y = doc.y;
  if (highlight) doc.rect(doc.x, y, 495, 20).fill("#F8FAFC");
  let x = doc.x;
  cols.forEach((col, i) => {
    doc.font("Helvetica").fontSize(9.5).fillColor(DARK).text(String(col), x + 5, y + 5, { width: widths[i] - 10, lineBreak: false });
    x += widths[i];
  });
  doc.moveTo(doc.x, y + 20).lineTo(doc.x + 495, y + 20).strokeColor("#E2E8F0").lineWidth(0.5).stroke();
  doc.y = y + 22;
}

function biasBar(x, y, score, label, color) {
  // small colored circle + label
  doc.circle(x + 6, y + 6, 6).fill(color);
  doc.font("Helvetica").fontSize(9).fillColor(DARK).text(`${label} (${score > 0 ? "+" : ""}${score})`, x + 16, y + 1);
}

// ════════════════════════════════════════════════════════
//                    PAGE DE TITRE
// ════════════════════════════════════════════════════════

doc.rect(0, 0, 595.28, 160).fill(DARK);
doc.font("Helvetica-Bold").fontSize(28).fillColor(WHITE).text("NewsLens", 50, 45, { align: "center" });
doc.font("Helvetica").fontSize(13).fillColor("#94A3B8").text("Explication Technique", 50, 85, { align: "center" });
doc.font("Helvetica").fontSize(11).fillColor("#64748B").text("Pipeline d'Analyse de Biais Médiatique", 50, 110, { align: "center" });

doc.y = 180;
doc.font("Helvetica").fontSize(10).fillColor(GRAY).text("Ikram Ferchichi — Data Engineer & Bias Analyst  |  7 Mars 2026", { align: "center" });

// ════════════════════════════════════════════════════════
//   PARTIE 1 : ANALYSE DES SOURCES
// ════════════════════════════════════════════════════════

title("1. Analyse des Sources : Excel vs GDELT");

subtitle("1.1 Les deux sources de données");

para("Le projet utilise deux datasets différents pour les sources médiatiques :");

doc.moveDown(0.3);
sub2("A) Base GDELT (déjà dans Supabase)");
bullet("6 482 sources identifiées par leur nom de domaine (ex: foxnews.com, bbc.com)");
bullet("77 500+ articles avec tone_score, themes, persons, organizations");
bullet("La table sources ne contenait que 2 colonnes : id et name");
bullet("Aucune information sur le biais politique des sources");

doc.moveDown(0.2);
sub2("B) Fichier Excel (data/NewsLens_Sources.xlsx)");
bullet("70 médias internationaux soigneusement annotés par l'équipe");
bullet("Chaque entrée contient : name, url, bias_score, factuality_score, country, category");
bullet("Les scores de biais viennent de AllSides.com et Media Bias/Fact Check (MBFC)");
bullet("Échelle : -3 (Far Left) à +3 (Far Right), 0 = Center");

subtitle("1.2 Comment fonctionne le matching ?");

para(
  "Pour associer les sources Excel aux sources GDELT, on extrait le nom de domaine " +
  "de l'URL de chaque source Excel et on le compare au champ name de la table sources :"
);

code(
  "// Extraction du domaine depuis l'URL Excel :\n" +
  'new URL("https://www.foxnews.com").hostname → "www.foxnews.com"\n' +
  '  .replace("www.", "") → "foxnews.com"\n\n' +
  "// Comparaison avec le name dans sources GDELT :\n" +
  '  source.name = "foxnews.com" → MATCH ✓\n' +
  '  source.name = "eurasiareview.com" → PAS DE MATCH ✗'
);

para("Résultat : 32 des 70 sources Excel correspondent à des sources dans la base GDELT.");

subtitle("1.3 Tableau des sources matchées (exemples)");
doc.moveDown(0.2);

const w1 = [120, 75, 80, 80, 140];
tableHeader(["Source", "Bias Score", "Direction", "Factualité", "Notes"], w1);
tableRow(["The Guardian", "-2", "Left", "4/5", "UK, AllSides: Left"], w1, true);
tableRow(["HuffPost", "-2", "Left", "3/5", "US, MBFC: Left"], w1);
tableRow(["Al Jazeera", "-1", "Lean Left", "4/5", "Qatar, AllSides: Lean Left"], w1, true);
tableRow(["CNN", "-1", "Lean Left", "4/5", "US, AllSides: Lean Left"], w1);
tableRow(["Independent", "-1", "Lean Left", "4/5", "UK, MBFC: Left-Center"], w1, true);
tableRow(["BBC News", "0", "Center", "5/5", "UK, AllSides: Center"], w1);
tableRow(["CNBC", "0", "Center", "4/5", "US, MBFC: Right-Center (minimal)"], w1, true);
tableRow(["Forbes", "+1", "Lean Right", "4/5", "US, MBFC: Right-Center"], w1);
tableRow(["Fox News", "+2", "Right", "3/5", "US, AllSides: Right"], w1, true);
tableRow(["Breitbart", "+3", "Far Right", "2/5", "US, MBFC: Extreme Right"], w1);

doc.moveDown(0.5);

// Visual spectrum
para("Spectre des biais (sources connues) :");
const specY = doc.y + 5;
const specX = 50;
const specW = 495;

// Draw gradient bar
doc.rect(specX, specY, specW * 0.20, 24).fill("#1D4ED8");
doc.rect(specX + specW * 0.20, specY, specW * 0.15, 24).fill("#3B82F6");
doc.rect(specX + specW * 0.35, specY, specW * 0.12, 24).fill("#60A5FA");
doc.rect(specX + specW * 0.47, specY, specW * 0.10, 24).fill("#6B7280");
doc.rect(specX + specW * 0.57, specY, specW * 0.12, 24).fill("#F87171");
doc.rect(specX + specW * 0.69, specY, specW * 0.15, 24).fill("#EF4444");
doc.rect(specX + specW * 0.84, specY, specW * 0.16, 24).fill("#B91C1C");

const labels = [
  { text: "Far Left", x: 0.10 },
  { text: "Left", x: 0.275 },
  { text: "Lean L", x: 0.41 },
  { text: "Center", x: 0.52 },
  { text: "Lean R", x: 0.63 },
  { text: "Right", x: 0.765 },
  { text: "Far Right", x: 0.92 },
];
labels.forEach((l) => {
  doc.font("Helvetica-Bold").fontSize(7.5).fillColor(WHITE)
    .text(l.text, specX + specW * l.x - 20, specY + 8, { width: 55, align: "center" });
});

doc.y = specY + 32;
doc.font("Helvetica").fontSize(8).fillColor(GRAY)
  .text("-3                                                                              0                                                                           +3", specX, doc.y, { width: specW });

// ════════════════════════════════════════════════════════
//   PARTIE 2 : MIGRATION DB
// ════════════════════════════════════════════════════════
doc.addPage();
title("2. Migration de la Base de Données");

subtitle("2.1 Problème");
para(
  "La table sources dans Supabase ne contenait que 2 colonnes (id, name). " +
  "Pour stocker les scores de biais et la factualité, il fallait ajouter de nouvelles colonnes."
);

sub2("Avant la migration :");
code(
  "Table sources :\n" +
  "┌────────┬──────────────────────────┐\n" +
  "│ id     │ name                     │\n" +
  "├────────┼──────────────────────────┤\n" +
  "│ 1      │ eurasiareview.com        │\n" +
  "│ 2      │ timeshighereducation.com │\n" +
  "│ 53     │ foxnews.com              │\n" +
  "└────────┴──────────────────────────┘"
);

subtitle("2.2 SQL exécuté");
para("Cette migration a été exécutée dans le SQL Editor de Supabase :");

code(
  "ALTER TABLE sources ADD COLUMN IF NOT EXISTS bias_score FLOAT;\n" +
  "ALTER TABLE sources ADD COLUMN IF NOT EXISTS factuality_score FLOAT;\n" +
  "ALTER TABLE sources ADD COLUMN IF NOT EXISTS url TEXT;\n" +
  "ALTER TABLE sources ADD COLUMN IF NOT EXISTS country TEXT;\n" +
  "ALTER TABLE sources ADD COLUMN IF NOT EXISTS language TEXT;\n" +
  "ALTER TABLE sources ADD COLUMN IF NOT EXISTS category TEXT;\n\n" +
  "-- Index pour des requêtes rapides par bias\n" +
  "CREATE INDEX IF NOT EXISTS idx_sources_bias_score ON sources(bias_score);"
);

sub2("Après la migration :");
code(
  "Table sources :\n" +
  "┌────┬─────────────┬───────────┬──────────────────┬──────┬─────────┬──────────┬──────────┐\n" +
  "│ id │ name        │bias_score │ factuality_score │ url  │ country │ language │ category │\n" +
  "├────┼─────────────┼───────────┼──────────────────┼──────┼─────────┼──────────┼──────────┤\n" +
  "│ 53 │ foxnews.com │ 2.0       │ 3.0              │ ...  │ US      │ EN       │ General  │\n" +
  "│568 │ bbc.com     │ 0.0       │ 5.0              │ ...  │ GB      │ EN       │ General  │\n" +
  "└────┴─────────────┴───────────┴──────────────────┴──────┴─────────┴──────────┴──────────┘"
);

subtitle("2.3 Pourquoi un index ?");
para(
  "L'index idx_sources_bias_score permet de filtrer rapidement les articles par direction " +
  "de biais (Left/Center/Right) sans scanner toute la table. C'est important avec 6 482 sources."
);

// ════════════════════════════════════════════════════════
//   PARTIE 3 : MISE À JOUR DES BIAS SCORES
// ════════════════════════════════════════════════════════
title("3. Mise à Jour des Bias Scores");

subtitle("3.1 Stratégie en 2 niveaux");
para("Toutes les 6 482 sources ont été mises à jour avec deux méthodes différentes :");

doc.moveDown(0.3);
sub2("Niveau 1 : Sources connues (32 sources) → Bias exact depuis l'Excel");

para(
  "Les sources présentes dans le fichier Excel reçoivent directement leur bias_score vérifié. " +
  "Ces scores proviennent de sources fiables (AllSides, Media Bias/Fact Check)."
);

code(
  "// Pour chaque source matchée avec l'Excel :\n" +
  "supabase.from('sources').update({\n" +
  "  bias_score: excelRow.bias_score,      // ex: 2 pour Fox News\n" +
  "  factuality_score: excelRow.factuality_score, // ex: 3\n" +
  "  url: excelRow.url,\n" +
  "  country: excelRow.country,\n" +
  "  category: excelRow.category,\n" +
  "}).eq('id', source.id);"
);

doc.addPage();
sub2("Niveau 2 : Sources inconnues (6 450 sources) → Estimation par tone_score");

para(
  "Pour les sources sans correspondance Excel, on utilise le tone_score moyen " +
  "des articles de GDELT comme approximation du biais. Le tone_score GDELT mesure " +
  "le sentiment global d'un article (positif ou négatif)."
);

sub2("Formule d'estimation :");
code(
  "// 1. Calculer la moyenne du tone des articles de la source\n" +
  "articles = SELECT tone_score FROM articles WHERE source_id = ?\n" +
  "avgTone = sum(tone_scores) / count\n\n" +
  "// 2. Convertir le tone (-10 à +10) en bias (-2 à +2)\n" +
  "//    On divise par 5 et on clamp entre -2 et +2\n" +
  "estimatedBias = Math.max(-2, Math.min(2, avgTone / 5))\n\n" +
  "// 3. Estimer la factualité\n" +
  "//    Plus le tone est extrême, moins c'est factuel\n" +
  "if |avgTone| > 6  → factuality = 2 (faible)\n" +
  "if |avgTone| > 3  → factuality = 3 (moyen)\n" +
  "sinon             → factuality = 4 (bon)"
);

sub2("Pourquoi diviser par 5 ?");
para(
  "Le tone_score GDELT va de -10 à +10, tandis que notre bias_score va de -3 à +3. " +
  "En divisant par 5, on obtient un mapping proportionnel. On limite à ±2 car l'estimation " +
  "par tone est moins fiable que les sources Excel (on ne veut pas de Far Left/Far Right estimé)."
);

sub2("Limites de cette approche :");
bullet("Le tone_score mesure le sentiment, PAS le biais politique");
bullet("Un article négatif sur un sujet triste n'est pas forcément biaisé");
bullet("Les 32 sources Excel sont fiables, les 6 450 estimées sont approximatives");
bullet("C'est un proxy : mieux que rien, mais à améliorer avec plus de données");

subtitle("3.2 Résultat final");
doc.moveDown(0.2);

const w2 = [180, 100, 215];
tableHeader(["Catégorie", "Nombre", "Méthode"], w2);
tableRow(["Sources avec bias Excel", "32", "Scores vérifiés (AllSides/MBFC)"], w2, true);
tableRow(["Sources estimées par tone", "6 450", "Moyenne tone_score des articles"], w2);
tableRow(["Total sources mises à jour", "6 482", "100% des sources"], w2, true);
tableRow(["Total articles accessibles", "78 000+", "Tous ont un bias via leur source"], w2);

// ════════════════════════════════════════════════════════
//   PARTIE 4 : API REST
// ════════════════════════════════════════════════════════
doc.addPage();
title("4. API REST : /api/articles");

subtitle("4.1 Endpoint");
code("GET /api/articles?page=1&limit=20&bias=left");

subtitle("4.2 Paramètres");
doc.moveDown(0.2);
const w3 = [100, 120, 275];
tableHeader(["Paramètre", "Défaut", "Description"], w3);
tableRow(["page", "1", "Numéro de page (pagination)"], w3, true);
tableRow(["limit", "20", "Nombre d'articles par page (max recommandé: 50)"], w3);
tableRow(["bias", "(tous)", 'Filtre : "left", "center", ou "right"'], w3, true);

subtitle("4.3 Comment fonctionne le filtre bias ?");
para("L'API joint la table articles avec sources et filtre selon le bias_score de la source :");

code(
  '// Requête Supabase :\n' +
  'supabase.from("articles").select(`\n' +
  '  id, url, published_at, tone_score, themes,\n' +
  '  sources!inner ( name, bias_score, factuality_score, category )\n' +
  '`)\n\n' +
  "// Filtrage par direction :\n" +
  'Si bias = "left"   → WHERE sources.bias_score < -0.5\n' +
  'Si bias = "center" → WHERE sources.bias_score BETWEEN -0.5 AND +0.5\n' +
  'Si bias = "right"  → WHERE sources.bias_score > +0.5'
);

subtitle("4.4 Classification des labels");
para("Chaque article reçoit un label et une couleur selon le bias_score de sa source :");

doc.moveDown(0.2);
const w4 = [100, 100, 100, 195];
tableHeader(["Bias Score", "Label", "Couleur", "Exemple de source"], w4);
tableRow(["≤ -2.5", "Far Left", "#1D4ED8 (bleu foncé)", "—"], w4, true);
tableRow(["-2.5 à -1.5", "Left", "#3B82F6 (bleu)", "The Guardian (-2)"], w4);
tableRow(["-1.5 à -0.5", "Lean Left", "#60A5FA (bleu clair)", "CNN (-1)"], w4, true);
tableRow(["-0.5 à +0.5", "Center", "#6B7280 (gris)", "BBC (0)"], w4);
tableRow(["+0.5 à +1.5", "Lean Right", "#F87171 (rouge clair)", "Forbes (+1)"], w4, true);
tableRow(["+1.5 à +2.5", "Right", "#EF4444 (rouge)", "Fox News (+2)"], w4);
tableRow(["> +2.5", "Far Right", "#B91C1C (rouge foncé)", "Breitbart (+3)"], w4, true);

subtitle("4.5 Exemple de réponse JSON");
code(
  '{\n' +
  '  "articles": [\n' +
  '    {\n' +
  '      "id": 77003,\n' +
  '      "url": "https://www.foxnews.com/entertainment/...",\n' +
  '      "published_at": "2026-03-07T01:15:00+00:00",\n' +
  '      "tone_score": 1.57,\n' +
  '      "country_name": "United States",\n' +
  '      "themes": ["KILL", "CRISISLEX_T03_DEAD", ...],\n' +
  '      "source": {\n' +
  '        "name": "foxnews.com",\n' +
  '        "bias_score": 2,\n' +
  '        "bias_label": "Right",\n' +
  '        "bias_color": "#EF4444",\n' +
  '        "factuality_score": 3,\n' +
  '        "category": "General"\n' +
  '      }\n' +
  '    }\n' +
  '  ],\n' +
  '  "pagination": {\n' +
  '    "page": 1, "limit": 20,\n' +
  '    "total": 78000, "totalPages": 3900\n' +
  '  }\n' +
  '}'
);

// ════════════════════════════════════════════════════════
//   PARTIE 5 : INTERFACE UI
// ════════════════════════════════════════════════════════
doc.addPage();
title("5. Interface Utilisateur (UI)");

subtitle("5.1 Vue d'ensemble");
para(
  "L'interface affiche les articles dans une grille responsive avec des indicateurs visuels de biais. " +
  "Elle est composée de 5 composants React :"
);

code(
  "Page d'accueil (page.tsx)\n" +
  "  └── ArticlesFeed\n" +
  "        ├── Boutons de filtre (All / Left / Center / Right)\n" +
  "        ├── Barre de distribution du biais\n" +
  "        ├── Grille de ArticleCard (×12 par page)\n" +
  "        │     ├── BiasBadge\n" +
  "        │     ├── BiasBar\n" +
  "        │     └── FactualityScore\n" +
  "        └── Pagination (Previous / Page X of Y / Next)"
);

subtitle("5.2 Composant BiasBadge");
para("Badge coloré qui affiche le label de biais et le score numérique.");

code(
  'Rendu : [  Right (+2)  ]  ← badge rouge\n' +
  '        [ Lean Left (-1) ] ← badge bleu clair\n' +
  '        [  Center (0)  ]  ← badge gris'
);
para("Chaque label a une couleur de fond et de texte adaptée pour la lisibilité (7 combinaisons).");

subtitle("5.3 Composant BiasBar");
para(
  "Barre horizontale avec un dégradé de couleur (bleu → gris → rouge) et un indicateur " +
  "circulaire blanc positionné selon le bias_score :"
);
code(
  "L ●━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ R\n" +
  "  bleu ←──── gris ────→ rouge\n\n" +
  "Position = ((score + 3) / 6) × 100%\n" +
  "  Score -3 → 0%   (tout à gauche)\n" +
  "  Score  0 → 50%  (centre)\n" +
  "  Score +3 → 100% (tout à droite)"
);

subtitle("5.4 Composant FactualityScore");
para("Score de factualité affiché en points verts remplis/vides sur 5 :");
code(
  "Factuality: ● ● ● ● ○  4/5  (bon)\n" +
  "Factuality: ● ● ● ○ ○  3/5  (moyen)\n" +
  "Factuality: ● ● ○ ○ ○  2/5  (faible)"
);

subtitle("5.5 Composant ArticleCard");
para("Carte complète pour chaque article, affichant :");
bullet("Titre (extrait automatiquement de l'URL de l'article)");
bullet("BiasBadge en haut à droite");
bullet("Nom de la source + catégorie + date de publication + pays");
bullet("BiasBar (position visuelle du biais)");
bullet("FactualityScore (points verts)");
bullet("Tone score GDELT (vert si positif, rouge si négatif)");
bullet("Thèmes GDELT formatés (ex: KILL → Kill, PUBLIC_TRANSPORT → Public Transport)");

doc.addPage();
subtitle("5.6 Composant ArticlesFeed");
para("Composant principal de la page, il gère :");

sub2("A) Filtres de biais :");
para(
  "4 boutons : All (tous), Left (bleu), Center (gris), Right (rouge). " +
  "Le filtre actif change de style et passe le paramètre bias à l'API."
);

sub2("B) Barre de distribution :");
para(
  "Barre horizontale montrant la proportion Left/Center/Right des articles " +
  "affichés sur la page courante. Calculée dynamiquement à chaque chargement."
);
code(
  "Exemple : ████████████████░░░░░░████████\n" +
  "          5 Left   3 Center   4 Right"
);

sub2("C) Grille responsive :");
para(
  "Les articles s'affichent dans une grille CSS Grid qui s'adapte à l'écran :\n" +
  "  - Mobile : 1 colonne\n" +
  "  - Tablette : 2 colonnes\n" +
  "  - Desktop : 3 colonnes"
);

sub2("D) Pagination :");
para(
  "Boutons Previous / Next avec affichage du numéro de page. " +
  "12 articles par page. Changer de filtre remet à la page 1."
);

sub2("E) État de chargement :");
para(
  "Pendant le chargement, 6 squelettes animés (Skeleton) s'affichent " +
  "à la place des cartes pour une meilleure expérience utilisateur."
);

// ════════════════════════════════════════════════════════
//   SCHÉMA RÉCAPITULATIF
// ════════════════════════════════════════════════════════
doc.moveDown(1);
subtitle("Schéma récapitulatif du pipeline complet");

code(
  "┌─────────────────┐    ┌─────────────────────┐\n" +
  "│  Excel (70       │    │  GDELT / Supabase   │\n" +
  "│  sources avec   │    │  (6482 sources,     │\n" +
  "│  bias_score)    │    │  77500+ articles)   │\n" +
  "└────────┬────────┘    └──────────┬──────────┘\n" +
  "         │                        │\n" +
  '         └──── MATCHING ──────────┘\n' +
  "                   │\n" +
  "         ┌─────────▼──────────┐\n" +
  "         │  32 sources →      │\n" +
  "         │  bias exact (Excel)│\n" +
  "         │                    │\n" +
  "         │  6450 sources →    │\n" +
  "         │  bias estimé       │\n" +
  "         │  (tone_score/5)    │\n" +
  "         └─────────┬──────────┘\n" +
  "                   │\n" +
  "         ┌─────────▼──────────┐\n" +
  "         │  API /api/articles │\n" +
  "         │  (join + filtre)   │\n" +
  "         └─────────┬──────────┘\n" +
  "                   │\n" +
  "         ┌─────────▼──────────┐\n" +
  "         │  UI: ArticlesFeed  │\n" +
  "         │  BiasBadge BiasBar │\n" +
  "         │  ArticleCard       │\n" +
  "         └────────────────────┘"
);

// Footer
doc.moveDown(1);
doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor("#CBD5E1").lineWidth(0.5).stroke();
doc.moveDown(0.5);
doc.font("Helvetica").fontSize(8.5).fillColor(GRAY)
  .text("NewsLens — Projet de fin d'études — Ikram Ferchichi — Mars 2026", { align: "center" });

doc.end();
stream.on("finish", () => console.log("PDF generated:", outputPath));
