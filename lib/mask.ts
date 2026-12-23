export interface MaskCounts {
  phones: number;
  emails: number;
  links: number;
}

export interface MaskResult {
  masked: string;
  counts: MaskCounts;
  total: number;
}

const URL_PATTERN = /\b(?:https?:\/\/|www\.)[^\s<>)"']+/gi;
const EMAIL_PATTERN = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g;
// Matches international or local phone numbers (7+ digits with optional +, spaces, hyphens, parens) while ignoring prices/dates like "40,000" or "2027".
const PHONE_PATTERN = /(?<![\w$€£₹])\+?\d(?:[\d\s().-]{5,}\d)(?![\w])/g;

function looksLikePhone(match: string): boolean {
  const digits = match.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return false;
  // Avoid masking plain comma-formatted money like "75,000" or "1,200,000"
  if (/^\d{1,3}(?:,\d{3})+$/.test(match.trim())) return false;
  // Avoid masking ISO dates like 2027-03-15
  if (/^\d{4}-\d{2}-\d{2}$/.test(match.trim())) return false;
  return true;
}

/** Mask phone numbers, email addresses and links in the browser before anything leaves it. */
export function maskPII(input: string): MaskResult {
  const counts: MaskCounts = { phones: 0, emails: 0, links: 0 };
  let masked = input;

  masked = masked.replace(URL_PATTERN, () => {
    counts.links += 1;
    return "[link]";
  });

  masked = masked.replace(EMAIL_PATTERN, () => {
    counts.emails += 1;
    return "[email]";
  });

  masked = masked.replace(PHONE_PATTERN, (match) => {
    if (!looksLikePhone(match)) return match;
    counts.phones += 1;
    return "[phone]";
  });

  return {
    masked,
    counts,
    total: counts.phones + counts.emails + counts.links,
  };
}

export function maskSummary(counts: MaskCounts): string {
  const parts: string[] = [];
  if (counts.phones) parts.push(`${counts.phones} phone ${counts.phones === 1 ? "number" : "numbers"}`);
  if (counts.emails) parts.push(`${counts.emails} email ${counts.emails === 1 ? "address" : "addresses"}`);
  if (counts.links) parts.push(`${counts.links} ${counts.links === 1 ? "link" : "links"}`);
  return parts.join(", ");
}
