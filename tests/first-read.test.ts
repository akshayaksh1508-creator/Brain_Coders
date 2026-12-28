import { describe, expect, it } from "vitest";
import { reviewMessage } from "../lib/review";

/** Messages people write without thinking about the app. Each one here was read wrongly before. */
const read = (message: string) => {
  const { cards } = reviewMessage(message);
  const titles = (home: string) => cards.filter((card) => card.home === home && card.reading !== "missing").map((card) => card.title);
  return { confirmed: titles("confirmed"), provides: titles("provides"), ask: titles("ask"), excluded: titles("excluded"), cards };
};

describe("work the client drops later", () => {
  it("reopens a shop when the client scraps it by a shorter name", () => {
    const { confirmed, ask } = read("We need an online store with 20 products. Actually scrap the store, just a catalogue with prices.");
    expect(confirmed).toEqual(["Catalogue with prices"]);
    expect(ask).toContain("Online store with 20 products");
  });
  it("leaves a card alone when only a detail with the same word is ruled out", () => {
    const { confirmed, excluded } = read("We need a blog for recipes. No blog comments.");
    expect(confirmed).toEqual(["Blog for recipes"]);
    expect(excluded).toEqual(["Blog comments"]);
  });
  it.each(["Actually, make it only English.", "Just English please.", "Keep the site in English only."])("asks which language after “%s”", (change) => {
    const { confirmed, ask } = read(`We need the site in English and Kannada. Home, products and contact pages. ${change}`);
    expect(confirmed).toEqual(["Home page", "Products page", "Contact page"]);
    expect(ask).toContain("In English and Kannada");
  });
});

describe("requests that don't start with we or I", () => {
  it.each([
    ["Getting married in May and want a website with a venue map and an RSVP form.", ["Venue map", "RSVP form"]],
    ["Running a small bakery in Pune and need a site with a menu and a contact form.", ["Menu page", "Contact form"]],
    ["Our housing society wants a notice board and a complaint form.", ["Notice board", "Complaint form"]],
    ["We need it rebuilt with a gallery and a contact form.", ["Gallery page", "Contact form"]],
    ["Can you update our menu page and add a gallery?", ["Update our menu page", "Gallery page"]],
    ["Fix the broken contact form.", ["Fix the broken contact form"]],
  ])("reads “%s”", (message, expected) => expect(read(message).confirmed).toEqual(expected));

  it("keeps a wish open when only the start of the sentence is in doubt", () =>
    expect(read("I'm thinking of a rebrand and want a new logo.").confirmed).toEqual([]));
  it.each(["Can we fix a call for tomorrow?", "Please update me by email.", "Our business wants more customers."])("adds no work for “%s”", (message) =>
    expect(read(message).confirmed).toEqual([]));
});

describe("dates, money and reasons", () => {
  it("doesn't read the word may as the month", () => {
    const { confirmed } = read("Launch by 10 February. Skip the pricing section for now, we may add it later on.");
    expect(confirmed).toContain("Launch by 10 February");
  });
  it.each(["We need it live by May.", "Launch in May please.", "Launch: May", "The site must be ready in May 2027."])("still sees the month in “%s”", (message) =>
    expect(read(message).cards.find((card) => card.topic === "deadline")?.reading).toBe("unclear"));
  it.each([["We need a blog. 10k.", "Budget: 10k"], ["We need a blog. Rs 45,000 total.", "Budget: Rs 45,000"]])("finds the budget in “%s”", (message, title) =>
    expect([...read(message).confirmed, ...read(message).ask].some((entry) => entry.startsWith(title))).toBe(true));
  it("doesn't rule out the reason along with the thing", () =>
    expect(read("We need a gallery. No live chat, our partners hate it.").excluded).toEqual(["Live chat"]));
  it("names what must not be on the site", () => expect(read("We need a blog. Fee payment should not be on the website.").excluded).toEqual(["Fee payment"]));
});

describe("titles that read well", () => {
  it.each([
    ["Thinking about selling supplements also but not sure yet.", ["Selling supplements, maybe"]],
    ["Volunteers could sign up through the site, if that is easy to do.", ["Volunteers could sign up through the site, maybe"]],
    ["An Instagram feed would be cute but not essential.", ["Instagram feed, maybe"]],
  ])("shortens “%s”", (message, expected) => expect(read(message).ask).toEqual(expected));
  it("doesn't say page twice", () => expect(read("I just want a one page portfolio.").confirmed).toEqual(["One page portfolio"]));
  it("knows who supplies the report", () => expect(read("We need a blog. The annual report will be shared by our secretary.").provides).toEqual(["The annual report"]));
});
