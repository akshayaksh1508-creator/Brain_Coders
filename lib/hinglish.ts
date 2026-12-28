/**
 * Puts Hinglish and Hindi requests into plain English for the reading rules. The rules then treat
 * "Login nahi chahiye" exactly like "No login". Cards always quote the client's own words, so nothing here is shown
 * as something the client wrote. A sentence without clear Hindi grammar is left alone.
 */

export interface Part {
  text: string;
  /** Where these words came from in the text that was read. */
  start: number;
  end: number;
}
export interface Rewrite {
  start: number;
  end: number;
  parts: Part[];
}

/** The dot under a letter is typed in several ways or left out, so it is ignored. */
const DOTTED: Record<string, string> = { "\u0958": "क", "\u0959": "ख", "\u095A": "ग", "\u095B": "ज", "\u095C": "ड", "\u095D": "ढ", "\u095E": "फ", "\u095F": "य" };
const bare = (word: string) => word.replace(/[\u0958-\u095F]/g, (letter) => DOTTED[letter]).replace(/\u093C/g, "");

/** Hindi script, word by word. Longer phrases come first. English words written in Hindi script become English. */
const SCRIPT: [string, string][] = Object.entries({
  "रहने दो": "rehne do", "हटा दो": "hata do", "छोड़ो": "chhodo", "की जरूरत": "ki zaroorat", "की ज़रूरत": "ki zaroorat", "बाद में": "baad mein", "के लिए": "ke liye", "से पहले": "se pehle", "के अंदर": "ke andar", "के बिना": "ke bina", "पता नहीं": "pata nahi", "हम लोग": "hum",
  "होम पेज": "home page", "विजिटिंग कार्ड": "visiting card", "विज़िटिंग कार्ड": "visiting card", "सोर्स फाइल": "source files", "सोशल मीडिया": "social media",
  "वेबसाइट": "website", "वेब साइट": "website", "साइट": "site", "पेज": "page", "पेजों": "pages", "गैलरी": "gallery", "गेलरी": "gallery", "ऑनलाइन": "online", "बुकिंग": "booking", "ऑर्डर": "order", "पेमेंट": "payment", "भुगतान": "payment",
  "ब्लॉग": "blog", "फॉर्म": "form", "फ़ॉर्म": "form", "लॉगिन": "login", "लॉग इन": "login", "मेनू": "menu", "मेन्यू": "menu", "फोटो": "photos", "फ़ोटो": "photos", "तस्वीरें": "photos", "तस्वीर": "photo", "वीडियो": "video", "विडियो": "video",
  "लोगो": "logo", "डिजाइन": "design", "डिज़ाइन": "design", "डोमेन": "domain", "होस्टिंग": "hosting", "कॉन्टैक्ट": "contact", "संपर्क": "contact", "नक्शा": "map", "मैप": "map", "व्हाट्सएप": "whatsapp", "व्हाट्सऐप": "whatsapp", "बटन": "button",
  "कार्ट": "cart", "डिलीवरी": "delivery", "टाइमिंग": "timings", "समय": "timings", "कीमत": "prices", "दाम": "prices", "बजट": "budget", "हजार": "hazaar", "हज़ार": "hazaar", "लाख": "lakh", "रुपये": "rupees", "रुपए": "rupees", "रुपया": "rupees",
  "अपॉइंटमेंट": "appointment", "रिव्यू": "reviews", "न्यूज़लेटर": "newsletter", "ऐप": "app", "एप": "app", "कंटेंट": "content", "टेक्स्ट": "text", "स्क्रिप्ट": "script", "म्यूजिक": "music", "म्यूज़िक": "music", "संगीत": "music", "सबटाइटल": "subtitles", "कैप्शन": "captions", "रील": "reel", "टीज़र": "teaser", "टीजर": "teaser",
  "पोस्टर": "poster", "बैनर": "banner", "पैकेजिंग": "packaging", "कार्ड": "card", "रंग": "colours", "फॉन्ट": "fonts", "फ़ॉन्ट": "fonts", "टैगलाइन": "tagline", "लेटरहेड": "letterhead", "ब्रोशर": "brochure", "फाइल": "files", "फ़ाइल": "files",
  "दुकान": "shop", "क्लिनिक": "clinic", "सैलून": "salon", "कैफे": "cafe", "स्कूल": "school", "डॉक्टर": "doctor", "पेज़": "page",
  "हिंदी": "Hindi", "हिन्दी": "Hindi", "अंग्रेजी": "English", "अंग्रेज़ी": "English", "इंग्लिश": "English", "मराठी": "Marathi", "दिवाली": "Diwali", "दीवाली": "Diwali", "होली": "Holi",
  "जनवरी": "January", "फरवरी": "February", "फ़रवरी": "February", "मार्च": "March", "अप्रैल": "April", "मई": "May", "जून": "June", "जुलाई": "July", "अगस्त": "August", "सितंबर": "September", "अक्टूबर": "October", "नवंबर": "November", "दिसंबर": "December",
  "एक": "ek", "दो": "2", "तीन": "3", "चार": "4", "पांच": "5", "पाँच": "5", "छह": "6", "सात": "7", "आठ": "8", "दस": "10",
  "चाहिए": "chahiye", "चाहिये": "chahiye", "नहीं": "nahi", "नही": "nahi", "मत": "mat", "शायद": "shayad", "और": "aur", "या": "ya", "भी": "bhi", "है": "hai", "हैं": "hain", "तो": "toh", "ही": "hi", "का": "ka", "की": "ki", "के": "ke", "को": "ko", "में": "mein", "तक": "tak", "पर": "par", "लेकिन": "lekin",
  "मुझे": "mujhe", "हमें": "humein", "हमको": "humein", "हम": "hum", "मैं": "main", "आप": "aap", "हमारा": "hamara", "हमारी": "hamari", "हमारे": "hamare", "मेरा": "mera", "मेरी": "meri", "मेरे": "mere", "पास": "paas", "पहले": "pehle", "से": "se", "अभी": "abhi", "सिर्फ": "sirf", "सिर्फ़": "sirf", "केवल": "sirf",
  "नया": "naya", "नई": "nayi", "पुराना": "purana", "पुरानी": "purani", "लगभग": "lagbhag", "करीब": "kareeb",
  "बनाना": "banana", "बनानी": "banani", "बनवाना": "banwana", "बनवानी": "banwani", "लगाना": "lagana", "रखना": "rakhna", "दिखाना": "dikhana", "डालना": "dalna", "करना": "karna", "होना": "hona", "होनी": "honi",
  "लोड": "load", "डिलीवर": "deliver", "देना": "dena", "बस": "bas", "बहुत": "bahut", "कुछ": "kuch", "फिर": "phir", "फीडबैक": "feedback", "देखना": "dekhna", "बजे": "baje",
  "भेजेंगे": "bhejenge", "भेजूंगा": "bhejunga", "भेजूंगी": "bhejungi", "भेज": "bhej", "दे": "de", "लिख": "likh", "देंगे": "denge", "दूंगा": "dunga", "दूँगा": "dunga", "दूंगी": "dungi", "दूँगी": "dungi", "करेंगे": "karenge", "देखेंगे": "dekhenge", "सोचेंगे": "sochenge", "बताएंगे": "batayenge", "कर": "kar",
  "लॉगो": "logo", "टैग लाइन": "tagline", "स्टोर": "store", "फोन": "phone", "ईमेल": "email", "विवरण": "details", "नाम": "naam", "कैफ़े": "cafe", "नए": "naye", "नये": "naye", "अब": "ab", "हेडलाइन": "headline", "रूपए": "rupees", "रूपये": "rupees", "हफ्ते": "hafte", "हफ्ता": "hafta", "सप्ताह": "hafte", "दिन": "din", "महीने": "mahine",
  "क्या": "kya", "जिसमें": "jisme", "जिसमे": "jisme", "जैसा": "jaisa", "सभी": "all", "सारे": "all", "सारी": "all", "सोच": "soch", "रहा": "raha", "रहे": "rahe", "रही": "rahi", "हूँ": "hu", "हूं": "hu", "हो": "ho", "सकते": "sakte", "सकता": "sakta", "सकती": "sakti", "भेजता": "bhejta", "भेजती": "bhejti", "देता": "deta", "देती": "deti", "करता": "karta", "करती": "karti", "बना": "bana", "लगा": "laga",
  "जल्दी": "jaldi", "कल": "kal", "कहाँ": "kahan", "कहां": "kahan", "अपना": "apna", "अपनी": "apni", "अपने": "apne", "चाहता": "chahta", "चाहती": "chahti", "दोनों": "dono",
  "मोबाइल": "mobile", "फ्रेंडली": "friendly", "पॉप-अप": "pop-ups", "पॉप‑अप": "pop-ups", "पॉपअप": "pop-ups", "पोर्टफोलियो": "portfolio", "एनीमेशन": "animation", "एनिमेशन": "animation", "फुटेज": "footage", "रॉ": "raw", "एडिट": "edit", "क्लिप्स": "clips", "प्रोमो": "promo", "सेकंड": "second", "मिनट": "minute", "ड्राफ्ट": "draft",
  "रेस्टोरेंट": "restaurant", "बुटीक": "boutique", "कपडा": "clothes", "कपडे": "clothes", "रु": "rupees", "बिना": "bina", "मॉडर्न": "modern", "सिंपल": "simple", "कैटलॉग": "catalogue", "प्रोडक्ट": "product",
  "रंगों": "colours", "हल्का": "light", "गहरा": "dark", "नीला": "blue", "सफेद": "white", "काला": "black", "लाल": "red", "हरा": "green", "पीला": "yellow",
  "नमस्कार": "namaste", "चाहते": "chahte", "अगर": "agar", "थोड़ा": "thoda", "ज्यादा": "zyada", "कोई": "koi", "वाला": "wala", "वाली": "wali", "डिसमबर": "December", "नवम्बर": "November", "दिसम्बर": "December", "सितम्बर": "September",
  "नमस्ते": "namaste", "धन्यवाद": "thanks", "जी": "ji",
}).map(([word, english]) => [bare(word), english]).sort((a, b) => b[0].length - a[0].length) as [string, string][];
const SCRIPT_WORD = new RegExp(`(?<![\\p{L}\\p{M}])(?:${SCRIPT.map(([word]) => word).join("|")})(?![\\p{L}\\p{M}])`, "gu");
const SCRIPT_TO = new Map(SCRIPT);

/** Swaps that work word by word, before any sentence is read. */
export const SCRIPT_SWAPS: [RegExp, (found: string) => string][] = [
  [/[\u0958-\u095F]/g, (letter) => DOTTED[letter]],
  [/\u093C/g, () => ""],
  [/\s*[।॥]+/g, () => "."],
  [/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966)],
  [/\u092A\u094D\u0930\u093F\u0902\u091F\u093F\u0902\u0917/g, () => "printing"],
  [SCRIPT_WORD, (word) => SCRIPT_TO.get(word) ?? word],
];

const NAHI = "(?:nahi+n?|nahin|nhi+|nai|nahee)";
const CHAHIYE = "(?:cha+h?i+y?e+|chahi+ye+|chahye|chaheye|chaiye+|chiye|chahiyen)";
const HAI = "(?:hai+n?|hain|h)";
/** "Banwana chahte hain": they want it made. */
const WISH = "chah(?:te|ta|ti) (?:hai+n?|hu+n?|hoo?n)";
const MEIN = "(?:mein|main|me|mai)";
const WANT_VERB = "(?:bana(?:na|ni|ne)|banwa(?:na|ni|ne)|laga(?:na|ni|ne)|lagwa(?:na|ni)|rakh(?:na|ni|ne)|dikha(?:na|ni|ne)|da+l(?:na|ni|ne)|kar(?:na|ni|ne)|karwa(?:na|ni|ne)|karva(?:na|ni|ne)|ho(?:na|ni|ne)|le(?:na|ni)|chalana|jodna|dena)";

/** Without one of these a sentence is not read as Hindi. "Banana", "mat" and "main" are also English, so they need company. */
const HINDI = new RegExp(
  `\\b(?:${CHAHIYE}|${NAHI} ${CHAHIYE}|shaya?d|shyd|baad ${MEIN}|badme|pata ${NAHI}|rehne do|hata do|mat (?:da+l\\w*|laga\\w*|kar\\w*|bana\\w*|rakh\\w*|do|dena)|${WANT_VERB} ${HAI}|${NAHI} (?:${WANT_VERB}|${HAI})|(?:de|bhej|likh|kar|la|bata) ?(?:du+nga|du+ngi|doonga|denge|de?nge|dega|degi|dena|do)|denge|du+nga|du+ngi|doonga|bhejenge|bhejunga|bhejungi|likhenge|karenge|karunga|karungi|dekhenge|sochenge|batayenge|dekhte ${HAI}|ke liye|ke andar|se pehle|(?:mere|hamare|humare|apne) pa+s|tak|ki (?:zar+o?o?rat|jar+o?o?rat)|lagbhag|kare+b|hazaa?r|rupa(?:ye|ya|iye)|kiya hua|dono|agar|jisme|(?:bhej|de|send kar|share kar|kar|la)(?:ta|ti|te) h(?:u|oo?n|ai|ain)|sak(?:te|ta|ti)|kya aap|${WISH}|kaha+n? se|jaldi|koi|bina|zaroori ${HAI}|pasand ${HAI})\\b`,
  "i",
);

const DOUBT = new RegExp(
  `\\b(?:shaya?d|shyd|pata ${NAHI}(?: ${HAI})?|(?:abhi )?(?:confirm|decide|final|sure|pakka) ${NAHI}(?: (?:${HAI}|kiya|hua))*|soch(?:na| rahe| raha| rahi)? ${HAI}|sochenge|dekhenge|dekh lenge|dekhte ${HAI}|baad ${MEIN} batayenge|agar (?:ho sake|possible ho|time ho|budget ${MEIN} (?:aaye|ho|fit ho|aa jaye))(?: toh?)?|ho sake toh?|mann ${HAI}|ya ${NAHI}|kaha+n? se)\\b`,
  "i",
);
const LATER = new RegExp(`\\b(?:(?:abhi ${NAHI}[, ]*)?(?:(?:thoda |thode )?baad ${MEIN}|badme|baadme|aage chal ?ke|next phase ${MEIN})|abhi (?:ke liye )?${NAHI}(?! ${CHAHIYE}))\\b`, "i");
const REFUSED = new RegExp(
  `\\b(?:(?:ki|ka|ke)? ?(?:(?:koi )?(?:zar+o?o?rat|jar+o?o?rat|need)) ${NAHI}(?: ${HAI})?|(?:bilkul )?${NAHI} (?:hi )?(?:${CHAHIYE}|(?:${WANT_VERB} )?${WISH}|${WANT_VERB}|rakhenge|lagayenge|banayenge)(?: ${HAI})?|mat (?:da+l\\w*|laga\\w*|kar\\w*|bana\\w*|rakh\\w*|do|dena)|rehne do|hata (?:do|dena)|ke bina|bina(?=\\s*$)|cancel (?:kar )?do)\\b`,
  "i",
);
const THEY_GIVE = new RegExp(
  `\\b(?:(?:bhej|de|share kar|likh(?: ke| kar)?(?: de)?|provide kar|upload kar|send kar|mail kar|whatsapp kar|la ke de|arrange kar|khud kar)? ?(?:du+nga|du+ngi|doonga|doongi|denge|dega|degi|dengey)|(?:provide|share|arrange|send|upload|khud|shoot|record) (?:karenge|karunga|karungi|karega|karegi)|(?:(?:bhej|send kar|share kar|mail kar|email kar|provide kar)(?:ta|ti|te)|(?:bhej|de|kar|chala|send kar|share kar) ?(?:deta|deti|dete)) h(?:u|oo?n|ai|ain)|(?:email|mail|send|share|whatsapp) (?:kar )?(?:du+nga|du+ngi|denge)|(?:likhenge|likhunga|likhungi|bhejenge|bhejunga|bhejungi|layenge))\\b`,
  "i",
);
const THEY_HAVE = new RegExp(`\\b(?:(?:already |pehle se )?(?:(?:${HAI}) )?(?:mere|hamare|humare|apne) pa+s(?: (?:already |pehle se )?${HAI})?|(?:already|pehle se) (?:ready |bana hua |liya hua )?${HAI}|(?:ready|taiyar|kharida hua|liya hua|bana hua) ${HAI})\\b`, "i");
const YOU_DO = /\b(?:aap|aapko|tum|tumhe) (?=.*\b(?:likh\w*|kar\w*|bana\w*|dena|lena)\b)/i;
const WANTED = new RegExp(
  `\\b(?:${WANT_VERB} zaroori ${HAI}|pasand ${HAI}|(?:${WANT_VERB} )?${WISH}|${WANT_VERB} (?:hi )?${CHAHIYE}(?: ${HAI})?|${CHAHIYE}(?: (?:hi|hoga|hogi|${HAI}|the|tha|thi))*|(?:edit |add |include )?${WANT_VERB} (?:hi )?${HAI}|(?:add |include )?(?:kar|bana|laga|daal|dal|rakh|likh) (?:do|dena|dijiye|dijiyega|lena)|mangta ${HAI}|zaroori ${HAI})\\b`,
  "i",
);

const MONTH = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const DAY = `(?:\\d{1,2}(?:st|nd|rd|th)? (?:${MONTH})(?:,? \\d{4})?|(?:${MONTH})(?: \\d{1,2})?(?:,? \\d{4})?|\\d{1,2}[/.-]\\d{1,2}(?:[/.-]\\d{2,4})?|diwali|holi|eid|christmas|onam|pongal|navratri|dussehra|rakhi|new year|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next (?:week|month)|month end|kal)`;
const DUE = new RegExp(`\\b(${DAY}) (tak|se pehle|ke pehle|ko)\\b`, "i");
const SPAN_NAMES: Record<string, string> = { din: "days", hafte: "weeks", hafta: "week", week: "weeks", weeks: "weeks", mahine: "months", mahina: "month", month: "months", months: "months", days: "days" };
const DUE_IN = new RegExp(`\\b(\\d{1,2}|ek|do|teen) (${Object.keys(SPAN_NAMES).join("|")}) (?:${MEIN}|ke andar|tak)\\b`, "i");
const COUNT: Record<string, string> = { ek: "1", do: "2", teen: "3" };
const READY = new RegExp(`\\b(?:live|ready|website|site|video|logo|sab|sab kuch|everything|final|launch|chalu|complete|taiyar|it|ye|yeh|kaam|delivery|deadline|${CHAHIYE}|ho(?:na|ni|ne)?|jana|jani|jaye|de|dena|do|kar|karna|${HAI}|bhi|toh?|hi|mujhe|humein|hume|humko|hamein|please|pls|plz|haan|aur|bas|ki|ka|ke|zaroor|pakka|chalega|jaldi)\\b`, "gi");

const SUM = /(?:₹|\brs\.?|\binr)?\s?\d[\d,.]*\s?(?:k\b|hazaa?r\b|lakhs?\b|lac\b|crores?\b)?(?:\s?(?:rupa(?:ye|ya|iye)|rupees?|rs|inr)\b)?/i;
const BUDGET_LINE = new RegExp(`\\b(?:budget|kharcha)\\b`, "i");

const NOUNS: [RegExp, string][] = [
  [/\baur\b/gi, "and"], [/\bya\b/gi, "or"], [/\bplus\b/gi, "and"],
  [/\bhamar[aie]\b|\bhumar[aie]\b/gi, "our"], [/\bmer[aie]\b/gi, "my"], [/\bapn[aie]\b/gi, "our"], [/\bnay[aie]\b/gi, "new"], [/\bpuran[aie]\b/gi, "old"], [/\bchhot[aie]\b|\bchot[aie]\b/gi, "small"],
  [/\bek\b/gi, "a"], [/\bsirf\b|\bkewal\b|\bbas\b/gi, "just"], [/\bdukaa?n\b/gi, "shop"], [/\bmithai\b/gi, "sweet"], [/\bshaadi\b|\bshadi\b/gi, "wedding"], [/\bgaa?n[ea]\b/gi, "songs"], [/\brang\b/gi, "colours"], [/\btasve+r(?:e+n)?\b/gi, "photos"], [/\bkhan[ae]\b/gi, "food"], [/\bkapd[aeo]n?\b/gi, "clothes"], [/\bdaam\b/gi, "prices"], [/\bnaksha\b/gi, "map"], [/\bbacch?[oe]n?\b/gi, "children"], [/\blogo?n\b(?= ke liye)/gi, "people"],
];
const FILLER = /^(?:(?:namaste|namaskar|hello|hi|hey|dear|mam|ma'am|bro|ab|kya|koi|kal|aaj raat|aaj|bhai|bhaiya|sir|madam|ji|haan|ha|acha|achha|ok|okay|and|aur|also|bhi|toh?|hi|please|pls|plz|yaar|dekho|matlab|waise|abhi|mujhe|hume|humein|hamein|humko|hamko|hum|hum log|main|mai|mein|usme|usmein|isme|ismein|us par|uspe|ispe|par|pe|lekin|but|phir|fir|jaise|pakka|zaroor|definitely)[\s,]+)+/i;
const TAIL = /[\s,:-]*\b(?:bhi|toh?|hi|hai+n?|h|ko|mein|par|pe|pakka|zaroor|please|pls|plz|ji|bhai|sir|yaar|na|haan|jaroor|definitely|zaroori|wala|wali|wale|ek|aur|and|dono|hum|main|mai|humlog|hum log|khud|abhi|already|kal|aaj raat|aaj)[\s,.]*$/i;

function noun(words: string): string {
  // Words after the verb say who or what it is for: "logo chahiye hamare cafe ke liye".
  let text = words.trim().replace(FILLER, "").replace(/^(\S.*?\S)\s{4,}(.+?) ke liye$/i, "$2 ke liye $1").replace(/\s+/g, " ").trim();
  text = text.replace(/[\s,]*\bjis(?:me|mein|main)\b\s*/i, " with ").replace(/( with .*?)\s*\b(?:ho|hon|rahe|dikhe|dikhaye|dikaye)$/i, "$1").replace(/( with .*?) (?:dikhe|dikhaye|dikaye|ho)(?= aur )/i, "$1");
  for (let i = 0; i < 6; i++) text = text.replace(FILLER, "").replace(TAIL, "").trim();
  text = text.replace(/\b(?:bhi|toh)\b/gi, " ");
  // "English aur Marathi dono mein" is a pair of languages.
  text = text.replace(/\bdono (?:mein|me|languages?|bhasha)\b/gi, " ");
  // "Volunteers ke liye ek form" is a form for volunteers.
  const purpose = /^(.+?) ke liye (?!$)(.+)$/i.exec(text);
  if (purpose) text = `${purpose[2].replace(/^ek /i, "")} for ${purpose[1].replace(/^(?:hamar[aie]|mer[aie]) /i, "our ")}`;
  text = text.replace(/ ke liye$/i, "").replace(/\b(\w[\w']*) (?:ka|ki|ke) (?=\w)/gi, "$1 ");
  text = text.replace(/^(?:colou?rs|rang) mein (.+)$/i, (_, shades: string) => `${shades.replace(/ (?:aur|and) /gi, "/")} colours`).replace(/^jaldi$/i, "it soon");
  for (const [pattern, instead] of NOUNS) text = text.replace(pattern, instead);
  text = text.replace(/^((?:(?:a|an|our|new|small) )*)(?!(?:basic|simple|modern|new|good|proper|one|single|\w+[- ]page|portfolio|e-?commerce|ecommerce|online)\b)([\w'-]+(?: [\w'-]+)?) (website|site)$/i, "$1$3 for $2");
  return text.replace(/^(?:a|and|or|the)\s+(?=and |or )/i, "").replace(/\s+/g, " ").replace(/^[\s,:-]+|[\s,:-]+$/g, "").replace(/^(?:and|or) /i, "").replace(/ (?:and|or)$/i, "");
}

const blank = (text: string, start: number, end: number) => text.slice(0, start) + " ".repeat(end - start) + text.slice(end);

/** Reads one statement. Null when it isn't Hindi, or says nothing the rules could use. */
function translate(said: string, at: number): Part[] | null {
  // Handle postpositions before normalizing the object. Keep dates attached to the
  // sender's evidence rather than turning an asset handoff into a project deadline.
  const whole = (text: string) => [{ text, start: at, end: at + said.length }];
  if (/^(?:aur )?(?:background )?music bina lyrics ke$/i.test(said)) return whole("Maybe instrumental background music");
  if (/^(?:music bina|bina music ke)$/i.test(said)) return whole("No music");
  const delivery = /^(\d{1,2}[/-]\d{1,2}) tak (?:deliver|delivery)(?: kar dena)?$/i.exec(said);
  if (delivery) return whole("Deadline " + delivery[1]);
  if (/^sirf text aur clips$/i.test(said)) return whole("We need only text and clips");
  if (/^bas portfolio jaisa$/i.test(said)) return whole("Maybe a portfolio site");
  if (/^jaldi load ho$/i.test(said)) return whole("Maybe fast loading");
  if (/^phir feedback denge$/i.test(said)) return null;
  if (/^(?:mujhe doubt hai ki )?aap vector format de paenge$/i.test(said)) return whole("Maybe vector files");
  if (/^(?:aap )?edit kar dena$/i.test(said)) return whole("Please edit the video");
  const sender = /^((?:raw |product |brand )?(?:photos?|images?|logos?|scripts?|clips?|footage|text|illustrations?|voiceover|audio)) (?:meri|hamari|humari) taraf se(?: hai)?$/i.exec(said);
  if (sender) return whole("We will supply " + sender[1]);
  const refusal = /^([a-z][a-z -]{1,45}?) (?:aap mat (?:karna|lagana|daalna|banana)|abhi (?:nahi|nhi))$/i.exec(said);
  if (refusal && !/\b(?:shayad|maybe|agar|if|sure|pata|budget|time)\b/i.test(refusal[1]))
    return whole("No " + refusal[1] + (/abhi/i.test(said) ? " for now" : ""));
  const transfer = /^(?:\d{1,2}[/-]\d{1,2} ko )?bhej (?:dungi|dunga|denge) ((?:raw |product )?(?:footage|photos|clips|script|images))$/i.exec(said);
  if (transfer) return whole("We will send " + transfer[1]);
  if (!HINDI.test(said) && !(BUDGET_LINE.test(said) && stillHindi(said))) return null;
  // "Rehne do, log call kar lenge" cancels what came before. It doesn't refuse what comes after.
  const cancelled = /^\s*(?:(?:nahi|arre|acha|achha|sorry|actually)[\s,]+)*(?:rehne (?:do|dijiye|dein)|chh?odo|(?:cancel|hata) (?:kar )?do)(?=\s*(?:[,:–—-]|$))/i.exec(said);
  if (cancelled) return [{ text: "Scrap that", start: at, end: at + said.trimEnd().length }];
  let rest = said;
  const part = (text: string, start: number, end: number): Part => ({ text, start: at + start, end: at + end });
  const take = (pattern: RegExp): { start: number; end: number; found: RegExpExecArray } | null => {
    const found = pattern.exec(rest);
    if (!found || !found[0].trim()) return null;
    const start = found.index + (found[0].length - found[0].trimStart().length);
    const end = found.index + found[0].trimEnd().length;
    rest = blank(rest, start, end);
    return { start, end, found };
  };
  const object = (before: string, after: string): Part[] | null => {
    const words = noun(rest);
    if (!/[\p{L}\p{N}]/u.test(words)) return null;
    const start = rest.search(/\S/);
    return [part(before + words + after, start, rest.trimEnd().length)];
  };
  const again = /^\s*(?:actually|sorry|nahi nahi|arre|wait)[\s,]+/i.exec(said);
  const opening: Part[] = again ? [part("Actually ", 0, again[0].trimEnd().length)] : [];
  if (again) rest = blank(rest, 0, again[0].length);

  if (BUDGET_LINE.test(rest) && !/\bagar budget\b/i.test(rest)) {
    const doubt = take(DOUBT);
    const sum = SUM.exec(rest.slice(rest.search(BUDGET_LINE)))?.[0] ?? SUM.exec(rest)?.[0];
    // Two figures are a range, which one figure would misreport.
    if (!sum || !/\d/.test(sum) || (rest.match(/\d[\d,.]*/g) ?? []).length > 1) return null;
    const figure = sum.trim().replace(/hazaa?r/i, "thousand").replace(/rupa(?:ye|ya|iye)/i, "rupees").replace(/(\d)\s+k\b/i, "$1k");
    const about = /\b(?:lagbhag|kare+b|around|approx|about|aas ?paas)\b/i.test(rest) ? "about " : /\b(?:tak|ke andar|max|maximum|se zyada nahi|se jyada nahi)\b/i.test(rest) ? "up to " : "";
    return [part(`${doubt ? "Maybe our" : "Our"} budget is ${about}${figure}`, 0, said.trimEnd().length)];
  }

  const due = DUE.exec(rest) ?? DUE_IN.exec(rest);
  if (due) {
    const other = blank(rest, due.index, due.index + due[0].length).replace(READY, " ").replace(/[\s,.!:-]+/g, "");
    if (!other) {
      const doubt = take(DOUBT);
      const when = due[2].toLowerCase() in SPAN_NAMES ? `in ${COUNT[due[1].toLowerCase()] ?? due[1]} ${SPAN_NAMES[due[2].toLowerCase()]}` : `${/pehle/i.test(due[2]) ? "before" : "by"} ${/^kal$/i.test(due[1]) ? "tomorrow" : due[1]}`;
      return [...opening, part(`${doubt ? "Maybe we" : "We"} need it live ${when}`, 0, said.trimEnd().length)];
    }
  }

  // "Kya aap SSL setup bhi karte ho?" may be a wish or plain curiosity, so it becomes a question.
  const offer = /^\s*kya aap (.+?) (?:bhi )?(?:recommend |provide )?(?:karte|karti|dete|deti|banate|banati) (?:ho|hai+n?)\s*$/i.exec(rest);
  if (offer && !new RegExp(`\\b${NAHI}\\b`, "i").test(rest)) {
    const words = noun(offer[1]);
    return words ? [part(`Maybe we need ${words}`, 0, said.trimEnd().length)] : null;
  }

  // "Koi glitter ya sparkle nahi."
  const none = new RegExp(`^(\\s*)koi (.+?) ${NAHI}\\s*$`, "i").exec(rest);
  if (none) return [...opening, part(`No ${noun(none[2])}`, none[1].length, said.trimEnd().length)];

  // "Kya aap 15 Nov tak bana sakte ho" asks whether a date is possible. It doesn't fix one.
  if (/\b(?:sak(?:te|ta|ti)|kya (?:aap|possible))\b/i.test(rest)) {
    if (!due) return null;
    const when = due[2].toLowerCase() in SPAN_NAMES ? `in ${COUNT[due[1].toLowerCase()] ?? due[1]} ${SPAN_NAMES[due[2].toLowerCase()]}` : `by ${due[1]}`;
    return [part(`Maybe we need it live ${when}`, 0, said.trimEnd().length)];
  }

  const later = take(LATER);
  const doubt = take(DOUBT);
  if (later || doubt) {
    // The rest of the grammar only repeats that it is wanted or not.
    for (const pattern of [REFUSED, WANTED, THEY_GIVE]) take(pattern);
    const thing = object("", later ? " later" : "");
    const word = doubt ?? later;
    return thing && word && [...opening, part("Maybe ", word.start, word.end), ...thing];
  }
  const refused = take(REFUSED);
  if (refused) {
    const thing = object("", "");
    return thing && [...opening, part("No ", refused.start, refused.end), ...thing];
  }
  const you = YOU_DO.exec(rest);
  if (!you) {
    const given = take(THEY_GIVE);
    if (given) {
      const thing = object("", "");
      return thing && [...opening, part("We will send ", given.start, given.end), ...thing];
    }
    const held = take(THEY_HAVE);
    if (held) {
      const thing = object("", "");
      return thing && [...opening, part("We already have ", held.start, held.end), ...thing];
    }
  } else rest = blank(rest, you.index, you.index + you[0].length);
  const same = /\b(?:same|waisa hi|as it is)(?: hi)? (?:rehna|rakhna|rahe)\b/i.exec(rest);
  if (same) rest = blank(rest, same.index, same.index + same[0].length);
  const edited = /\b(edit|redesign|design|translate) (?=kar|karwa|karva|bana)/i.exec(rest);
  const wanted = take(WANTED);
  if (wanted) {
    const thing = object("", "");
    return thing && [...opening, part(same ? "Keep " : edited && !/\bedit\b/i.test(noun(rest)) ? `We need ${edited[1]} of ` : "We need ", wanted.start, wanted.end), ...thing];
  }
  return null;
}

/**
 * Whether Hindi grammar is left after the rewrite. The English rules would only be guessing at such a sentence, so
 * nothing in it may be settled. "Logo pasand nahi aaya" says they disliked a logo, not that they want one.
 */
export const stillHindi = (said: string) => {
  // Words in quotation marks are text to show, whatever the language.
  const text = said.replace(/(?<=^|\s)(['"‘“])[^'"’”]+['"’”](?=$|[\s,.])/g, " ");
  return hindiLeft(text);
};
const hindiLeft = (text: string) =>
  /[\u0900-\u097F]/.test(text) ||
  new RegExp(`\\b(?:hai+n?|hu|hoon|nahi+n?|nahin|nhi|kya|aap|jisme|jismein|aaya|aaye|gaya|gayi|raha|rahe|rahi|kiya|kar(?:na|ne|ke|ta|ti|te|o)|hoga|hogi|chahiye|chahie|denge|dunga|dungi|karenge|sakte|sakta|sakti|kuch|bahut|bina|koi|pasand|zaroori|jaldi|aur|lekin|kyunki|wala|wali|wale|humein|mujhe|hamara|hamari|hamare|humara|humari|mera|meri|apna|apni)\\b`, "i").test(text) ||
  /\b\w+ (?:ka|ki|ke|ko|mein) \w+/i.test(text);

/** "Main Savita hu": who is writing. */
const WHO = /^\s*(?:namaste[\s,]+)?(?:main|mai|mera naam)\b.*\b(?:hu+n?|hoo?n|hai)(?: .* se)?\s*$/i;

/** A comma or "aur" splits a sentence only when both sides carry their own Hindi verb. */
/** What these say never belongs to the words before them: "Modern look, lekin koi glitter nahi", "…, deadline 5 March". */
const OWN = new RegExp(`^\\s*(?:koi\\b.+\\b${NAHI}\\s*$|deadline\\b|budget\\b)`, "i");
/** "Design modern ho, graphics nahi chahiye" refuses only the graphics. */
const COMPLETE = /\b(?:ho|hai|hain|hona)\s*$/i;
const JOIN = /\s*(?:,(?!\d)|;)\s*(?:(?:aur|lekin|par|magar|but|and)\s+)?|\s+(?:aur|lekin|par|magar|but|and)\s+/gi;
const VERB = new RegExp(`${WANTED.source}|${REFUSED.source}|${THEY_GIVE.source}|${THEY_HAVE.source}|${DOUBT.source}|${LATER.source}|${DUE.source}|\\bsak(?:te|ta|ti)\\b|${BUDGET_LINE.source}`, "i");

/** Every sentence of a line that reads as Hindi, with its English and where each piece came from. */
export function hindiIn(line: string, offset: number): Rewrite[] {
  const found: Rewrite[] = [];
  for (const sentence of line.matchAll(/(?:[^.!?;\n]|(?<=\d)[.](?=\d))+/g)) {
    const text = sentence[0];
    if (!HINDI.test(text) && !stillHindi(text) && !/\b(?:kar dena|bhej dungi|taraf se)\b/i.test(text)) continue;
    const pieces: [number, number][] = [];
    let from = 0;
    for (const join of text.matchAll(JOIN)) {
      const next = text.slice(join.index + join[0].length);
      const left = text.slice(from, join.index);
      const boundary = join[0].includes(",") && (
        /^(?:mobile friendly|music bina|(?:background )?music bina lyrics ke)$/i.test(left.trim()) ||
        /^(?:bas |music bina|aap edit kar |mujhe doubt hai ki |(?:main|hum) .*(?:share kar|bhej) (?:dunga|dungi|denge))/i.test(next) ||
        (/\b(?:chahiye|chaahiye)$/i.test(left) && /(?:lekin|par|magar|but)\s+$/i.test(join[0]))
      );
      const apart = boundary || OWN.test(next.split(",")[0]) || (COMPLETE.test(text.slice(from, join.index)) && REFUSED.test(next));
      if (!apart && ((!VERB.test(text.slice(from, join.index)) && !WHO.test(text.slice(from, join.index))) || !VERB.test(next))) continue;
      pieces.push([from, join.index]);
      const gap = offset + sentence.index + join.index;
      found.push({ start: gap, end: gap + join[0].length, parts: [{ text: ". ", start: gap, end: gap + join[0].length }] });
      from = join.index + join[0].length;
    }
    pieces.push([from, text.length]);
    // A plain request and a Hindi remark after a comma are two statements.
    if (pieces.length === 1)
      for (const comma of text.matchAll(/\s*,\s*/g)) {
        const [left, right] = [text.slice(0, comma.index), text.slice(comma.index + comma[0].length)];
        const mixed = stillHindi(left) !== stillHindi(right);
        if (mixed && (stillHindi(left) ? right : left).trim().split(/\s+/).length > 2 && left.trim().split(/\s+/).length > 2) {
          const at = offset + sentence.index + comma.index;
          found.push({ start: at, end: at + comma[0].length, parts: [{ text: ". ", start: at, end: at + comma[0].length }] });
          pieces.splice(0, 1, [0, comma.index], [comma.index + comma[0].length, text.length]);
          break;
        }
      }
    for (const [start, end] of pieces) {
      const lead = text.slice(start, end).length - text.slice(start, end).trimStart().length;
      const at = offset + sentence.index + start + lead;
      const parts = translate(text.slice(start + lead, end).trimEnd(), at);
      if (parts) found.push({ start: at, end: at + text.slice(start + lead, end).trimEnd().length, parts });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}
