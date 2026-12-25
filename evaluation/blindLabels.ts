import type { Fact, Request } from "./types";
import blind from "./blind.json";

/**
 * Corrected answers for the blind chats. The model that wrote the chats also labelled them, and many labels were wrong
 * or left out plain requests. These were written after the first score was taken and before any rule was changed.
 * blind.json keeps the original labels.
 */
const LABELS: Record<number, { facts: Fact[]; fine?: Fact[] }> = {
  201: { facts: [["confirmed", /website/i, "simple website for our new tea brand"], ["confirmed", /50000/, "budget Rs. 50000"], ["ask", /month|start|launch|deadline/i, "maybe by next month"], ["confirmed|ask", /seo/i, "some SEO stuff"]] },
  202: { facts: [["provides", /content/i, "we'll send you the content"], ["ask", /design|style/i, "Not sure about the design style"], ["confirmed", /contact form/i, "need contact form"]], fine: [["confirmed", /website/i, "We want a website"]] },
  203: { facts: [["confirmed", /info/i, "just an info site"], ["confirmed", /mobile/i, "need mobile view"]] },
  204: { facts: [["confirmed", /website/i, "restaurant का website बनवाना चाहते हैं"], ["confirmed|ask", /modern/i, "डिजाइन modern रखना है"], ["provides", /logo/i, "हम logo भी देंगे"], ["ask", /hosting/i, "hosting कहाँ से"]] },
  205: { facts: [["confirmed", /300/, "budget $300"], ["provides", /product/i, "Got product pics"], ["confirmed", /layout/i, "just need layout"], ["ask", /5th|deadline|launch/i, "by 5th"]], fine: [["confirmed", /site/i, "need site asap"]] },
  206: { facts: [["confirmed|ask", /logo/i, "fresh logo"], ["confirmed", /tagline/i, "need a tagline"], ["ask", /8000/, "Budget around 8000 INR"], ["ask", /business cards/i, "do you do business cards"]] },
  207: { facts: [["confirmed|ask", /modern/i, "want something modern"], ["provides", /colou?rs|fonts/i, "we’ll send you all our brand colors and fonts"]] },
  208: { facts: [["confirmed", /video/i, "need a 30 sec promo video"], ["confirmed", /voice/i, "a voice‑over"], ["ask", /15k|budget/i, "Maybe 15k"], ["confirmed|ask", /b.roll/i, "can we add some B‑roll"]], fine: [["confirmed", /working out/i, "show people working out"], ["confirmed", /equipment/i, "our new equipment"]] },
  209: { facts: [["confirmed", /reel/i, "1‑minute highlight reel"], ["provides", /footage/i, "I’ll send the raw footage"], ["confirmed|ask", /music/i, "can you add some soft music"]] },
  210: { facts: [["confirmed", /video ad/i, "quirky 45‑second video ad"], ["ask", /5k/i, "around 5k INR"], ["provides", /kitchen|clips/i, "Will provide our kitchen space and some clips"], ["confirmed|ask", /subtitles/i, "can you do subtitles in Hindi"]], fine: [["confirmed", /customers/i, "happy customers"]] },
  211: { facts: [["confirmed|ask", /hinglish|like/i, "something like https://example.com but in Hinglish"], ["ask", /12k/i, "Budget around 12k INR"], ["confirmed|ask", /photos/i, "need help uploading our product photos"]], fine: [["confirmed", /website/i, "Can u make a website"], ["confirmed", /contact|shop now/i, "'Shop Now' and 'Contact' sections"]] },
  212: { facts: [["ask", /pages|home/i, "maybe 3 pages: home, menu, order"], ["ask", /colou?r/i, "Not sure about colour scheme"], ["confirmed|ask", /hinglish/i, "do it in Hinglish"], ["provides", /logo/i, "I’ll send the logo later"], ["confirmed|ask", /whatsapp/i, "can we add a ‘WhatsApp us’ button"]] },
  213: { facts: [["confirmed", /logo/i, "एक नया लोगो और बैनर चाहते हैं"], ["confirmed", /banner/i, "एक नया लोगो और बैनर चाहते हैं"], ["confirmed|ask", /colou?rs|blue|नीला/i, "रंगों में हल्का नीला और सफ़ेद चाहिए"], ["confirmed|ask", /15,000/, "बजट 15,000 रुपये है"], ["ask", /tomorrow|deadline|launch/i, "जल्दी चाहिए, कल तक?"]] },
  214: { facts: [["confirmed", /video/i, "need a 30 sec video"], ["confirmed", /music/i, "background music"], ["confirmed", /voice/i, "voiceover"], ["ask", /200|budget/i, "maybe $200"], ["ask", /tomorrow|deadline|launch/i, "Can you do it by tomorrow"]], fine: [["confirmed", /logo/i, "our logo"]] },
};

export const BLIND_CORRECTED = blind.requests.map((entry) => ({ ...entry, ...LABELS[entry.id] })) as Request[];
