import { describe, expect, it } from "vitest";
import { checkEdit } from "../lib/check";
import { voice } from "../lib/client";
import { reviewMessage } from "../lib/review";
import type { Column } from "../lib/types";

const titles = (message: string, home: Column) => reviewMessage(message).cards.filter((card) => card.home === home && card.evidence.length).map((card) => card.title);
const work = (message: string) => reviewMessage(message).cards.filter((card) => card.deliverable).map((card) => card.title);

describe("what never becomes work", () => {
  it.each([
    // talk between the client and the freelancer
    "We'd love a live stream but the money probably won't stretch.",
    "The owner wants a video; I think it slows things down.",
    "We need to talk about the shop.",
    "We need your bank details for the contract.",
    "I need help with my website.",
    "Can you show me examples of your work?",
    "Give us a price for a shop.",
    "Add my colleague Ana to the thread.",
    "Hello design team,",
    "Call us on 98450 12345 to discuss the shop.",
    // hopes and facts about the business
    "We want more customers.",
    "We need 500 new visitors a month.",
    "Our shop needs more sales.",
    "Aim: more bookings for our B&B.",
    "Our kitchen needs a new oven.",
    "Our printer sends the brochure artwork.",
    "The treasurer handles payments offline.",
    "Guests book through an agent.",
    // things done away from the site
    "Customers can order by calling us.",
    "Customers can pay in cash at the counter.",
    "Guests can already book online on our old site.",
    // look and feel
    "Keep everything clean.",
    "We want a calm, elegant website.",
    "The site should look warm and serious.",
    "The tone should be playful.",
    // questions and doubt
    "A blog?",
    "Home, gallery, blog?",
    "I'd love a loyalty card but not now.",
    "They were told they need a login.",
    "My co-host thinks we need a forum.",
    "The committee hasn't decided whether to include a forum.",
    // somebody else's words
    'A customer wrote "please add a loyalty page" last week.',
    "My neighbour told me 'you need a booking page'.",
    // no, however it is typed
    "dont need email form",
    "We want to get rid of the pop-up.",
    "Out of scope:\n- shop\n- login",
    "We will send:\n- logo\n- photos",
    "The logo and colours are on our Instagram.",
    "The site must be up before that.",
    "The website should answer that first.",
    "Clients keep asking for my price list.",
    "We would love for visitors to feel at home.",
  ])("%s", (message) => expect(work(message)).toEqual([]));

  it("reopens something the client takes back", () => {
    for (const message of ["We need a blog. No, wait, we don't.", "Add a blog. Actually scrap that."]) {
      const card = reviewMessage(message).cards.find((entry) => /blog/i.test(entry.title));
      expect(card?.home).toBe("ask");
      expect(card?.evidence).toHaveLength(2);
    }
  });

  it("reopens a page when a later sentence casts doubt on it", () => {
    const message = "Must include: case studies, careers. Careers might move to phase two.";
    expect(work(message)).toEqual(["Case studies"]);
    expect(titles(message, "ask")).toContain("Careers page");
  });

  it("opens only the item with the question marks", () => {
    expect(work("home, about, shop??")).toEqual(["Home page", "About page"]);
    expect(titles("home, about, shop??", "ask")).toEqual(["Shop, maybe"]);
  });
});

describe("what does become work", () => {
  it.each([
    ["The clinic needs a doctors page, a timetable and a patient login.", ["Doctors page", "Timetable page", "Patient login"]],
    ["The hotel site needs a rooms page and a price list.", ["Rooms page", "Price list"]],
    ["Every product needs three photos and a price.", ["Every product needs three photos and a price"]],
    ["I need a site for my salon with a price list, a gallery and directions.", ["Price list", "Gallery page", "Directions"]],
    ["Just an enquiry form customers can fill in and a list of prices.", ["Enquiry form customers can fill in", "List of prices"]],
    ["Members can sign in.", ["Members can sign in"]],
    ["Managers can edit the price list.", ["Managers can edit the price list"]],
    ["Newsletter yes, chat no.", ["Newsletter"]],
    ["We must be able to change the prices.", ["Change the prices"]],
    ["Languages: English, German and Welsh.", ["Languages: English, German and Welsh"]],
    ["The committee agreed on two pages: Home and Events.", ["Home page", "Events page"]],
    ["Can you add a blog?", ["Blog page"]],
    ["We need a quote form.", ["Quote form"]],
  ])("%s", (message, expected) => expect(work(message)).toEqual(expected));

  it("does not call a business with two trades two pages", () => expect(work("We need a website for my bakery and cafe.")).toEqual([]));
});

describe("who supplies what", () => {
  it.each([
    ["Our photographer is taking the photos.", ["The photos"]],
    ["My wife made the logo.", ["The logo"]],
    ["I'm writing the page text myself.", ["The page text"]],
    ["The product list will come from me.", ["The product list"]],
    ["Our manager will share the recipes on Monday.", ["The recipes"]],
    ["From us:\n- the text\n- price list", ["The text", "The price list"]],
    ["We take wedding photos.", []],
    ["We provide catering services.", []],
    ["My sister is making dinner.", []],
    ["Most customers come from our town.", []],
    ["Customers will buy tickets at the gate.", []],
    ["You will write the copy.", []],
    ["We'll send both.", []],
  ])("%s", (message, expected) => expect(titles(message, "provides")).toEqual(expected));
});

describe("noes, dates and money", () => {
  it("reads the no in a mixed sentence", () => {
    expect(titles("Newsletter yes, chat no.", "excluded")).toEqual(["Chat"]);
    expect(titles("Please don't include a cart, people pay on delivery.", "excluded")).toEqual(["Cart"]);
    expect(titles("We have no money for this, sorry.", "excluded")).toEqual([]);
    expect(titles("Members renew by post, not on the website.", "excluded")).toEqual(["Members renew by post, not on the website"]);
  });

  it("takes the date from the clause before", () => {
    const card = reviewMessage("We reopen on 6 June 2027, so the website must be ready by then.").cards.find((entry) => entry.topic === "deadline");
    expect(card).toMatchObject({ title: "Launch by 6 June 2027", home: "confirmed", deliverable: false });
    expect(card?.evidence).toHaveLength(2);
  });

  it.each([
    ["Keep the total under ₹75,000.", "Budget: under ₹75,000"],
    ["The total must stay under £2,500.", "Budget: under £2,500"],
    ["It must not cost more than ₹60,000.", "Budget: ₹60,000"],
    ["We have ₹1,50,000 set aside.", "Budget: ₹1,50,000"],
    ["We need it for under €3,000.", "Budget: under €3,000"],
  ])("reads a spending limit whole: %s", (message, budget) => {
    expect(titles(message, "confirmed")).toEqual([budget]);
    expect(work(message)).toEqual([]);
  });

  it("never cuts a figure at its comma", () => {
    expect(work("We need a shop with 1,200 products and a map.")).toEqual(["Shop with 1,200 products", "Map"]);
    expect(work("Show prices like ₹1,200 and ₹2,400 on the menu.")).toEqual(["Show prices like ₹1,200 and ₹2,400 on the menu"]);
    expect(work("We have 1,200 members and need a login.")).toEqual(["Login"]);
  });

  it("finds a budget without the word budget", () => {
    expect(titles("The trust pays up to £4,000.", "ask")).toEqual(["Budget: up to £4,000"]);
    expect(titles("about 50k is fine", "ask")).toEqual(["Budget: 50k"]);
    expect(titles("Customers pay £20 per class.", "ask")).toEqual([]);
  });
});

describe("checking an edit", () => {
  const verdict = (message: string, edit: string) => {
    const card = reviewMessage(message).cards.find((entry) => entry.evidence.length)!;
    return checkEdit(card, edit, message, voice(null))?.level ?? "none";
  };

  it.each([
    ["Go live by 2 May 2027.", "Live on or before 2 May 2027", "none"],
    ["Go live by 2 May 2027.", "Live after 2 May 2027", "review"],
    ["Our designer will send the banner images.", "Banner images from their designer", "none"],
    ["Our designer will send the banner images.", "We design the banner images", "review"],
    ["Do not publish fees.", "Publish fees", "review"],
    ["Pickup from the shop page only.", "Pickup from the shop page", "review"],
    ["Each profile needs up to six photos.", "Each profile needs six photos", "review"],
    ["The site must be in French and Dutch.", "In French", "review"],
    ["The site must be in French and Dutch.", "French and Dutch versions", "none"],
    ["We need a private staff page.", "Staff page", "review"],
    ["We need a contact form.", "Contact form for members only", "review"],
    ["Go live by 2 May 2027.", "Live on 2 May 2027", "review"],
  ])("%s edited to %s", (message, edit, level) => expect(verdict(message, edit)).toBe(level));
});

describe("client name extraction", () => {
  it("stops at sentence boundaries", () => {
    expect(reviewMessage("Hi, I run Bluebird Cafe. We need a menu page.").client).toBe("Bluebird Cafe");
  });

  it("keeps title abbreviations inside a business name", () => {
    expect(reviewMessage("We're opening St. Jude Studio. We need a booking page.").client).toBe("St. Jude Studio");
  });

  it("does not turn trailing 'not sure yet' into a separate card", () => {
    const cards = reviewMessage("Maybe appointment booking, not sure yet.").cards;
    expect(cards.map((c) => c.title)).not.toContain("Not sure, maybe");
    expect(cards.some((c) => /appointment booking/i.test(c.title))).toBe(true);
  });
});
