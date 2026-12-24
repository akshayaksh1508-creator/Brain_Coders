import type { ProjectType } from "./templates";
import { chatSender, plain } from "./text";

const WORD = "(?:(?:St|Mt|Dr|Mr|Mrs|Ms|[A-Z])\\.|[A-Z][\\w&'-]*(?:\\.[A-Z][\\w&'-]*)*)";
const NAME = `(${WORD}(?: (?:(?:&|and|of|the) )?${WORD}){0,3})`;
const KIND =
  "business|company|studio|shop|store|cafe|café|restaurant|bakery|salon|gym|clinic|school|academy|agency|charity|brand|firm|practice|hotel|club|startup|place|bar";
const PATTERNS = [
  new RegExp(`\\b(?:[Ww]e're|[Ww]e are|I'm|I am) (?:opening|launching|starting|running|setting up) (?:a new \\w+ called )?${NAME}`),
  new RegExp(`\\b(?:called|named) ${NAME}`),
  new RegExp(`\\b(?:[Ii]|[Ww]e) (?:run|own|manage|have|founded|started) ${NAME}`),
  new RegExp(`\\b(?:[Mm]y|[Oo]ur|[Tt]he) (?:\\w+ )?(?:${KIND}),? ${NAME}`),
  new RegExp(`\\b(?:from|at|for) ${NAME}(?=[,.!]| here\\b| and\\b|\\s*$)`),
  new RegExp(`\\b(?:[Tt]his is|[Ww]e are|[Ww]e're|[Ii]t's) ${NAME}(?=[,.!]| here\\b| from\\b|\\s*$)`),
];
/** "Client: Kiln Studio" at the top of a written brief. */
const LABELLED_NAME = new RegExp(`^ *([Cc]lient|[Bb]usiness|[Cc]ompany|[Bb]rand|[Ss]tudio|[Oo]rgani[sz]ation)(?: [Nn]ame)? *: *${NAME}[ .]*$`, "m");
const NOT_A_NAME =
  /^(?:Hi|Hello|Hey|Dear|Thanks|Regards|We|I|The|A|An|It|Our|My|Please|January|February|March|April|May|June|July|August|September|October|November|December|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Christmas|Diwali|Easter|Eid|Instagram|Facebook|WhatsApp|Google|Wix|WordPress|Shopify|Home|About|Contact|Menu|Gallery|INR|USD|English|Stripe|Razorpay)\b/;

/** The client's business or name, if they gave one. */
export function clientName(message: string): { client: string | null; person: boolean } {
  const text = plain(message);
  const labelled = LABELLED_NAME.exec(text);
  if (labelled && !NOT_A_NAME.test(labelled[2]) && labelled[2].length <= 40) {
    return { client: labelled[2], person: /client/i.test(labelled[1]) && !new RegExp(`\\b(?:${KIND})\\b`, "i").test(labelled[2]) };
  }
  for (const pattern of PATTERNS) {
    const match = pattern.exec(text);
    const name = match?.[1].replace(/[.,'-]+$/, "").replace(/'s$/, "");
    if (name && !NOT_A_NAME.test(name) && name.length <= 40) return { client: name, person: false };
  }
  const sender = chatSender(message);
  const usable = sender && !/\d{5}/.test(sender) && !/^(?:you|me)$/i.test(sender);
  return { client: usable ? sender : null, person: true };
}

const PROJECT: Record<ProjectType, { name: string; work: string; due: string }> = {
  website: { name: "website", work: "the site", due: "Live" },
  branding: { name: "branding", work: "the branding", due: "Ready" },
  video: { name: "video", work: "the video", due: "Ready" },
};

/** Every phrase that names the client or the project, so copy still reads well when the name is unknown. */
export function voice(name: string | null, projectType: ProjectType = "website") {
  const possessive = name ? (/s$/i.test(name) ? `${name}’` : `${name}’s`) : null;
  return {
    name: name ?? "Client",
    inline: name ?? "the client",
    subject: name ?? "The client",
    possessive: possessive ?? "the client’s",
    possessiveStart: possessive ?? "The client’s",
    wrote: `${name ?? "The client"} wrote`,
    provides: `${name ?? "Client"} provides`,
    ask: `Ask ${name ?? "client"}`,
    job: `${possessive ?? "Client’s"} job`,
    project: `${name ?? "Client"} ${PROJECT[projectType].name}`,
    work: PROJECT[projectType].work,
    due: PROJECT[projectType].due,
    notMentioned: `Not in ${possessive ?? "the client’s"} message`,
  };
}

export type Voice = ReturnType<typeof voice>;

/** A plain sentence of background. Rewrites only the patterns it is sure of and otherwise repeats the client. */
export function contextLine(sentence: string, name: string | null): string {
  const text = plain(sentence).replace(/[.!\s]+$/, "");
  if (name) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = new RegExp(`^(?:we're|we are|i'm|i am|we|i) (opening|launching|starting|run|own|running)?\\s*${escaped}, (an? )(.+)$`, "i").exec(text);
    if (match && !/\b(?:and|but)\b/.test(match[3])) {
      const fresh = /opening|launching|starting/i.test(match[1] ?? "");
      return fresh ? `${name} is a new ${match[3]}.` : `${name} is ${match[2]}${match[3]}.`;
    }
  }
  return sentence.trim();
}
