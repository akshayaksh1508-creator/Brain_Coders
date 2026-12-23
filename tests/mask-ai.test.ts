import { describe, expect, it } from "vitest";
import { RateLimiter, validateAiOutput } from "../lib/aiReview";
import { maskPII, maskSummary } from "../lib/mask";

describe("maskPII", () => {
  it("masks phone numbers, email addresses, and links without touching prices or dates", () => {
    const raw = "Call +91 98765 43210 or email priya@northside.in. See https://example.com/menu. Budget ₹75,000 by 2027-03-15.";
    const res = maskPII(raw);
    expect(res.masked).toContain("[phone]");
    expect(res.masked).toContain("[email]");
    expect(res.masked).toContain("[link]");
    expect(res.masked).toContain("₹75,000");
    expect(res.masked).toContain("2027-03-15");
    expect(res.counts).toEqual({ phones: 1, emails: 1, links: 1 });
    expect(maskSummary(res.counts)).toBe("1 phone number, 1 email address, 1 link");
  });
});

describe("validateAiOutput", () => {
  it("rejects fabricated quotes and keeps verbatim quotes", () => {
    const source = "We need a menu page. We might take deposits later.";
    const result = validateAiOutput(
      {
        items: [
          { topic: "feature", column: "confirmed", reading: "confirmed", title: "Menu page", quote: "We need a menu page" },
          { topic: "feature", column: "confirmed", reading: "confirmed", title: "Checkout", quote: "We want full checkout" },
          { topic: "budget", column: "ask", reading: "missing", title: "Budget", quote: "" },
        ],
      },
      source,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.accepted.map((i) => i.title)).toEqual(["Menu page", "Budget"]);
      expect(result.data.rejected).toHaveLength(1);
      expect(result.data.rejected[0].item.title).toBe("Checkout");
    }
  });

  it("rejects malformed schemas with Zod", () => {
    const result = validateAiOutput({ items: [{ topic: "bogus" }] }, "hi");
    expect(result.ok).toBe(false);
  });

  it("enforces sliding-window rate limits", () => {
    const rl = new RateLimiter(2, 1000);
    expect(rl.allow("ip1", 100)).toBe(true);
    expect(rl.allow("ip1", 200)).toBe(true);
    expect(rl.allow("ip1", 300)).toBe(false);
    expect(rl.allow("ip1", 1200)).toBe(true);
  });
});
