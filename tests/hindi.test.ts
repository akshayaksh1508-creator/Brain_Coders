import { describe, expect, it } from "vitest";
import { boardReducer, newBoard, viewBoard, type Board } from "../lib/board";
import type { ProjectType } from "../lib/templates";
import { readable } from "../lib/readable";

const boardAfter = (start: Board, id: string, text: string) => boardReducer(start, { type: "edit", id, text })!;
const board = (text: string, type?: ProjectType) => viewBoard(newBoard(text, type));
const places = (text: string, type?: ProjectType) => board(text, type).cards.filter((view) => view.card.evidence.length).map((view) => `${view.column}: ${view.title}`);

describe("Hinglish and Hindi requests", () => {
  it.each([
    ["Menu page chahiye.", "confirmed", /menu/i],
    ["Menu page chaiye bhai", "confirmed", /menu/i],
    ["WhatsApp button lagana hai", "confirmed", /whatsapp/i],
    ["Login nahi chahiye", "excluded", /login/i],
    ["Blog mat daalo", "excluded", /blog/i],
    ["Shayad blog bhi chahiye", "ask", /blog/i],
    ["Online payment baad mein dekhenge", "ask", /payment/i],
    ["Photos main bhej dunga", "provides", /photos/i],
    ["Logo hum denge", "provides", /logo/i],
    ["15 January tak live chahiye", "confirmed", /15 January/i],
    ["गैलरी पेज चाहिए।", "confirmed", /gallery/i],
    ["ब्लॉग नहीं चाहिए।", "excluded", /blog/i],
    ["ऑनलाइन बुकिंग शायद बाद में।", "ask", /booking/i],
    ["फ़ोटो हम भेज देंगे।", "provides", /photos/i],
    ["हम एक नया लोगो और बैनर चाहते हैं", "confirmed", /logo/i],
    ["Hum online booking nahi chahte hain", "excluded", /booking/i],
    ["Delivery tracking agar budget mein aaye toh", "ask", /tracking/i],
    ["Modern vibe, lekin koi glitter ya sparkle nahi", "excluded", /glitter/i],
    ["Kya aap SSL setup bhi karte ho?", "ask", /ssl/i],
    ["Budget 40k tak, aur deadline 20 Feb", "confirmed", /20 Feb/i],
    ["पॉप‑अप नहीं चाहिए", "excluded", /pop/i],
    ["प्रोमो वीडियो चाहिए, संगीत बिना", "excluded", /music/i],
    ["Hosting kahan se?", "ask", /hosting/i],
    ["Budget 15,000 rupaye hai, gallery page chahiye", "confirmed", /gallery/i],
    ["१५ जनवरी तक तैयार चाहिए। गैलरी चाहिए।", "confirmed", /gallery/i],
  ])("%s goes to %s", (text, column, title) => {
    const cards = board(text).cards.filter((view) => view.card.evidence.length);
    expect(cards.map((view) => view.column)).toContain(column);
    expect(cards.some((view) => view.column === column && title.test(view.title))).toBe(true);
  });

  it("always quotes the client, never the English used to read it", () => {
    for (const text of ["Login nahi chahiye. Photos main bhej dunga.", "गैलरी पेज चाहिए। ब्लॉग नहीं चाहिए।", "Menu page chahiye aur blog nahi chahiye"]) {
      const quotes = board(text).cards.flatMap((view) => view.quotes);
      expect(quotes.length).toBeGreaterThan(1);
      for (const quote of quotes) expect(text).toContain(quote);
    }
  });

  it("never settles a sentence whose Hindi it did not fully read", () => {
    for (const text of ["Logo pasand nahi aaya pichhli jagah se.", "Ek choti shop hai Mumbai me electronics ki.", "Client ko purana logo pasand nahi aaya.", "Gallery ka kya karna hai aap batao.", "पुराना लोगो पसंद नहीं आया।", "Background music bina lyrics ke.", "Payment ka issue ho raha tha purani site me."]) {
      expect(places(text).filter((place) => !place.startsWith("ask"))).toEqual([]);
      expect(board(text).waiting + board(text).columns.ask.length).toBeGreaterThan(0);
    }
  });

  it("leaves ordinary English alone", () => {
    for (const text of ["We sell banana bread and yoga mats.", "The main page needs a map for me and my team.", "Do we need a hat shop? He is fine with it.", "Our cafe is called Chai Tak.", "Log in to the admin area."]) expect(readable(text).text).toBe(text);
  });

  it("warns when an edit changes a Hinglish promise, and accepts the same promise in English", () => {
    const edit = (text: string, draft: string) => {
      const start = newBoard(text);
      const card = viewBoard(start).cards.find((view) => view.card.evidence.length)!;
      return viewBoard(boardAfter(start, card.card.id, draft)).cards.find((view) => view.card.id === card.card.id)?.finding?.level ?? "none";
    };
    expect(edit("Shayad blog bhi chahiye.", "Blog")).toBe("review");
    expect(edit("Login nahi chahiye.", "Login for customers")).not.toBe("none");
    expect(viewBoard(newBoard("Shayad blog bhi chahiye.")).cards.find((view) => view.card.hedge)?.card.hedge).toBe("Shayad");
    expect(edit("15 January tak live chahiye.", "Live by 15 February")).toBe("review");
    expect(edit("Login nahi chahiye.", "No login")).toBe("none");
    expect(edit("Photos hum bhej denge.", "Photos")).toBe("none");
  });
});

describe("casual English", () => {
  it("reads what the blind chats showed it was missing", () => {
    expect(places("Got product pics, just need layout.").some((place) => /^provides: .*photos/i.test(place))).toBe(true);
    expect(places("We’ll send you all our brand colors and fonts.").some((place) => /^provides: .*colou?rs/i.test(place))).toBe(true);
    expect(places("Need a tagline. Do you do business cards too?", "branding").some((place) => /^ask: .*business cards/i.test(place))).toBe(true);
  });
  it("does not turn small talk or a matter of taste into work", () => {
    expect(places("We need a gallery page. Let’s chat.")).toEqual(["confirmed: Gallery page"]);
    expect(places("Something classy but not too flashy.").filter((place) => !place.startsWith("ask"))).toEqual([]);
  });
});

describe("branding and video requests", () => {
  it("reads deliverables, not only what is missing", () => {
    expect(places("We need a logo and business cards. Also letterheads. No mascot. Maybe packaging later.", "branding")).toEqual(
      expect.arrayContaining(["confirmed: Logo", "confirmed: Business cards", "confirmed: Letterheads", "excluded: Mascot", "ask: Packaging, maybe later"]),
    );
    const video = places("We need a 30 second teaser. Background music please. You write the script. I'll send the footage. No voiceover.", "video");
    for (const [column, title] of [["confirmed", /teaser/i], ["confirmed", /music/i], ["confirmed", /script/i], ["provides", /footage/i], ["excluded", /voiceover/i]] as const) expect(video.some((place) => place.startsWith(column) && title.test(place))).toBe(true);
  });
});
