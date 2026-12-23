import { z } from "zod";

export const AiItemSchema = z.object({
  topic: z.enum(["deadline", "budget", "content", "scope", "style", "hosting", "signoff", "feature"]),
  column: z.enum(["confirmed", "provides", "ask", "excluded"]),
  reading: z.enum(["confirmed", "exclusion", "unclear", "missing"]),
  title: z.string().trim().min(1).max(160),
  quote: z.string().max(400),
  question: z.string().max(300).optional(),
});

export const AiResponseSchema = z.object({
  items: z.array(AiItemSchema).max(40),
});

export type AiItem = z.infer<typeof AiItemSchema>;
export type AiResponse = z.infer<typeof AiResponseSchema>;

export interface ValidationResult {
  accepted: AiItem[];
  rejected: { item: AiItem; reason: string }[];
}

const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Validates Groq's structured output with Zod and rejects any quote not actually
 * found in the masked client message. Also prevents AI alone from confirming an
 * item that carries no supporting quote.
 */
export function validateAiOutput(raw: unknown, maskedSource: string): { ok: true; data: ValidationResult } | { ok: false; error: string } {
  const parsed = AiResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid AI response format" };
  }
  const sourceNorm = normalize(maskedSource);
  const accepted: AiItem[] = [];
  const rejected: { item: AiItem; reason: string }[] = [];

  for (const item of parsed.data.items) {
    const quoteTrimmed = item.quote.trim();
    if (item.reading === "missing") {
      if (item.column !== "ask") {
        rejected.push({ item, reason: "Missing items must stay in Ask" });
        continue;
      }
      accepted.push(item);
      continue;
    }
    if (!quoteTrimmed) {
      rejected.push({ item, reason: "Non-missing item has no quote" });
      continue;
    }
    if (!sourceNorm.includes(normalize(quoteTrimmed))) {
      rejected.push({ item, reason: "Quote was not found verbatim in the source message" });
      continue;
    }
    accepted.push(item);
  }
  return { ok: true, data: { accepted, rejected } };
}

/** Simple sliding-window rate limiter keyed by visitor IP. */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(private readonly maxHits = 10, private readonly windowMs = 60_000) {}

  allow(key: string, now = Date.now()): boolean {
    const cutoff = now - this.windowMs;
    const list = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);
    if (list.length >= this.maxHits) {
      this.hits.set(key, list);
      return false;
    }
    list.push(now);
    this.hits.set(key, list);
    return true;
  }
}
