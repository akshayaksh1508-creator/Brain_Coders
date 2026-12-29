export interface Sample {
  name: string;
  text: string;
  /** One line of the text, split around the words that keep it open. `trail` hedges too, so it leaves with them. */
  line: { before: string; open: string[]; after: string; trail?: string };
}

/** Fictional requests. They run through the same review as any pasted message. */
export const SAMPLES: Sample[] = [
  {
    name: "Pottery studio",
    text: "We’re opening Kiln, a pottery studio. We need a class timetable and a gallery. We might take deposits later. No online payments at launch. I’ll send photos. Can it be up soon?",
    line: { before: "We", open: ["might"], after: "take deposits later." },
  },
  {
    name: "Bakery",
    text: "Hi! I run Crumb & Co, a small bakery. We need three pages: Home, Menu and Contact. We might want online ordering later on. No blog please. I’ll send photos of the cakes. Budget is around 40k and we’d like it live by 14 February.",
    line: { before: "We", open: ["might"], after: "want online ordering later on." },
  },
  {
    name: "Hair salon",
    text: "Hello, this is Priya from Northside Salon.\nWe need:\n- Home page\n- Services with prices\n- Contact form\nMaybe appointment booking, not sure yet. No online shop. We already have a logo. It should look modern.\nPeople keep calling to ask our timings.\nThanks,\nPriya",
    line: { before: "", open: ["Maybe"], after: "appointment booking", trail: ", not sure yet." },
  },
  {
    name: "Photographer",
    text: "I need a portfolio site with a gallery, an about page and a contact form. Staff must sign in to upload albums, but no login for visitors. My assistant will write the text. We could add a blog later. Our budget is ₹1,20,000 max. Could you also handle hosting?",
    line: { before: "We", open: ["could"], after: "add a blog later." },
  },
];

export const sampleLine = ({ line }: Sample) => [line.before, ...line.open, line.after].filter(Boolean).join(" ") + (line.trail ?? "");
