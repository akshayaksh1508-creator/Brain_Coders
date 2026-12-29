import { describe, expect, it } from "vitest";
import { boardReducer, canLock, newBoard, viewBoard, type Board } from "../lib/board";
import { checkOutgoing } from "../lib/outgoing";
import { matchReplies } from "../lib/replies";
import type { Column } from "../lib/types";
import { FRESH_MESSAGES, FRESH_QUOTES } from "../evaluation/fresh";
import { MESSAGES } from "./messages";

const read = (message: string) => {
  const board = viewBoard(newBoard(message));
  const titles = (column: Column) => board.columns[column].filter((view) => view.label !== "missing").map((view) => view.title);
  return { confirmed: titles("confirmed"), provides: titles("provides"), ask: titles("ask"), excluded: titles("excluded") };
};
const settled = (message: string) => read(message).confirmed.join(" | ");

describe("work the client took back is never confirmed", () => {
  it.each([
    ["We need online booking. Actually, forget booking, just a phone number.", /booking/i],
    ["We need a gallery. The gallery can wait until next year.", /gallery/i],
    ["We need a blog and a map. The blog can wait till summer.", /blog/i],
    ["Please add a forum. My partner has vetoed the forum.", /forum/i],
    ["We need a gallery and a blog. We've dropped the blog.", /blog/i],
    ["We need a gallery and a blog. The blog is off the table.", /blog/i],
    ["We need a gallery and a blog. Hold off on the blog for now.", /blog/i],
    ["We need a gallery and a blog. We're not doing the blog this year.", /blog/i],
    ["We need a sticker for takeaway boxes. The sticker isn't urgent.", /sticker/i],
    ["We need an events page. The events page is less important, it can come later.", /events/i],
    ["Keep the blog, lose the forum. Add a careers page.", /forum/i],
    ["My sister says we need a chatbot but I don't think so.", /chatbot/i],
    ["I doubt we need a blog on the website at this point in time to be honest with you", /blog/i],
  ])("%s", (message, gone) => expect(settled(message)).not.toMatch(gone));
});

describe("the launch date is the one that goes with the launch", () => {
  it.each([
    ["The wedding is 14 Feb 2027 so the site must be live by 1 Jan 2027.", "1 Jan 2027", "14 Feb"],
    ["We open on 5 May 2027 and need the site live by 20 April 2027.", "20 April 2027", "5 May"],
    ["We can start from 1 March 2027 and need it live by 20 March 2027.", "20 March 2027", "by 1 March"],
    ["We'd like it live by 14 February 2027 because orders start on 7 February 2027.", "14 February 2027", "7 February"],
  ])("%s", (message, due, other) => {
    expect(settled(message)).toContain(due);
    expect(settled(message)).not.toContain(other);
  });
  it("says “Launch by”, not “Launch by from”", () => expect(settled("We need a gallery. Live from 1 March 2027.")).toContain("Launch by 1 March 2027"));
});

describe("everyday phrasing", () => {
  it.each(["Cancelling bookings online should be easy. We need a booking calendar.", "My last order was cancelled. We need a gallery.", "we need a gallery page that shows photos no bigger than 2mb each so it stays fast"])(
    "rules nothing out in: %s", (message) => expect(read(message).excluded).toEqual([]));
  it("reads “Park map” as a map of the park", () => expect(read("Park map and opening hours please.").confirmed).toEqual(["Park map", "Opening hours"]));
  it("reads a message typed without punctuation", () => {
    const board = read("we need a website with a gallery and a contact form no blog i will send photos maybe online ordering later budget 40k live by 5 march");
    expect(board.confirmed).toEqual(expect.arrayContaining(["Gallery page", "Contact form"]));
    expect([board.provides, board.excluded, board.ask[0]]).toEqual([["The photos"], ["Blog"], "Online ordering, maybe later"]);
  });
  it.each([
    ["We need a page with no ads that people can read on a phone while they travel", 1],
    ["We want a site that shows the work we will do this year for the city council", 1],
  ])("keeps one statement whole: %s", (message, sentences) => expect(viewBoard(newBoard(message)).sentences.flatMap((entry) => entry.sentence.clauses)).toHaveLength(sentences));
  it("takes “we agreed on” as asking for it", () => expect(read("We agreed on a home page, a products page and an enquiry form.").confirmed).toEqual(["Home page", "Products page", "Enquiry form"]));
  it("reads “three pages please:” as three pages", () => expect(read("Three pages please: home, about, contact.").confirmed).toEqual(["Home page", "About page", "Contact page"]));
  it("makes no card from “Oh”", () => {
    expect(read("We need a gallery. Oh, and a map.").confirmed).toEqual(["Gallery page", "Map"]);
    expect(read("We need a landing page. Oh and Instagram feed if it's easy.").ask).toEqual(["Instagram feed, maybe"]);
  });
  it("leaves no dash behind when the doubt is taken off", () => expect(read("We're thinking of a fresh logo – maybe something with a wheat stalk?").ask).toContain("Fresh logo, maybe"));
  it("lists what the client supplies, not who made it", () => {
    expect(read("I have good photos already, my husband took them. We need a gallery.").provides).toEqual(["The good photos"]);
    expect(read("We need a contact form. We shall furnish the text for all pages.").provides).toEqual(["The text for all pages"]);
    expect(read("Home and contact pages. Text is ready, I'll email it tonight.").provides).toEqual(["The text"]);
  });
  it("rules out the photos, not the card they are on", () => {
    const board = read("We need a menu card. No photos on the menu card please.");
    expect([board.confirmed, board.excluded]).toEqual([["Menu card"], ["Photos on the menu card"]]);
  });
});

describe("a quote as people really write it", () => {
  const FERN = "We need a gallery and a contact form. We might add online ordering later. I will send the photos. No blog.";
  const lock = (message: string) => boardReducer(newBoard(message), { type: "lockVersion", key: "test" })!.signedOff!;
  const issues = (message: string, quote: string) => checkOutgoing(lock(message), quote).map((alert) => alert.issue);
  it.each([
    "Included\n- Gallery page\n- Contact form\n\nNot included\n- Blog\n\nFrom you\n- Photos\n\nStill to decide\n- Online ordering",
    "We will design a photo gallery and a contact form. You will send the photos. No blog. Online ordering is not part of this quote, we can discuss it later.",
    "You will send us the photos for the gallery. We'll build the gallery and the contact form. No blog. We'll start next week and send you a first draft.",
    "We'd build you a gallery and a contact form. Please share the photos by email. We won't be adding a blog. If you decide on online ordering, we'll quote it separately.",
  ])("raises nothing for a quote that keeps the agreement: %s", (quote) => expect(issues(FERN, quote)).toEqual([]));
  it.each([
    ["Our photographer will visit and take the photos. Gallery and contact form. No blog.", /photos/],
    ["Included\n- Gallery page\n- Contact form\n- Photos\n\nNot included\n- Blog", /photos/],
    ["Included\n- Gallery page\n- Contact form\n- Online ordering\n\nNot included\n- Blog\n\nFrom you\n- Photos", /Online ordering is still open/],
    ["Gallery and contact form. You send photos. No blog. An Android app comes with it.", /app/],
    ["Gallery and contact form. You send photos. No blog. Once you approve, we will add a newsletter.", /newsletter/],
  ])("still warns about a real change: %s", (quote, about) => expect(issues(FERN, quote).join(" ")).toMatch(about));
  it("accepts a price split into instalments, and only when they add up", () => {
    const brief = "We need a menu page. Budget is ₹40,000.";
    expect(issues(brief, "Menu page for ₹40,000. Payment: ₹20,000 to start and ₹20,000 when it goes live.")).toEqual([]);
    expect(issues(brief, "Menu page for ₹40,000. Payment: ₹20,000 to start and ₹25,000 when it goes live.").join(" ")).toMatch(/quoted amount/);
  });
  it("shows the date that was written when it is the wrong one", () => {
    const [alert] = checkOutgoing(lock("We need a menu page. Live by 10 April 2027."), "Menu page, live by 10 May 2027.");
    expect([alert.kind, alert.line]).toEqual(["Missing", "live by 10 May 2027"]);
  });
  it.each([
    ["We will add SEO at no extra cost.", /seo/],
    ["Online ordering at no extra cost.", /Online ordering is still open/],
    ["When the site goes live, we'll add a newsletter.", /newsletter/],
    ["Once the gallery is live, we'll set up live chat.", /live chat/],
    ["We will also prepare Instagram designs.", /extra commitment/],
  ])("is not talked round by friendly wording: %s", (extra, about) => expect(issues(FERN, `Gallery and contact form. You send the photos. No blog. ${extra}`).join(" ")).toMatch(about));
  it.each([
    ["Gallery and an order form. You send the photos. No blog.", ["Include the agreed contact form."]],
    ["A gallery and a simple form. You send the photos. No blog.", []],
    ["Gallery page\n- Grid of pictures\n\nContact form\n- Name, email and message\n\nPhotos come from you. No blog.", []],
    ["1. Scope\n- Gallery\n- Contact form\n\n2. Exclusions\n- Blog\n\n3. Client responsibilities\n- Photos", []],
    ["Gallery aur contact form. Photos aap bhejenge. Blog nahi.", []],
  ])("knows what a line is about: %s", (quote, expected) => expect(issues(FERN, quote)).toEqual(expected));
  it("quotes a Hinglish draft as it was typed", () => expect(checkOutgoing(lock(FERN), "Gallery aur contact form.\nPhotos hum bhejenge.\nBlog nahi.").map((alert) => alert.line)).toEqual(["Photos hum bhejenge."]));
  it("gives one warning about the price of an itemised quote when no price was agreed", () =>
    expect(issues(FERN, "Gallery - ₹8,000\nContact form - ₹4,000\nTotal - ₹12,000\nYou send the photos. No blog.")).toEqual(["Check the quoted amount ₹12000."]));
  it("checks a very long quote without freezing", () => {
    const pages = Array.from({ length: 90 }, (_, index) => `Need page ${index} with photos and a map`).join("\n").slice(0, 4000);
    const version = lock(pages);
    const start = performance.now();
    checkOutgoing(version, "Page 0 with photos and a map, page 1. You will send photos. ".repeat(200).slice(0, 12000));
    // It took 39 seconds before each line was read only once.
    expect(performance.now() - start).toBeLessThan(6000);
  });
  it.each(FRESH_QUOTES.map((set) => [set.type, set] as const))("scores every fresh %s quote as expected", (_, { brief, type, clean, changed }) => {
    const version = boardReducer(newBoard(brief, type), { type: "lockVersion", key: "test" })!.signedOff!;
    for (const quote of clean) expect(checkOutgoing(version, quote), quote).toEqual([]);
    for (const [quote, about] of changed) expect(checkOutgoing(version, quote).map((alert) => `${alert.issue} ${alert.source?.title}`).join(" "), quote).toMatch(about);
  });
});

describe("replies become clean cards", () => {
  const board = viewBoard(newBoard(MESSAGES.kiln));
  const answers = (text: string) => Object.fromEntries(matchReplies(text, board).matches.map((match) => [match.cardId, [match.column, match.title]]));
  const id = (title: RegExp) => board.cards.find((view) => title.test(view.title))!.card.id;
  it("splits several answers written on one line", () => {
    const found = answers("no deposits, 15 march, budget 50000 rupees and yes let them book online");
    expect(found[id(/^Deposits/)][0]).toBe("excluded");
    expect(found[id(/^Launch date/)]).toEqual(["confirmed", "Live by 15 march"]);
    expect(found[id(/^Budget/)]).toEqual(["confirmed", "Budget: 50000 rupees"]);
    expect(found[id(/^Class booking/)]).toEqual(["confirmed", "Class booking on the site"]);
  });
  it("leaves out the words around the answer", () => {
    expect(answers("Budget wise we can go up to ₹60,000.")[id(/^Budget/)]).toEqual(["confirmed", "Budget: up to ₹60,000"]);
    expect(answers("And yes people should be able to book classes on the site.")[id(/^Class booking/)]).toEqual(["confirmed", "Class booking on the site"]);
  });
  it("keeps “Yes, by 15 March” as one answer", () => expect(answers("Yes, live by 15 March 2027")[id(/^Launch date/)][0]).toBe("confirmed"));
});

describe("locking the same board twice", () => {
  const locked = boardReducer(newBoard(MESSAGES.kiln), { type: "lockVersion", key: "one" }) as Board;
  it("does not add an identical version", () => {
    expect(canLock(locked, viewBoard(locked))).toBe(false);
    expect((boardReducer(locked, { type: "lockVersion", key: "two" }) as Board).versions).toHaveLength(1);
  });
  it("adds one once something has changed", () => {
    const card = viewBoard(locked).cards[0].card.id;
    const edited = boardReducer(locked, { type: "remove", id: card }) as Board;
    expect((boardReducer(edited, { type: "lockVersion", key: "two" }) as Board).versions).toHaveLength(2);
  });
});

it("never settles work a fresh message ruled out or left open", () => {
  for (const { text, type, never = [] } of FRESH_MESSAGES) {
    const titles = viewBoard(newBoard(text, type)).checklist.map((view) => view.title);
    for (const word of never) expect(titles.filter((title) => word.test(title)), text).toEqual([]);
  }
});
