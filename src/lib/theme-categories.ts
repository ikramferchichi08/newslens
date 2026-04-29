export type ThemeCategoryKey = string;

export type TopicRecord = {
  themes?: string[] | null;
  persons?: string[] | null;
  organizations?: string[] | null;
};

export type ThemeCategoryOption = {
  value: string;
  label: string;
  count: number;
};

const TOPIC_RULES: Array<{ label: string; matchers: string[] }> = [
  {
    label: "Artificial Intelligence",
    matchers: ["SOC_EMERGINGTECH", "MACHINE_LEARNING", "ARTIFICIAL_INTELLIGENCE", "AI", "TECH", "DIGITAL", "SOFTWARE", "COMPUTING", "SEMICONDUCTOR", "INTERNET"],
  },
  {
    label: "Business & Markets",
    matchers: ["ECON", "BUSINESS", "MARKET", "STOCK", "FINANCE", "BANK", "TRADE", "PRICE", "INFLATION", "GDP", "RECESSION", "CURRENCY", "TAX"],
  },
  {
    label: "Health & Medicine",
    matchers: ["MEDICAL", "GENERAL_HEALTH", "HEALTH", "DISEASE", "HOSPITAL", "VACCINE", "PANDEMIC", "EPIDEMIC", "OUTBREAK"],
  },
  {
    label: "Politics",
    matchers: ["POLITIC", "GOVERNMENT", "POLICY", "PARLIAMENT", "STATE", "PROTEST", "LEGISLATION", "EPU_POLICY", "USPEC_POLICY"],
  },
  {
    label: "Conflict & Security",
    matchers: ["CONFLICT", "WAR", "ARMEDCONFLICT", "ATTACK", "BOMB", "SECURITY", "TERROR", "VIOLENCE", "MILITARY", "DEFENSE", "DEFENCE"],
  },
  {
    label: "Elections",
    matchers: ["ELECTION", "VOTE", "CAMPAIGN", "BALLOT", "POLL"],
  },
  {
    label: "Climate & Energy",
    matchers: ["CLIMATE", "ENV", "ENERGY", "CARBON", "OIL", "GAS", "DROUGHT", "FLOOD", "WEATHER", "EMISSION"],
  },
  {
    label: "Diplomacy",
    matchers: ["DIPLOMACY", "NEGOTIATION", "NEGOTIATIONS", "MEDIATION", "PEACE", "SANCTIONS", "EMBARGO", "TARIFF"],
  },
  {
    label: "Education",
    matchers: ["EDUCATION", "SCHOOL", "UNIVERSITY", "COLLEGE", "TEACHER", "STUDENT"],
  },
  {
    label: "Religion",
    matchers: ["POPE", "VATICAN", "CHURCH", "RELIGION", "CATHOLIC", "BISHOP"],
  },
  {
    label: "Immigration",
    matchers: ["IMMIGRATION", "MIGRATION", "REFUGEE", "ASYLUM", "BORDER"],
  },
  {
    label: "Crime & Justice",
    matchers: ["CRIME", "COURT", "JUDGE", "PROSECUTOR", "POLICE", "LEGAL", "LAWSUIT"],
  },
  {
    label: "Government",
    matchers: ["GENERAL_GOVERNMENT", "PUBLIC_SECTOR", "GOV", "ADMINISTRATION", "MINISTER", "PRESIDENT", "LEGISLATURE"],
  },
];

const SPECIAL_PERSON_TOPICS: Record<string, string[]> = {
  "donald trump": ["Donald Trump", "Trump Administration"],
  "pope francis": ["Pope Francis"],
  "pope leo": ["Pope Leo XIV"],
  "pope leo xiv": ["Pope Leo XIV"],
  "peter magyar": ["Péter Magyar"],
};

const NOISY_ENTITY_TOPICS = new Set([
  "Africa Naspers",
  "Los Angeles",
  "Lok Sabha",
  "Queen Camilla",
]);

const GENERIC_ORG_STOPWORDS = new Set([
  "associated press",
  "reuters",
  "afp",
  "bbc",
  "cnn",
  "fox news",
  "news",
  "department of the",
  "bureau of",
  "press",
  "media",
]);

const ALWAYS_KEEP_TOPICS = new Set([
  "Artificial Intelligence",
  "Business & Markets",
  "Climate & Energy",
  "Conflict & Security",
  "Crime & Justice",
  "Diplomacy",
  "Donald Trump",
  "Education",
  "Elections",
  "Government",
  "Health & Medicine",
  "Immigration",
  "Politics",
  "Pope Francis",
  "Pope Leo XIV",
  "Péter Magyar",
  "Religion",
  "Trump Administration",
]);

function stripDiacritics(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function slugify(value: string): string {
  return stripDiacritics(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function titleCaseToken(token: string): string {
  if (!token) return "";
  if (/^[A-Z0-9&.-]+$/.test(token) && token.length <= 4) return token.toUpperCase();
  if (token.length <= 2) return token.toUpperCase();
  return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
}

function normalizeEntityName(input: string): string {
  const cleaned = input
    .trim()
    .replace(/["'`]/g, "")
    .replace(/[\s_]+/g, " ")
    .replace(/\s+/g, " ");

  if (!cleaned) return "";

  return cleaned
    .split(" ")
    .map((part) => titleCaseToken(part.replace(/[^\p{L}\p{N}&.-]/gu, "")))
    .filter(Boolean)
    .join(" ");
}

function isGenericOrganization(name: string): boolean {
  const normalized = slugify(name).replace(/-/g, " ");
  return GENERIC_ORG_STOPWORDS.has(normalized) || normalized.length < 3;
}

function normalizeTheme(theme: string): string {
  return theme ? theme.trim().toUpperCase().replace(/\s+/g, "_") : "";
}

function normalizeThemeList(themes: string[]): string[] {
  return [...new Set((themes || []).map(normalizeTheme).filter(Boolean))];
}

function topicRulesForThemes(themes: string[]): string[] {
  const normalized = normalizeThemeList(themes);

  for (const rule of TOPIC_RULES) {
    const hit = rule.matchers.some((matcher) => normalized.some((theme) => theme.includes(matcher)));
    if (hit) return [rule.label];
  }

  return [];
}

function specialTopicsForPerson(name: string): string[] {
  const key = slugify(name).replace(/-/g, " ");
  return SPECIAL_PERSON_TOPICS[key] || [];
}

export function buildEntityEligibility(records: TopicRecord[]): Set<string> {
  const counts = new Map<string, number>();

  for (const record of records) {
    const seen = new Set<string>();

    for (const person of record.persons || []) {
      const normalized = normalizeEntityName(person);
      if (!normalized || normalized.split(" ").length < 2) continue;
      seen.add(`p:${normalized}`);
    }

    for (const key of seen) {
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }

  const eligible = new Set<string>();
  for (const [key, count] of counts.entries()) {
    if (count >= 5) eligible.add(key);
  }

  return eligible;
}

export function extractTopicLabels(record: TopicRecord, eligibleEntities?: Set<string>): string[] {
  const topics = new Set<string>();

  for (const label of topicRulesForThemes(record.themes || [])) {
    topics.add(label);
  }

  const persons = [...new Set((record.persons || []).map(normalizeEntityName).filter((value) => value && value.split(" ").length >= 2))];
  for (const person of persons) {
    const key = `p:${person}`;
    const special = specialTopicsForPerson(person);
    if (special.length > 0) {
      for (const topic of special) {
        topics.add(topic);
      }
      topics.add(person);
      continue;
    }

    if (!eligibleEntities || eligibleEntities.has(key)) {
      topics.add(person);
    }
  }

  return [...topics].slice(0, 5);
}

export function buildTopicCatalog(records: TopicRecord[]): ThemeCategoryOption[] {
  const eligibleEntities = buildEntityEligibility(records);
  const counts = new Map<string, number>();

  for (const record of records) {
    const labels = extractTopicLabels(record, eligibleEntities);
    for (const label of new Set(labels)) {
      counts.set(label, (counts.get(label) || 0) + 1);
    }
  }

  return [...counts.entries()]
    .map(([label, count]) => ({
      value: slugify(label),
      label,
      count,
    }))
    .filter((option) => option.count >= 3 || ALWAYS_KEEP_TOPICS.has(option.label))
    .filter((option) => !NOISY_ENTITY_TOPICS.has(option.label))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function getThemeDisplayName(topic: string): string {
  return normalizeEntityName(topic) || topic;
}

export function normalizeThemeCategoryFilter(input: string): string {
  return slugify(input);
}

export function categoriesForThemes(themes: string[]): string[] {
  return [...new Set((themes || []).map((theme) => normalizeEntityName(theme)).filter(Boolean))];
}

export function dominantThemeCategory(themes: string[]): string {
  const topics = categoriesForThemes(themes);
  return topics[0] || "OTHER";
}

export function matchesThemeCategory(themes: string[], category: string): boolean {
  if (!category) return true;
  const normalizedCategory = normalizeThemeCategoryFilter(category);
  const values = categoriesForThemes(themes).map((topic) => slugify(topic));
  return values.includes(normalizedCategory);
}

export function normalizeThemeCategoryKey(input: string): string {
  return slugify(input);
}

export function normalizeThemeRecord(record: TopicRecord): TopicRecord {
  return {
    themes: normalizeThemeList(record.themes || []),
    persons: [...new Set((record.persons || []).map(normalizeEntityName).filter(Boolean))],
    organizations: [...new Set((record.organizations || []).map(normalizeEntityName).filter(Boolean))],
  };
}
