/**
 * What can follow a dot without making it a web address: a file type, or the next sentence when the space was left out
 * ("a gallery.please add a map"). None of these is on the official list of domain endings. Anything else is hidden,
 * so a new kind of domain is never missed. Words such as "menu" and "website", and "zip" and "mov", are real endings, so
 * they are hidden too. Hiding a word too many is better than sending someone's address.
 */
const NOT_A_DOMAIN =
  "(?:png|jpe?g|gif|webp|svg|pdf|docx?|xlsx?|pptx?|txt|csv|psd|eps|mp[34]|wav|html?|css|jsx?|tsx?|json|" +
  "the|this|that|these|there|they|we|he|she|our|your|their|and|but|also|then|when|what|where|why|if|or|of|on|an|not|please|pls|plz|can|could|will|would|should|might|may|must|need|needs|want|wants|have|has|had|maybe|thanks|thank|budget|only|just|with|without|from|some|make|add|send|let|hi|hey|hello|" +
  "hum|main|mujhe|humein|hamein|hamara|hamari|mera|meri|aur|lekin|par|shayad|nahi|kya|aap|payment|login)";
const WORD = "[\\p{L}\\p{M}\\p{N}_-]";
const EMAIL = new RegExp(`[\\p{L}\\p{M}\\p{N}_.+-]+@${WORD}+(?:\\.${WORD}+)+`, "gu");
const LINK = new RegExp(
  `(?:https?:\\/\\/|www\\.)[^\\s<>"']+` +
    `|(?<!${WORD})(?:${WORD}+\\.)+(?!${NOT_A_DOMAIN}(?!${WORD}))(?:xn--[a-z0-9-]+|[a-z]{2,}|भारत)(?!${WORD})(?::\\d+)?(?:[/?#][^\\s<>"']*)?`,
  "giu",
);

/** Hides email addresses, links and phone numbers. Dates, prices and names stay as they are. */
export function mask(text: string): string {
  return text
    .replace(EMAIL, "[email]")
    .replace(LINK, (link) => `[link]${/[.,;!?)]+$/.exec(link)?.[0] ?? ""}`)
    .replace(/(?<![\w])(?:\+?\d|\(\d)(?:[(). -]*\d){7,}(?!\w)/g, (digits) => (/^\d{4}-\d\d-\d\d$|^\d{1,2}[.-]\d{1,2}[.-]\d{4}$/.test(digits) ? digits : "[phone]"));
}
