import { describe, expect, it } from "vitest";
import { newBoard, viewBoard } from "../lib/board";
import { copyText } from "../lib/copy";
import type { ProjectType } from "../lib/templates";
import type { Column } from "../lib/types";

const cases: [number, ProjectType, string, number, Column, string][] = [
  [1, "website", "We need a homepage and a menu page. I will send the photos. No online payments. People keep asking which dishes contain nuts.", 2, "ask", "Allergen information"],
  [2, "branding", "We need a new logo and brand guidelines. We might need business cards later. No packaging. Customers confuse us with a nearby competitor.", 2, "ask", "Brand differentiation"],
  [3, "video", "We need a 30 second product video. We will supply the footage. No voiceover. Most viewers watch with the sound off.", 1, "ask", "Captions for silent viewing"],
  [4, "website", "Hume ek website chahiye. Gallery aur contact form chahiye. Photos hum bhejenge. Payment gateway nahi chahiye. Budget ₹25,000 hai.", 2, "provides", "photos"],
  [5, "website", "हमें वेबसाइट चाहिए। फोटो हम भेजेंगे। ऑनलाइन भुगतान नहीं चाहिए। लोग बार बार दुकान का पता पूछते हैं।", 0, "provides", "photos"],
  [6, "website", "We need a blog. Actually, no blog. Keep the contact form.", 1, "ask", "Blog page"],
  [7, "website", "Build a portfolio with a gallery. No login for visitors. Staff must sign in to upload photos.", 2, "confirmed", "Staff must sign in"],
  [8, "branding", "Please design a logo. Budget is ₹15,000. Deadline is 5 March 2027. We will provide the brand name.", 1, "confirmed", "15,000"],
  [9, "video", "Make three Instagram reels. We may want subtitles later. Do not include music.", 1, "ask", "Subtitles"],
  [10, "website", "[09:15] Maya: Need a booking page 😊\n[09:16] Maya: We might collect deposits later.\n[09:17] Maya: No checkout for now.", 1, "ask", "deposits"],
  [11, "website", "We need a contact form. Email hello@example.com or call +91 90000 00000. Our old site is https://example.org.", 1, "confirmed", "Contact form"],
  [12, "branding", "We want a logo and a colour palette. We already have a logo. Please keep our existing logo unchanged.", 1, "ask", "Logo direction"],
  [13, "video", "We need a training video. We will share the script and footage. We need English subtitles. No animation.", 2, "provides", "footage"],
  [14, "website", "We need Home, About and Contact pages. We need a contact page. We need a contact page.", 3, "confirmed", "Contact page"],
  [15, "website", "We need a shop. If the budget allows, add online payment. We will upload all products ourselves.", 1, "ask", "Online payment"],
  [16, "branding", "We need business cards and letterheads. Printing is not included. I will provide our logo.", 2, "excluded", "Printing"],
  [17, "video", "We need a 60 second film. Actually make it 15 seconds. Our budget is ₹40,000 maximum.", 1, "confirmed", "15 second film"],
  [18, "website", "Need a website.", 0, "ask", "Pages and features"],
  [19, "website", "We do not want a store, a cart or online payments. We only want a menu page.", 1, "confirmed", "Menu page"],
  [20, "website", "Build a bilingual website in English and Kannada. It must work with screen readers. Visitors struggle to read small text. We will provide translations.", 2, "ask", "Text readability"],
];

describe("client brief regressions", () => {
  it.each(cases)("brief %i (%s)", (id, project, message, expected, column, keyword) => {
    const board = viewBoard(newBoard(message, project));
    expect(board.checklist).toHaveLength(expected);
    const card = board.columns[column].find(c => c.title.toLowerCase().includes(keyword.toLowerCase()));
    expect(card).toBeDefined();
    if (id !== 18) expect(card!.quotes.length).toBeGreaterThan(0);
    const checklist = copyText("checklist", board);
    if (column !== "confirmed") expect(checklist.toLowerCase()).not.toContain(keyword.toLowerCase());
    if ([1,2,3,20].includes(id)) expect(board.questions.some(c => c.card.id === card!.card.id)).toBe(true);
    if (id === 4 || id === 5) expect(copyText("brief", board)).toMatch(/client provides (?:the )?photos/i);
    if (id === 12 || id === 16) expect(board.questions.map(c => c.title)).not.toContain("Logo formats & variants");
    if (id === 20) expect(checklist).toContain("Website in English and Kannada");
    if (id === 3) expect(board.questions.filter(c => /caption|subtitl/i.test(c.title))).toHaveLength(1);
    if (id === 5) expect(board.columns.ask.some(c => c.title.includes("Directions"))).toBe(true);
    if (id === 12) {
      expect(checklist).not.toMatch(/logo/i);
      expect(checklist).toContain("Colour palette");
      expect(card!.quotes).toHaveLength(2);
    }
    if (id === 13) expect(board.columns.provides.map(c => c.title)).toEqual(["The script", "The footage"]);
    if (id === 17) {
      expect(card!.quotes).toHaveLength(2);
      expect(checklist).not.toMatch(/60 second|40,000/);
    }
    if (id === 19) expect(board.columns.ask.map(c => c.title)).not.toContain("Online ordering");
  });

  it.each(["Actually make it 15 seconds?", "Maybe make it 15 seconds.", "Actually make it 15 seconds if possible."])("does not silently confirm %s", correction => {
    const board = viewBoard(newBoard("We need a 60 second film. " + correction, "video"));
    expect(board.checklist.map(c => c.title)).not.toContain("15 second film");
  });
  it("keeps separate durations for separate jobs", () => {
    const board = viewBoard(newBoard("We need a 30 second film. We also want a 15 second teaser.", "video"));
    expect(board.checklist.map(c => c.title)).toEqual(["30 second film", "15 second teaser"]);
  });
  it.each(["Photos hum nahi bhejenge.", "फोटो हम नहीं भेजेंगे।", "Photos hum shayad bhejenge."])("does not claim a promise for %s", text => {
    expect(viewBoard(newBoard(text)).columns.provides).toHaveLength(0);
  });
  it("keeps explicit exclusions above inferred needs", () => {
    const view = viewBoard(newBoard("No captions. People watch with the sound off.", "video"));
    expect(view.columns.ask.some(c => /caption/i.test(c.title))).toBe(false);
  });
  it("holds a logo request when the client forbids changes", () => {
    const view = viewBoard(newBoard("We need a new logo. Do not change the existing logo.", "branding"));
    expect(view.checklist).toHaveLength(0);
    expect(view.questions[0].title).toBe("Logo direction");
  });
});

describe("mixed-language clauses and inferred work", () => {
  it("separates a Hindi exclusion from an adjacent request", () => {
    const v = viewBoard(newBoard("30 सेकंड का प्रोमो वीडियो चाहिए, संगीत बिना, सिर्फ टेक्स्ट और क्लिप्स. 20/12 को भेज दूँगी रॉ फुटेज, आप एडिट कर देना.", "video"));
    expect(v.columns.excluded.map(c => c.title)).toContain("Music");
    expect(v.columns.provides.map(c => c.title)).toContain("The raw footage");
    expect(v.checklist.map(c => c.title)).toContain("30 second promo video");
    expect(copyText("checklist",v)).not.toMatch(/music|footage|20\/12/i);
  });
  it("asks for a performance target and clarifies numeric dates", () => {
    const v = viewBoard(newBoard("मोबाइल फ्रेंडली, जल्दी लोड हो. 10/12 तक डिलीवर कर देना, पर पॉप‑अप नहीं चाहिए."));
    expect(v.columns.ask.some(c=>c.card.topic==="deadline")).toBe(true);
    expect(v.checklist.map(c=>c.title)).toEqual(["Mobile-friendly layout"]);
  });
  it("does not treat a tentative music preference as a promise", () => {
    const v = viewBoard(newBoard("Background music bina lyrics ke.", "video"));
    expect(v.checklist).toHaveLength(0);
    expect(v.columns.ask.some(c=>/music/i.test(c.title))).toBe(true);
  });
});

it.each(["Guests always order the wrong size of thali.", "Customers often book the wrong slot.", "Our staff create the menu every morning."])("does not turn how things work now into a task: %s", (sentence) => {
  const view = viewBoard(newBoard(`We need a gallery. ${sentence}`));
  expect(view.checklist.map((card) => card.title)).toEqual(["Gallery page"]);
  expect(view.sentences[1].unused).toHaveLength(1);
});
