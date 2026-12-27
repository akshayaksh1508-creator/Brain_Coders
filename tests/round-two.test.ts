import { expect, it } from "vitest";
import { newBoard, viewBoard } from "../lib/board";
import { boardToMarkdown, copyText } from "../lib/copy";
import { mask } from "../lib/mask";

it.each(["Printing is excluded.", "Printing will be excluded from the quote.", "Printing is out of scope."])("preserves %s in both exports", sentence => {
  const b = viewBoard(newBoard("Design a logo and packaging for our coffee beans. I will send the illustrations. " + sentence, "branding"));
  expect(b.columns.excluded.map(c=>c.title)).toContain("Printing");
  expect(copyText("brief", b)).toContain(sentence);
  expect(boardToMarkdown(b)).toContain(sentence);
  expect(copyText("checklist", b)).not.toMatch(/printing/i);
});

it("keeps routing local and distinguishes it from personal contact details", () => {
  const msg = "We need a repair booking form. Send enquiries to repairs@example.org. Call +91 90000 11111. Our site is https://example.com/repairs.";
  const b = viewBoard(newBoard(msg));
  expect(b.columns.confirmed.map(c=>c.title)).toContain("Enquiry destination");
  expect(b.columns.ask.map(c=>c.title)).not.toContain("Where form messages go");
  for(const text of [copyText("brief",b), boardToMarkdown(b)]) {
    expect(text).toContain("repairs@example.org");
    expect(text).not.toMatch(/90000|example.com/);
  }
  expect(copyText("checklist",b)).not.toMatch(/destination|@/);
  expect(mask(msg)).not.toMatch(/@|90000|example.com/);
  const other = viewBoard(newBoard("We need a contact form. My email is me@example.org."));
  expect(other.columns.ask.map(c=>c.title)).toContain("Where form messages go");
});

it("asks about parking once without promising it", () => {
  const b = viewBoard(newBoard("We need a class timetable. No online booking. Students keep asking where to park."));
  expect(b.columns.ask.filter(c=>c.title.includes("Parking"))).toHaveLength(1);
  expect(copyText("checklist",b)).not.toMatch(/parking|booking/i);
});

type Brief = [string, "website" | "branding" | "video", string, string, string, string, string];
// Name, project, client message, then expected terms in each board column.
const briefs: Brief[] = [
  ["Library","website","We need a searchable book catalogue and a library card application form. We will supply the book list. No online renewals.","catalog,form","book","renew",""],
  ["Sports club","website","Build a fixture calendar. We might add a members area next year. No ticket sales. I will provide the team photos.","calendar","photo","ticket","member"],
  ["Yoga studio","website","We need a class timetable. No online booking. Students keep asking where to park.","timetable","","book","parking"],
  ["Museum","website","We need an events page and a map. Budget ₹75,000. Launch by 14 August 2027. We will provide exhibit photos.","event,map","photo","",""],
  ["School chat","website","[10:10] Neha: Admission form chahiye.\n[10:11] Neha: Logo hum bhejenge.\n[10:12] Neha: Login nahi chahiye.","admission","logo","login|log in",""],
  ["Clinic","website","हमें संपर्क फॉर्म चाहिए। तस्वीरें हम भेजेंगे। ब्लॉग नहीं चाहिए।","contact","photo|image|picture","blog",""],
  ["Repair shop","website","We need a repair booking form. Send enquiries to repairs@example.org. Call +91 90000 11111. Our site is https://example.com/repairs.","booking,enquiry destination","","",""],
  ["Donation conflict","website","We need a donation page. No donation page. Please add an About page.","about","","","donation"],
  ["Recruitment","website","We need a careers page. We need a careers page. No candidate login. Our HR team will provide the job descriptions.","career","description","login|log in",""],
  ["Catering","website","We need a price list. Maybe offer delivery later. Customers keep asking whether meals contain gluten.","price","","","deliver,allerg|gluten"],
  ["Coffee packaging","branding","Design a logo and packaging for our coffee beans. I will send the illustrations. Printing is excluded.","logo,packag","illustration","print",""],
  ["Community theatre","branding","We need a poster and a flyer. No new logo. We will supply the cast photos. Budget £600.","poster,flyer","photo","logo",""],
  ["Law office","branding","Create a new logo. Keep our current logo unchanged. We need letterheads.","letterhead","","","logo"],
  ["Fitness identity","branding","We need a brand style guide. Customers mistake us for another fitness brand. We might want social media templates later.","guide","","","brand differentiation|competitor,template"],
  ["Stationery","branding","लोगो और बैनर चाहिए। फोटो हम भेजेंगे। पैकेजिंग नहीं चाहिए।","logo,banner","photo","packag|पैकेजिंग",""],
  ["Podcast trailer","video","We need a 45 second trailer. Actually make it 20 seconds. We will share the audio and script. No subtitles.","20","audio,script","subtitle",""],
  ["Recruiting film","video","We need a 2 minute recruitment film. We may add drone shots later. No narration. Most viewers watch on mute.","film","","narrat|voice","drone,caption|silent"],
  ["Event highlights","video","We need a 90 second highlights video and a 15 second teaser. I will supply the footage. No music.","90,15","footage","music",""],
  ["Tutorial","video","We need a screen recording tutorial with English captions. We will provide the script. No background music. Deadline 30 June 2027.","tutorial|recording,caption","script","music",""],
  ["Wedding edit","video","Shaadi ka video chahiye. Raw footage hum bhejenge. Voiceover nahi chahiye. Subtitles shayad baad mein.","video","footage","voice","subtitle"],
];

it.each(briefs)("sorts %s (%s)", (_name, project, message, ...expected) => {
  const b = viewBoard(newBoard(message, project));
  const columns = ["confirmed", "provides", "excluded", "ask"] as const;
  for (const [i, column] of columns.entries()) {
    const titles = b.columns[column].map(card => card.title).join(" ");
    for (const term of expected[i].split(",").filter(Boolean)) {
      expect(titles, column).toMatch(new RegExp(term, "i"));
    }
  }
  const markdown = boardToMarkdown(b);
  for (const card of b.checklist) {
    expect(markdown).toContain("- [ ] [Confirmed] " + card.title);
  }
});
