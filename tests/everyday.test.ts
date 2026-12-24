import { describe, expect, it } from "vitest";
import { reviewMessage } from "../lib/review";
import type { Column } from "../lib/types";

interface Cards {
  confirmed?: string[];
  provides?: string[];
  ask?: string[];
  excluded?: string[];
}

/** Everyday ways of asking for a website, with every card the client's own words should give. */
const MESSAGES: [message: string, cards: Cards][] = [
  // a list after "a site for …", with no "with"
  ["need a site for my cafe, home page and menu page", { confirmed: ["Home page", "Menu page"] }],
  ["We need a website for our gym - timetable, booking and a contact form", { confirmed: ["Timetable page", "Booking", "Contact form"] }],
  ["We need a website for our cafe, mainly menu and contact", { confirmed: ["Menu page", "Contact page"] }],
  ["Want a website for my gym, 3 pages", { confirmed: ["3 pages"] }],
  ["We need a site for our salon, simple and clean", { ask: ["Simple and clean feel"] }],
  // … but not when the words after the comma say something else
  ["We need a website for my shop, the old one is broken", {}],
  ["Need a site for our school, the Rose team and the Blue team", {}],
  ["Need a site for my cafe, bakery and shop", {}],
  ["Need a site for my cafe, open every day", {}],
  ["We need a website for our studio, similar to the Nike store", {}],

  // lists
  ["We need: home, services, contact", { confirmed: ["Home page", "Services page", "Contact page"] }],
  ["We need: 1) home 2) services 3) contact.", { confirmed: ["Home page", "Services page", "Contact page"] }],
  ["We need 1. home 2. services 3. contact", { confirmed: ["Home page", "Services page", "Contact page"] }],
  ["Pages: 1. Home 2. Services 3. Contact", { confirmed: ["Home page", "Services page", "Contact page"] }],
  ["We need home, about nd contact pages", { confirmed: ["Home page", "About page", "Contact page"] }],
  ["We need 5 pages, including home and menu", { confirmed: ["Home page", "Menu page"], ask: ["The other pages"] }],
  ["Please add: blog, gallery", { confirmed: ["Blog page", "Gallery page"] }],
  ["We need a menu page - with prices", { confirmed: ["Menu page - with prices"] }],
  ["We need a menu page (with prices)", { confirmed: ["Menu page (with prices)"] }],
  ["Need an online store for handmade candles, card payments, delivery across India", { confirmed: ["Online store for handmade candles, card payments, delivery across India"] }],
  ["We need it in phase 1. We can do phase 2. After that, a shop.", {}],
  ["Class 1. Painting is on Monday. Class 2. Drawing is on Friday.", {}],

  // words around a date
  ["We need a home page and menu page, live by 12 March 2027", { confirmed: ["Launch by 12 March 2027", "Home page", "Menu page"] }],
  ["We need a home page and menu page, and by 12 March 2027", { confirmed: ["Launch by 12 March 2027", "Home page", "Menu page"] }],
  ["We need a home page and menu page - by 12 March 2027", { confirmed: ["Launch by 12 March 2027", "Home page", "Menu page"] }],
  ["We need a home page and menu page, all by next month", { confirmed: ["Home page", "Menu page"], ask: ["Launch date"] }],
  ["We need a logo done by 12 March 2027", { confirmed: ["Launch by 12 March 2027", "Logo"] }],
  ["We need a sign up by 12 March 2027", { confirmed: ["Launch by 12 March 2027", "Sign up"] }],
  ["We need this live by 12 March 2027, with a menu page", { confirmed: ["Launch by 12 March 2027", "Menu page"] }],
  ["Need in 1 week.", { ask: ["Launch date"] }],

  // words that close a list
  ["We need a home page and menu page, that's all", { confirmed: ["Home page", "Menu page"] }],
  ["We need a home page and menu page, nothing else", { confirmed: ["Home page", "Menu page"] }],
  ["We need nothing else", {}],
  ["no blog plz, thx", { excluded: ["Blog"] }],
  ["We don't need anything fancy. Just a menu and a map.", { confirmed: ["Menu page", "Map"] }],
  ["We don't want anything political.", { excluded: ["Anything political"] }],

  // money
  ["Budget is 20k, live by 12 March 2027", { confirmed: ["Launch by 12 March 2027"], ask: ["Budget: 20k"] }],
  ["We need a website with a gallery and a contact form for £500 by 12 March 2027", { confirmed: ["Budget: £500", "Launch by 12 March 2027", "Gallery page", "Contact form"] }],
  ["We need a gallery for £500, a blog and a contact form", { confirmed: ["Budget: £500", "Gallery page", "Blog page", "Contact form"] }],
  ["Can you build a website with 5 pages for 50k?", { confirmed: ["5 pages"], ask: ["Budget: 50k"] }],
  ["Can you build a gallery within a budget of £900?", { confirmed: ["Budget: £900", "Gallery page"] }],
  ["£300 max.", { confirmed: ["Budget: £300 max"] }],
  ["Under £200 please.", { confirmed: ["Budget: under £200"] }],
  ["We can go up to 40k", { ask: ["Budget: up to 40k"] }],
  // … but not what the client charges
  ["We need a page to sell tickets for £20", { confirmed: ["Page to sell tickets for £20"] }],
  ["We need hosting for £10 a month", { confirmed: ["Hosting for £10 a month"] }],
  ["Under £20 items sell best.", {}],
  ["Tickets are £20 max.", {}],

  // the look, then a request
  ["It should look professional and have a team page, and a contact form that goes to my email.", { confirmed: ["Team page", "Contact form that goes to my email"], ask: ["Professional feel"] }],
  ["The design should be clean and have a gallery", { confirmed: ["Gallery page"], ask: ["Clean feel"] }],
  ["We want something simple with a gallery and a blog", { confirmed: ["Gallery page", "Blog page"], ask: ["Simple feel"] }],
  ["We want it simple with a gallery", { confirmed: ["Gallery page"], ask: ["Simple feel"] }],
  ["Need a site that looks clean and has a blog", { confirmed: ["Blog page"], ask: ["Clean feel"] }],
  ["It should be clean with lots of white space", { ask: ["Clean feel"] }],

  // sentences about people keep their own words
  ["People should be able to see the timetable.", { confirmed: ["People can see the timetable"] }],
  ["To confirm: five pages, a booking form, and a WhatsApp button.", { ask: ["Five pages, maybe", "Booking form, maybe", "WhatsApp button, maybe"] }],
];

describe("everyday messages", () => {
  it.each(MESSAGES)("%s", (message, expected) => {
    const { cards } = reviewMessage(message);
    const found = (home: Column) => cards.filter((card) => card.home === home && card.evidence.length).map((card) => card.title).sort();
    const sorted = (titles: string[] = []) => [...titles].sort();
    expect({ confirmed: found("confirmed"), provides: found("provides"), ask: found("ask"), excluded: found("excluded") }).toEqual({
      confirmed: sorted(expected.confirmed), provides: sorted(expected.provides), ask: sorted(expected.ask), excluded: sorted(expected.excluded),
    });
  });

  it("leaves every sentence it could not place in sight", () => {
    for (const [message, expected] of MESSAGES.filter(([, cards]) => !Object.keys(cards).length)) {
      const { sentences, unused } = reviewMessage(message);
      const clauses = sentences.flatMap((sentence) => sentence.clauses);
      expect(clauses.every((clause) => unused[clause.id]), `${message} ${JSON.stringify(expected)}`).toBe(true);
    }
  });

  it("quotes the client's own spelling in a question", () => {
    const { cards } = reviewMessage("Maybe a WhatsApp button.");
    expect(cards.find((card) => /whatsapp/i.test(card.title))?.question).toContain("“WhatsApp button”");
  });
});
