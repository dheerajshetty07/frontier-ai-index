/**
 * Normalize country fields and company names from mixed CSV/DB shapes
 * (e.g. lowercase "us", duplicate "us OpenAI" in Company).
 */

const FLAG_BY_NORMALIZED: Record<string, string> = {
  usa: "🇺🇸",
  us: "🇺🇸",
  "united states": "🇺🇸",
  uk: "🇬🇧",
  "united kingdom": "🇬🇧",
  "usa/uk": "🇺🇸🇬🇧",
  france: "🇫🇷",
  canada: "🇨🇦",
  china: "🇨🇳",
  japan: "🇯🇵",
  "south korea": "🇰🇷",
  india: "🇮🇳",
  "israel/usa": "🇮🇱",
  israel: "🇮🇱",
  singapore: "🇸🇬",
  uae: "🇦🇪",
  germany: "🇩🇪",
  switzerland: "🇨🇭",
  netherlands: "🇳🇱",
};

const LABEL_BY_NORMALIZED: Record<string, string> = {
  usa: "United States",
  us: "United States",
  "united states": "United States",
  uk: "United Kingdom",
  "united kingdom": "United Kingdom",
  "usa/uk": "USA / UK",
  france: "France",
  canada: "Canada",
  china: "China",
  japan: "Japan",
  "south korea": "South Korea",
  india: "India",
  "israel/usa": "Israel / USA",
  israel: "Israel",
  singapore: "Singapore",
  uae: "UAE",
  germany: "Germany",
  switzerland: "Switzerland",
  netherlands: "Netherlands",
};

function normalizeKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

/** 2-letter ISO country codes sometimes stored instead of full names */
const ISO2_TO_FLAG: Record<string, string> = {
  us: "🇺🇸",
  gb: "🇬🇧",
  uk: "🇬🇧",
  fr: "🇫🇷",
  ca: "🇨🇦",
  cn: "🇨🇳",
  jp: "🇯🇵",
  kr: "🇰🇷",
  in: "🇮🇳",
  il: "🇮🇱",
  sg: "🇸🇬",
  ae: "🇦🇪",
  de: "🇩🇪",
  ch: "🇨🇭",
  nl: "🇳🇱",
};

const ISO2_TO_LABEL: Record<string, string> = {
  us: "United States",
  gb: "United Kingdom",
  uk: "United Kingdom",
  fr: "France",
  ca: "Canada",
  cn: "China",
  jp: "Japan",
  kr: "South Korea",
  in: "India",
  il: "Israel",
  sg: "Singapore",
  ae: "UAE",
  de: "Germany",
  ch: "Switzerland",
  nl: "Netherlands",
};

export function getCountryDisplay(countryRaw: string | null | undefined): {
  flag: string;
  label: string;
} {
  const raw = (countryRaw ?? "").trim();
  if (!raw) return { flag: "🌐", label: "—" };

  const key = normalizeKey(raw);
  if (FLAG_BY_NORMALIZED[key]) {
    return {
      flag: FLAG_BY_NORMALIZED[key],
      label: LABEL_BY_NORMALIZED[key] ?? raw,
    };
  }

  if (raw.length === 2 && /^[a-z]{2}$/i.test(raw)) {
    const k = raw.toLowerCase();
    const flag = ISO2_TO_FLAG[k] ?? "🌐";
    const label = ISO2_TO_LABEL[k] ?? raw.toUpperCase();
    return { flag, label };
  }

  return { flag: "🌐", label: raw };
}

/**
 * Remove a leading country token accidentally duplicated in company names
 * (e.g. "us OpenAI" → "OpenAI").
 */
export function cleanCompanyDisplayName(name: string): string {
  let n = name.trim();
  const m = n.match(/^([a-z]{2})\s+(.+)$/i);
  if (!m) return n;
  const code = m[1].toLowerCase();
  const rest = m[2];
  if (ISO2_TO_FLAG[code] || FLAG_BY_NORMALIZED[code]) {
    return rest.trim();
  }
  return n;
}
