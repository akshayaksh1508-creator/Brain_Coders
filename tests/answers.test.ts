import { describe, expect, it } from "vitest";
import { interpretReply } from "../lib/answers";
import { newBoard, viewBoard } from "../lib/board";
import type { ProjectType } from "../lib/templates";
import type { Column } from "../lib/types";
import { MESSAGES } from "./messages";

type Reply = string | [reply: string, title: string | RegExp];
interface Question {
  message: string;
  /** Finds the question the client was asked. */
  ask: RegExp;
  type?: ProjectType;
  confirmed?: Reply[];
  provides?: Reply[];
  excluded?: Reply[];
  /** Too vague, off the point or unsure: the question has to stay open. */
  open?: string[];
}

/** One line of a client's reply, and the only column its words support. */
const QUESTIONS: Question[] = [
  {
    message: MESSAGES.kiln, ask: /deposit/i,
    confirmed: [
      ["Yes", "Deposits on the site"], ["yes please", "Deposits on the site"], "Yep!", ["Yes, that's fine", "Deposits on the site"],
      ["Yes, take a £20 deposit on the site.", "Take a £20 deposit on the site"], ["Yes £20", /20/], ["Yes, but only for workshops", /workshops/],
      "Exactly", ["We'd like that", "Deposits on the site"], "Haan", ["Hi Asha, yes please. Thanks, Priya", "Deposits on the site"],
      ["Great question! Yes, on the site.", "Deposits on the site"], "Of course", "on the site", "Yes. £20 per class.",
      ["Please add it", "Deposits on the site"], ["Yes, but no need for a receipt", /receipt/], "Yes, we can't launch without it", "Yes, please don't leave it out",
      "Yes, it's not optional", "Yes. It can't wait.",
    ],
    excluded: [
      "No", "No thanks", "nope", ["No deposits", "No deposits"], "Not at launch", "Not for now", "We won't take deposits",
      "No, they can pay in the studio", "nahi", "Not yet", "Definitely not", ["Leave it out", "No deposits on the site"], "no need", "We decided against deposits",
      ["Not needed now", "No deposits on the site for now"], ["Not needed at launch", "No deposits on the site at launch"], ["No. We don't need it at launch.", "No deposits on the site at launch"],
    ],
    open: [
      "Cash in the studio is fine", "Looks good", "ok", "Sure", "👍", "No problem", "That works for me", "Maybe", "Not sure", "I'll ask my partner",
      "Up to you", "What do you recommend?", "Yes? How much would that cost?", "Let me check", "Yes, probably", "Yes if it's not too expensive",
      "People love our classes", "Whatever you think", "Yes and no", "later", "No, thank you. Maybe next year.", "Both",
      // a yes that is taken back in the same breath
      "Yes, but we don't need it at launch", "Yes, but not needed now", "Yes, but leave it out for now", "Yes. We can launch without it.", "Yes. We'll do it next year.",
      "Yes, but my partner isn't sure", "Yes. Let me check with my partner.", "Yes. It can wait.", "Yes, but it isn't necessary",
    ],
  },
  {
    message: MESSAGES.kiln, ask: /date/i,
    confirmed: [
      ["15 March 2027", "Live by 15 March 2027"], ["Live by 15 March", "Live by 15 March"], ["By 15 March please", "Live by 15 March"],
      ["before Easter", "Live before Easter"], ["End of March", "Live by end of March"], ["In about 6 weeks", /6 weeks/],
      ["15/3/2027", /15\/3\/2027/], "We open on 5 May so before then", ["Next month", "Live next month"], ["March 15.", "Live by March 15"],
      ["Mid March", "Live in mid March"], ["Around 10 April", /10 April/], "Before the end of the year", "2 months",
      "15 March 2027, that's when we open", ["1 April at the latest", "Live by 1 April"], "No later than 15 March", ["Diwali", /Diwali/],
    ],
    open: [
      "Yes", "ASAP", "As soon as possible", "No rush", "3/4/2027", "Not sure yet", "No date yet", "soon", "15 March, but the gallery can wait",
      "When can you do it?", "Flexible", "looks good", "The 15th", "We can't do 15 March", "Not before 15 March",
    ],
  },
  {
    message: MESSAGES.kiln, ask: /budget/i,
    confirmed: [
      ["Around £2,000", "Budget: around £2,000"], ["£2,000", "Budget: £2,000"], ["2k", "Budget: 2k"],
      ["Between £2,000 and £3,000", "Budget: between £2,000 and £3,000"], ["Our budget is £2,000.", "Budget: £2,000"], ["Max 50000 rupees", /50000/],
      "£2,000 max, incl VAT", "₹1.5 lakh", "fifty thousand", "We can't go over £2,000", ["No more than £2,000", "Budget: no more than £2,000"],
      ["Up to £3k", "Budget: up to £3k"],
    ],
    open: [
      "Yes", "ok", "Not much", "No idea", "What would it cost?", "Depends", "Classes cost £25 each", "£2,000 but could stretch", "Flexible",
      "No budget yet", "As cheap as possible", "2027", "We can't pay £2,000",
    ],
  },
  {
    message: MESSAGES.kiln, ask: /book classes/i,
    confirmed: [
      ["Yes", "Class booking on the site"], "Yes, with a calendar", ["Yes they should", "Class booking on the site"],
      ["People should be able to book online", "Class booking on the site"], "Yes, using Eventbrite",
      ["Yes that would be great", "Class booking on the site"], "Yes, only members", "Sounds great, yes!", "Yes, WhatsApp also",
    ],
    excluded: [
      ["No", /^No class booking/], "No, people can email us to book.", "No online class booking, people can call us.", "Not at launch",
      "We don't want booking", ["Yes, but not at launch", "No class booking on the site at launch"], "Don't bother",
      ["No online booking, people can call us", "No online booking, people can call us"], "no they can call", "no people should call",
      "No bookings please", "We don't take bookings", "No only by phone", "Not necessary", "That's not needed",
    ],
    open: [
      "They can call", "Maybe later", "Later", "I think so", "Yes I think so", "Hopefully", "No idea", "We use Eventbrite",
      "Through Eventbrite please", "That would be great", "Only members", "No group classes though", "Good idea", "It'd be nice",
    ],
  },
  {
    message: "We need a menu page. We might take payments online.", ask: /able to pay on the site/i,
    confirmed: [["Yes", "Payments online"], "On the site", "at launch", "Both", "On the site at launch please", "Yes, card and UPI"],
    excluded: [
      "No", "Another way", "Cash only", "cash", "Pay on delivery", "bank transfer for now", "Later", "not now", "For now cash",
      "They pay in the shop",
    ],
    open: ["UPI please", "Card payments", "fine"],
  },
  {
    message: "We need a menu page. Maybe online ordering.", ask: /online ordering be part/i,
    confirmed: [
      ["Yes", "Online ordering"], ["part of the launch", "Online ordering"], "Launch", ["Include it at launch", "Online ordering"],
      "Yes, for launch, pickup only", "haan",
    ],
    excluded: [
      ["Come later", "No online ordering at launch"], ["Later", "No online ordering at launch"], ["Leave it out", "No online ordering"],
      ["left out", "No online ordering"], "No", "later please", "Not for launch", "Phase 2", "nahi chahiye",
    ],
    open: ["Maybe later", "Out", "Can we do it later?", "theek hai"],
  },
  {
    message: "We need a home page and a services page. Perhaps online booking.", ask: /able to book on the site at launch/i,
    confirmed: [
      ["On the site", "Online booking"], ["Yes", "Online booking"], ["Book on the site", "Online booking"], "Both", "online",
      ["On the site at launch", "Online booking"],
    ],
    excluded: ["Contact us", "Contact us to book", "WhatsApp", "They should call", "contact"],
    open: ["Contact us for now, on the site later", "the first one", "the second", "either"],
  },
  {
    message: "We need a gallery page. Maybe a blog.", ask: /want a blog/i,
    confirmed: [
      ["Yes", "Blog"], ["Yes, I will write it", /Blog: I will write it/], ["Yes, Priya will write it", /Priya/], "We'll write it ourselves",
      "Yes please, you write it",
    ],
    excluded: [["No", "No blog at launch"], ["No blog", "No blog"], ["Not at launch", "No blog at launch"], "No, later"],
    open: ["No, maybe later"],
  },
  {
    message: "We need a gallery page. We might sell gift boxes.", ask: /able to buy on the site/i,
    confirmed: ["Yes", "At launch"],
    excluded: ["Later", "That's for later", "No, only in the shop", "for later"],
    open: ["now"],
  },
  {
    message: "We need a gallery page. Maybe a member login.", ask: /who needs to sign in/i,
    confirmed: ["Members, to see their bookings", "Only staff", "Staff can log in to change the timetable"],
    excluded: ["No one", "Nobody", "No login", "Leave it out", "No", "Not needed"],
    open: ["Yes", "Later", "I don't know", "ok"],
  },
  {
    message: "We need a gallery page. Maybe other languages.", ask: /which languages/i,
    confirmed: ["English and Tamil", "Just English", "Hindi", "English only", "Only English for now"],
    excluded: ["No"],
    open: ["Yes"],
  },
  {
    message: "We need a gallery page. Maybe a newsletter.", ask: /newsletter/i,
    confirmed: [
      ["Yes", "Newsletter"], ["Launch", "Newsletter"], ["Yes, monthly", "Newsletter: monthly"], ["part of the launch", "Newsletter"],
      ["Part of the launch please", "Newsletter"], "part of launch yes",
    ],
    excluded: [
      ["later", "No newsletter at launch"], ["leave out", "No newsletter"], ["No newsletter", "No newsletter"], "come later", "left out for now",
    ],
    open: ["Whichever", "That would be good", "we like newsletters"],
  },
  {
    message: "We need five pages: home, menu and contact.", ask: /what are the others/i,
    confirmed: ["About and gallery", "Gallery, about us"],
    open: ["Yes", "That's all", "Just those three", "No others", "None", "Not decided"],
  },
  {
    message: "We need three pages.", ask: /which three pages/i,
    confirmed: [["Home, about and contact", "Pages: home, about and contact"], "home"],
    open: ["Yes", "You decide", "the usual"],
  },
  {
    message: "We need a website for our bakery.", ask: /visitors be able to do/i,
    confirmed: ["See our menu and order cakes", "Order cakes", "Contact us"],
    open: ["Yes", "Not sure", "Nothing fancy"],
  },
  {
    message: "We need a services page.", ask: /contact you to arrange/i,
    confirmed: ["Book on the site", ["Yes", "Booking on the site"], "On the site"],
    excluded: ["Contact us", "No", "They can call us"],
  },
  {
    message: "We need online ordering and a menu page.", ask: /how should people pay/i,
    confirmed: [
      ["On the site", "Payment on the site"], "Cash or UPI", "Card on the site", "Both", ["Stripe", "Payment: Stripe"], "online", "When they collect",
    ],
    excluded: ["In person", "Cash"],
    open: ["Yes"],
  },
  {
    message: "We need a menu page.", ask: /just for reading/i,
    confirmed: [
      ["Order from it", "Online ordering"], ["People should order from it", "Online ordering"], "both", "Order",
      ["No, people should order from it", "Online ordering"],
    ],
    excluded: ["Just for reading", "Reading", "reading only", "to read only please", "No, just reading", "No ordering"],
    open: ["Yes", "No"],
  },
  {
    message: "We need a contact form.", ask: /messages from the form/i,
    confirmed: [
      ["info@kiln.in", "Form messages: info@kiln.in"], "To my email", "Email me", ["priya@kiln.in please", "Form messages: priya@kiln.in"],
      "WhatsApp",
    ],
    open: ["Yes"],
  },
  {
    message: "We need a menu page.", ask: /who will supply the text and photos/i,
    confirmed: [["You", "Text and photos, supplied by us"], "You please"],
    provides: [
      ["We will", "The text and photos"], ["Me", "The text and photos"], ["We'll send both", "The text and photos"], "Our photographer",
      ["We'll supply everything", "The text and photos"], "us", "I will write the text and send photos",
    ],
    open: [
      "Yes", "I'll send photos, you write the text", "We'll send the photos", "Can you?", "We have photos but no text", "Not sure", "ok",
    ],
  },
  {
    message: "We need a gallery page live by 14 February 2027. Budget is £2,000. I will send the photos.", ask: /domain name and hosting/i,
    provides: [["Yes", "The domain and hosting"], "Yes, kiln.in on GoDaddy", "Yes both"],
    open: ["No", "We have a domain but no hosting", "domain only", "Not yet"],
  },
  {
    message: "We need a gallery page live by 14 February 2027. Budget is £2,000. I will send the photos.", ask: /who will approve/i,
    confirmed: ["Me", "Priya, she'll check the photos", "My partner and I", "I will"],
    open: ["Yes"],
  },
  {
    message: "We need a gallery page. We don't have a logo yet.", ask: /who will arrange/i,
    confirmed: ["You"],
    provides: ["We will", "My cousin is making it"],
    open: ["Yes", "Can you do it?"],
  },
  {
    message: "We need a gallery or a slideshow.", ask: /which one do you want/i,
    confirmed: ["Gallery", "Slideshow please", "Both", "The gallery"],
    excluded: ["Neither"],
    open: ["Yes", "Either"],
  },
  {
    message: "We need the usual pages and something nice for our workshops.", ask: /what exactly should that cover/i,
    confirmed: ["Home, about, contact"],
    open: ["Yes", "You know, the normal"],
  },
  {
    message: "We need a gallery page. We might send photos.", ask: /will you supply/i,
    confirmed: ["You plan for it", "Please plan for it", "You should"],
    provides: [["Yes", "The photos"], "We will", "Yes we'll send them next week"],
    open: ["No", "We can't"],
  },
  {
    message: "We need a gallery page. Our budget is around £2,000.", ask: /firm limit/i,
    confirmed: [
      "Firm", "Yes", "Firm limit", "Some room", ["£2,500 max", "Budget: £2,500 max"], ["Up to £2,200", "Budget: up to £2,200"],
      "There's a little room",
    ],
    open: ["ok", "No"],
  },
  {
    message: "We need a gallery page. Budget is 40000.", ask: /which currency/i,
    confirmed: ["Rupees", "INR, firm", "₹40,000 firm", "dollars"],
    open: ["Yes", "It's firm"],
  },
  {
    message: "We need a gallery page live by 3/4/2027.", ask: /day first or month first/i,
    confirmed: ["Day first", ["3 April", "Live by 3 April"], "month first", "April"],
    open: ["Yes", "Day"],
  },
  {
    message: "We need a gallery page live around 14 February.", ask: /firm date/i,
    confirmed: ["Firm", "Yes", "Some room", ["20 February", "Live by 20 February"]],
    open: ["No", "ok", "A week either way is fine"],
  },
  {
    message: "We need a blog. No blog please.", ask: /points both ways/i,
    confirmed: [["Yes", "Blog page"], "part of the launch", "Yes, we want the blog"],
    excluded: ["No", "No blog", "Leave it out"],
    open: ["Not"],
  },
  {
    message: "We need a gallery page. It should look modern.", ask: /which websites have the feel/i,
    confirmed: ["apple.com", "Like www.stripe.com", "Clean and minimal"],
    open: ["Yes", "Not sure", "Nothing specific"],
  },
  {
    message: "We need a logo for our cafe.", ask: /brand guide/i, type: "branding",
    confirmed: ["Full guide", "Yes", "Guide please", "The full guide please"],
    excluded: ["Just the logo files", "No"],
  },
  {
    message: "We need a logo for our cafe.", ask: /which logo formats/i, type: "branding",
    confirmed: ["SVG and PNG", "All of them", "Horizontal and icon"],
    open: ["Yes"],
  },
  {
    message: "We need a promo video for our cafe.", ask: /how long should/i, type: "video",
    confirmed: ["30 seconds", "About a minute"],
    open: ["Yes", "Not too long"],
  },
  {
    message: "We need a promo video for our cafe.", ask: /raw footage/i, type: "video",
    confirmed: ["You", "You source them"],
    provides: ["Yes", "We will provide everything"],
    open: ["We'll send the footage, you do the script", "No"],
  },
  {
    message: "We need a promo video for our cafe.", ask: /burned-in captions/i, type: "video",
    confirmed: ["Burned in", "Subtitle files", "Both", "Captions"],
    excluded: ["No"],
    open: ["Yes"],
  },
];

describe("what one reply settles", () => {
  for (const { message, ask, type, ...expected } of QUESTIONS) {
    const board = viewBoard(newBoard(message, type));
    const view = board.columns.ask.find((entry) => ask.test(entry.question ?? ""));
    const cases = Object.entries(expected).flatMap(([home, replies]) =>
      (replies as Reply[]).map((entry) => {
        const [reply, title] = typeof entry === "string" ? [entry] : entry;
        return { reply, title, column: (home === "open" ? "ask" : home) as Column };
      }),
    );
    describe(view?.question ?? String(ask), () => {
      it.each(cases)("$reply → $column", ({ reply, title, column }) => {
        const read = interpretReply(reply, view!, board.voice);
        expect(read.column).toBe(column);
        if (title) expect(read.title).toMatch(typeof title === "string" ? new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}$`) : title);
        if (column === "ask") expect(read).toMatchObject({ reading: "unclear", title: view!.title, note: expect.stringContaining(`“${reply}”`) });
      });
    });
  }
});
