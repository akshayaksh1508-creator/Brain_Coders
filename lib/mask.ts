/** Hides email addresses, links and phone numbers. Dates, prices and names stay as they are. */
export function mask(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[email]")
    .replace(/(?:https?:\/\/|www\.)[^\s<>"']+|\b(?:[\w-]+\.)+(?:com|in|org|net|io|co|dev|app|me|shop|store|info|biz|edu|gov|ai)\b(?:\/[^\s<>"']*)?/gi, (link) => `[link]${/[.,;!?)]+$/.exec(link)?.[0] ?? ""}`)
    .replace(/(?<![\w])(?:\+?\d|\(\d)(?:[(). -]*\d){7,}(?!\w)/g, (digits) => (/^\d{4}-\d\d-\d\d$|^\d{1,2}[.-]\d{1,2}[.-]\d{4}$/.test(digits) ? digits : "[phone]"));
}
