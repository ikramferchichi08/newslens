export type CountryRecord = {
  country_code?: string | null;
  country_name?: string | null;
};

export type CountryOption = {
  value: string;
  label: string;
  count: number;
};

function normalize(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function titleCase(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

export function countryFilterValue(record: CountryRecord): string {
  if (record.country_code) return normalize(record.country_code);
  if (record.country_name) return normalize(record.country_name);
  return "";
}

export function countryFilterLabel(record: CountryRecord): string {
  if (record.country_name && record.country_name.trim()) return titleCase(record.country_name.trim());
  if (record.country_code && record.country_code.trim()) return record.country_code.trim().toUpperCase();
  return "Unknown";
}

export function normalizeCountryFilter(input: string): string {
  return normalize(input || "");
}

export function matchesCountry(record: CountryRecord, filter: string): boolean {
  if (!filter) return true;
  const normalizedFilter = normalizeCountryFilter(filter);
  const code = normalize(record.country_code || "");
  const name = normalize(record.country_name || "");
  return normalizedFilter === code || normalizedFilter === name;
}

export function buildCountryCatalog(records: CountryRecord[]): CountryOption[] {
  const counts = new Map<string, { label: string; count: number }>();

  for (const record of records) {
    const value = countryFilterValue(record);
    if (!value) continue;
    const label = countryFilterLabel(record);
    const current = counts.get(value);
    counts.set(value, {
      label: current?.label || label,
      count: (current?.count || 0) + 1,
    });
  }

  return [...counts.entries()]
    .map(([value, data]) => ({ value, label: data.label, count: data.count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}