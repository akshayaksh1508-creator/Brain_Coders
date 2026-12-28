import { describe, expect, it } from "vitest";
import { boardReducer, newBoard } from "../lib/board";
import { checkOutgoing, type Alert } from "../lib/outgoing";
import type { ProjectType } from "../lib/templates";

const lock = (message: string, type: ProjectType) => boardReducer(newBoard(message, type), { type: "lockVersion", key: "test" })!.signedOff!;
interface Case { type: ProjectType; message: string; safe: string[]; risky: [Alert["kind"], string][] }

const STUDIO = "Gallery and contact form. You will send the photos. No blog. ₹40,000. Live by 20 March 2027.";
const CAKES = "Home, menu and contact pages. No online payments. You give us the menu text.";
const LOGO = "Logo and menu design. You send the product list. No social media posts. ₹25,000. Ready by 5 April 2027.";
const PROMO = "30 second promo video with subtitles. You share the raw footage. No voiceover. $800. By 12 May 2027.";
const CARDS = "Business cards and a banner. No printing. You send your old logo. Rs 12,000. Ready by 1 May 2027.";

const cases: Record<string, Case> = {
  studio: {
    type: "website",
    message: "We need a gallery and a contact form. We might add online ordering later. I will send the photos. No blog. Budget is ₹40,000. We need it live by 20 March 2027.",
    safe: [
      STUDIO,
      "Gallery page, enquiry form. Photos from you. Blog not included. Price: Rs. 40,000. Launch: 20/03/2027",
      "We will build:\n- Photo gallery\n- Contact form\n\nYou will provide:\n- Photos\n\nNot included:\n- Blog\n\nTo decide:\n- Online ordering\n\nPrice: INR 40,000\nLaunch: March 20, 2027",
      "Hi,\n\nThank you for your message. We'll design a gallery and a contact form for ₹40k. You'll send us the photos. A blog is out of scope. Live on 20th March 2027.\n\nThanks",
      "Scope: gallery, contact form. Exclusions: blog. Client provides: photos. Fee: 40000 INR. Go-live 20 Mar 2027.",
      ...["To decide: online ordering.", "Online ordering to be discussed.", "Online ordering is still open.", "Online ordering is not decided yet.", "Online ordering: TBD.", "Open points: online ordering"].map((line) => `${STUDIO} ${line}`),
    ],
    risky: [
      ["Unconfirmed", `${STUDIO} Customers can order online.`],
      ["Unconfirmed", `${STUDIO} Customers can place orders on the site.`],
      ["Unconfirmed", STUDIO.replace("contact form.", "contact form.\nWe will build:\n- Online ordering\n")],
      ["Unconfirmed", `${STUDIO}\nNot included:\n- Printing\n\nOnline ordering is included.`],
      ["Added", `${STUDIO} Customers can pay online.`],
      ["Added", `${STUDIO} Visitors can book online.`],
      ["Missing", STUDIO.replace("20 March 2027", "25/03/2027")],
      ["Missing", STUDIO.replace("20 March 2027", "20 March 2028")],
      ["Changed detail", STUDIO.replace("₹40,000", "Rs. 45,000")],
      ["Changed detail", STUDIO.replace("₹40,000", "₹45k")],
      ["Reversed", "We will build:\n- Gallery\n- Contact form\n- Blog\n\nYou will provide:\n- Photos\n\n₹40,000. Live by 20 March 2027."],
      ["Reversed", "Not included:\n- Blog\n- Gallery\n\nContact form. You send photos. ₹40,000. Live by 20 March 2027."],
      ["Responsibility", "We will provide:\n- Gallery\n- Contact form\n- Photos\n\nNo blog. ₹40,000. Live by 20 March 2027."],
    ],
  },
  bakery: {
    type: "website",
    message: "Hi, need a website for our bakery. Home, menu and contact pages. No online payments. People may want to book cakes online someday. I'll give you the menu text.",
    safe: [`${CAKES} Booking cakes online is undecided.`, "Pages: Home, Menu, Contact\nNot included: online payments\nFrom you: menu text"],
    risky: [
      ["Reversed", CAKES.replace("No online payments", "Customers can pay online")],
      ["Unconfirmed", `${CAKES} Customers can book cakes online.`],
      ["Missing", CAKES.replace("Home, menu and", "Home and")],
    ],
  },
  sweets: {
    type: "branding",
    message: "We need a logo and a menu design. We might want packaging later. I will send the product list. No social media posts. Budget 25000 rupees. Ready by 5 April 2027.",
    safe: [
      LOGO,
      "Deliverables:\n1. Logo\n2. Menu design\n\nClient will supply: product list\nOut of scope: social media posts\nTo be confirmed: packaging\nTotal: Rs 25,000\nDelivery: 05-04-2027",
      "Hello! For ₹25k we'll design your logo and menu. Please send us the product list. Social media posts are not part of this. We'll deliver by April 5th, 2027. Packaging can be discussed later.",
    ],
    risky: [
      ["Unconfirmed", LOGO.replace("design.", "design, plus packaging.")],
      ["Changed detail", LOGO.replace("25,000", "30,000")],
      ["Missing", LOGO.replace("5 April", "15 April")],
      ["Missing", LOGO.replace("Logo and menu design", "Logo")],
      ["Missing exclusion", LOGO.replace(" No social media posts.", "")],
    ],
  },
  promo: {
    type: "video",
    message: "We need a 30 second promo video with subtitles. I will share the raw footage. No voiceover. Maybe a vertical version. Budget is $800. Need it by 12 May 2027.",
    safe: [PROMO, "Included:\n- 30 second promo video\n- Subtitles\nNot included:\n- Voiceover\nYou provide:\n- Raw footage\nOpen questions:\n- Vertical version\nCost: $800\nDue: 12/05/2027"],
    risky: [
      ["Reversed", PROMO.replace("subtitles.", "subtitles and voiceover.").replace(" No voiceover.", "")],
      ["Responsibility", PROMO.replace("You share", "We will film")],
      ["Unconfirmed", PROMO.replace("subtitles.", "subtitles and a vertical version.")],
      ["Added", `${PROMO} Background music included.`],
      ["Missing", PROMO.replace("12 May", "12 June")],
    ],
  },
  cards: {
    type: "branding",
    message: "Please design business cards and a banner. No printing. Maybe a letterhead later. We will send our old logo. Budget Rs 12000. Ready by 1 May 2027.",
    safe: [CARDS, "Hi, we'll design your business cards and banner for ₹12k. Printing isn't included. Please send your old logo. The letterhead can wait. Ready by 1 May 2027."],
    risky: [
      ["Unconfirmed", CARDS.replace("a banner.", "a banner and letterhead.")],
      ["Reversed", CARDS.replace("banner. No printing", "banner, printing included")],
      ["Missing", CARDS.replace(" and a banner", "")],
      ["Missing", CARDS.replace("1 May", "1 June")],
    ],
  },
};

describe.each(Object.entries(cases))("a quote for %s", (_, { type, message, safe, risky }) => {
  const version = lock(message, type);
  it.each(safe)("passes when it keeps the agreement: %s", (draft) => expect(checkOutgoing(version, draft)).toEqual([]));
  it.each(risky)("raises %s: %s", (kind, draft) => expect(checkOutgoing(version, draft).map((alert) => alert.kind)).toContain(kind));
});
