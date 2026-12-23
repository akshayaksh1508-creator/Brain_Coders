// Reads amounts and dates, and finds statements that cannot both be true.
export const amounts = (s: string) =>
  [...s.matchAll(/\d[\d,]*(?:\.\d+)?\s*k?\b/gi)].map(([n]) =>
    /k$/i.test(n)
      ? parseFloat(n.replace(/,/g, "")) * 1000
      : +n.replace(/[,\s]/g, ""),
  );
export const currencies = (s: string) =>
  new Set(
    (
      s.match(/₹|\brs\b|\binr\b|rupees|\$|\busd\b|€|\beur\b|£|\bgbp\b/gi) || []
    ).map((c) =>
      /₹|rs|inr|rupees/i.test(c)
        ? "inr"
        : /\$|usd/i.test(c)
          ? "usd"
          : /€|eur/i.test(c)
            ? "eur"
            : "gbp",
    ),
  );
export function budgetsDisagree(parts: string[]) {
  if (currencies(parts.join(" ")).size > 1) return true;
  const most: number[] = [],
    ideal: number[] = [],
    plain: number[] = [];
  for (const p of parts) {
    const n = amounts(p);
    if (n.length > 1) ideal.push(...n);
    else if (/\b(?:prefer\w*|ideal\w*|target)\b/i.test(p)) ideal.push(...n);
    else if (/\b(?:max\w*|limit|most|up to)\b/i.test(p)) most.push(...n);
    else plain.push(...n);
  }
  const top = new Set(most),
    said = new Set(plain);
  if (top.size > 1 || said.size > 1) return true;
  if (plain.length && [...most, ...ideal].some((n) => !said.has(n)))
    return true;
  return most.length > 0 && ideal.some((n) => n > most[0]);
}

const month =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const names = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const real = (d: number, m: number, y: number) =>
  m > 0 && m < 13 && d > 0 && d <= new Date(y, m, 0).getDate();
type Day = { text: string; valid: boolean; day: string; year: string };
export function dates(s: string): Day[] {
  const out: Day[] = [];
  const add = (text: string, d: number, m: number, year = "") =>
    out.push({
      text: text.trim(),
      // Without a year, 29 February is allowed.
      valid: real(d, m, year ? +year : 2028),
      day: d + "/" + m,
      year,
    });
  const name = (s: string) => names.indexOf(s.slice(0, 3).toLowerCase()) + 1;
  for (const m of s.matchAll(
    RegExp(
      "\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? " + month + "\\b(?:,? (\\d{4}))?",
      "gi",
    ),
  ))
    add(m[0], +m[1], name(m[2]), m[3]);
  for (const m of s.matchAll(
    RegExp(
      "\\b" + month + " (\\d{1,2})(?:st|nd|rd|th)?(?!\\d)(?:,? (\\d{4}))?",
      "gi",
    ),
  ))
    add(m[0], +m[2], name(m[1]), m[3]);
  for (const m of s.matchAll(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g))
    add(m[0], +m[3], +m[2], m[1]);
  for (const m of s.matchAll(/\b(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/g)) {
    // Day first, unless only the American order can be a real date.
    const dayFirst = real(+m[1], +m[2], +m[3]) || !real(+m[2], +m[1], +m[3]);
    add(m[0], +m[dayFirst ? 1 : 2], +m[dayFirst ? 2 : 1], m[3]);
  }
  return out;
}
export const impossibleDate = (s: string) =>
  dates(s).find((d) => !d.valid)?.text;
export function datesDisagree(parts: string[]) {
  const all = parts.flatMap(dates);
  return all.some((a) =>
    all.some((b) => a.day !== b.day || (a.year && b.year && a.year !== b.year)),
  );
}

const filler = new Set(
  "we i you our my the a an do does not no don't dont need want require should must will please have any at launch for to be it also yes only is are of".split(
    " ",
  ),
);
const words = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .replace(/’/g, "'")
      .match(/[a-z']+/g)
      ?.filter((w) => !filler.has(w)) || [],
  );
export const refuses = (s: string) =>
  /\b(?:no|not|without|never)\b|n['’]t\b/i.test(s);
// "We need a blog" against "No blog".
export function opposite(a: string, b: string) {
  if (refuses(a) === refuses(b)) return false;
  const p = words(a),
    q = words(b);
  const [small, large] = p.size < q.size ? [p, q] : [q, p];
  return small.size > 0 && [...small].every((w) => large.has(w));
}
// In "no blog or login" the word "or" excludes both. It is not a doubt.
export const settleOr = (s: string) =>
  /\b(?:no|not|without|never)\b|n['’]t\b/i.test(s) &&
  !/\b(?:whether|either|sure|know|decided?)\b/i.test(s)
    ? s.replace(/\bor\b/gi, "and")
    : s;
export const noDecision =
  /\b(?:not (?:yet )?(?:decided|sure|certain|final(?:i[sz]ed)?|settled)|(?:have not|haven['’]t|hasn['’]t|has not) (?:yet )?(?:decided|thought|finali[sz]ed|confirmed)|undecided|still (?:thinking|deciding|discussing|checking|planning)|no idea|not yet|let (?:me|us) (?:check|think|ask|see|discuss|confirm|get back)|(?:will|['’]ll) (?:tell|inform|update|confirm|let you know|get back|check|decide|think|discuss|see)|get back to you|(?:do not|don['’]t) know|dunno|need(?:s)? to (?:check|discuss|think|ask|decide)|to be (?:decided|confirmed)|(?:you|u) decide|up to (?:you|u))\b/i;
