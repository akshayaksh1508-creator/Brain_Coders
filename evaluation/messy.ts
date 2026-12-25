import type { Pair, Request } from "./types";

/**
 * Fictional chats in Hinglish, Devanagari and hurried English, for all three project types. Written before the
 * reading rules were changed for them, then used to improve those rules. It is an open set, not a blind one.
 */
export const MESSY: Request[] = [
  {
    id: 101, about: "Sweet shop, Hinglish",
    text: "Bhai website chahiye hamari mithai ki dukaan ke liye. Menu page aur contact page chahiye. Shayad online order bhi. Photos main bhej dunga. Budget 20 hazaar tak. Diwali se pehle live chahiye.",
    facts: [["confirmed", /menu/i, "Menu page aur contact page chahiye"], ["confirmed", /contact/i, "Menu page aur contact page chahiye"], ["ask", /order/i, "Shayad online order bhi"], ["provides", /photo/i, "Photos main bhej dunga"], ["confirmed|ask", /budget|20/i, "Budget 20 hazaar tak"], ["ask|confirmed", /diwali|launch|live/i, "Diwali se pehle live chahiye"]],
    stated: ["budget", "deadline", "content"],
  },
  {
    id: 102, about: "Coaching centre, exclusions",
    text: "Hello sir, coaching ka website banwana hai. Admission form chahiye aur fees ka page. Login nahi chahiye. Blog mat daalo. Logo hum denge.",
    facts: [["confirmed", /admission|form/i, "Admission form chahiye aur fees ka page"], ["confirmed", /fee/i, "Admission form chahiye aur fees ka page"], ["excluded", /login|log in/i, "Login nahi chahiye"], ["excluded", /blog/i, "Blog mat daalo"], ["provides", /logo/i, "Logo hum denge"]],
    stated: ["content"],
  },
  {
    id: 103, about: "Salon, Devanagari",
    text: "हमें सैलून के लिए वेबसाइट चाहिए। गैलरी पेज चाहिए। ऑनलाइन बुकिंग शायद बाद में। ब्लॉग नहीं चाहिए। फोटो हम भेज देंगे।",
    facts: [["confirmed", /gallery|गैलरी/i, "गैलरी पेज चाहिए"], ["ask", /booking|बुकिंग/i, "ऑनलाइन बुकिंग शायद बाद में"], ["excluded", /blog|ब्लॉग/i, "ब्लॉग नहीं चाहिए"], ["provides", /photo|फोटो/i, "फोटो हम भेज देंगे"]],
    stated: ["content"],
  },
  {
    id: 104, about: "Tiffin service, chat export",
    text: "[12/12/26, 9:14 pm] Neha: hi, tiffin service ke liye site\n[12/12/26, 9:15 pm] Neha: daily menu dikhana hai\n[12/12/26, 9:15 pm] Neha: whatsapp button bhi lagana hai\n[12/12/26, 9:16 pm] Neha: payment abhi nahi, baad mein dekhenge\n[12/12/26, 9:17 pm] Neha: 15 january tak ready chahiye",
    facts: [["confirmed", /menu/i, "daily menu dikhana hai"], ["confirmed", /whatsapp/i, "whatsapp button bhi lagana hai"], ["ask|excluded", /pay/i, "payment abhi nahi, baad mein dekhenge"], ["confirmed", /15 jan/i, "15 january tak ready chahiye"]],
    stated: ["deadline"],
  },
  {
    id: 105, about: "Gym, mixed sentence",
    text: "Gym ke liye 4 pages chahiye - Home, Trainers, Plans, Contact. Membership ka online payment pakka chahiye. App nahi banana. Domain already hai mere paas.",
    facts: [["confirmed", /home/i, "Home, Trainers, Plans, Contact"], ["confirmed", /trainer/i, "Home, Trainers, Plans, Contact"], ["confirmed", /plan/i, "Home, Trainers, Plans, Contact"], ["confirmed", /contact/i, "Home, Trainers, Plans, Contact"], ["confirmed", /pay/i, "Membership ka online payment pakka chahiye"], ["excluded", /app/i, "App nahi banana"], ["provides", /domain/i, "Domain already hai mere paas"]],
    stated: ["hosting"],
  },
  {
    id: 106, about: "Boutique, undecided",
    text: "Boutique ki website banani hai. Product catalogue chahiye. Cart lagana hai ya nahi abhi pata nahi. Delivery tracking agar budget mein aaye toh. Budget lagbhag 35k.",
    facts: [["confirmed", /catalog/i, "Product catalogue chahiye"], ["ask", /cart/i, "Cart lagana hai ya nahi abhi pata nahi"], ["ask", /tracking|delivery/i, "Delivery tracking agar budget mein aaye toh"], ["ask|confirmed", /35|budget/i, "Budget lagbhag 35k"]],
    stated: ["budget"],
  },
  {
    id: 107, about: "Clinic, Devanagari with English words",
    text: "नमस्ते, क्लिनिक की website बनवानी है। Doctor का timings page चाहिए। Appointment form चाहिए। Login की जरूरत नहीं है। 10 February 2027 तक live होना चाहिए।",
    facts: [["confirmed", /timing/i, "Doctor का timings page चाहिए"], ["confirmed", /appointment/i, "Appointment form चाहिए"], ["excluded", /login/i, "Login की जरूरत नहीं है"], ["confirmed", /10 feb/i, "10 February 2027 तक live होना चाहिए"]],
    stated: ["deadline"],
  },
  {
    id: 108, about: "Cafe, hurried English",
    text: "hey need site 4 my cafe asap. menu, map n opening hrs pls. insta feed wud be nice. no online orders rn. will drop pics on whatsapp tmrw",
    facts: [["confirmed", /menu/i, "menu, map n opening hrs"], ["confirmed", /map/i, "menu, map n opening hrs"], ["confirmed", /hour|hrs/i, "menu, map n opening hrs"], ["ask", /insta/i, "insta feed wud be nice"], ["excluded|ask", /order/i, "no online orders rn"], ["provides", /pic|photo/i, "will drop pics on whatsapp"]],
    stated: ["content"],
  },
  {
    id: 109, about: "Logo for a cafe", type: "branding",
    text: "We need a logo for Chai Junction. Also a menu card design and two Instagram post templates. Maybe a signboard later. We don't need a mascot. Our colours are maroon and cream. Budget is ₹18,000.",
    facts: [["confirmed", /logo/i, "We need a logo for Chai Junction"], ["confirmed", /menu/i, "a menu card design and two Instagram post templates"], ["confirmed", /instagram|template/i, "a menu card design and two Instagram post templates"], ["ask", /sign/i, "Maybe a signboard later"], ["excluded", /mascot/i, "We don't need a mascot"], ["confirmed", /18,?000/, "Budget is ₹18,000"]],
    fine: [["confirmed|provides", /colou?r|maroon/i, "Our colours are maroon and cream"]],
    stated: ["budget"],
  },
  {
    id: 110, about: "Rebrand, Hinglish", type: "branding",
    text: "Company ka naya logo chahiye aur visiting card. Letterhead shayad. Purana tagline same rehna chahiye. Source files bhi chahiye. 5 March tak de dena.",
    facts: [["confirmed", /logo/i, "Company ka naya logo chahiye aur visiting card"], ["confirmed", /card/i, "Company ka naya logo chahiye aur visiting card"], ["ask", /letterhead/i, "Letterhead shayad"], ["confirmed", /source/i, "Source files bhi chahiye"], ["confirmed", /5 mar/i, "5 March tak de dena"]],
    fine: [["confirmed", /tagline/i, "Purana tagline same rehna chahiye"]],
    stated: ["deadline"],
  },
  {
    id: 111, about: "Brand kit, formats", type: "branding",
    text: "Looking for a brand kit: logo in horizontal and icon versions, colour palette, font pairing and packaging label. We will share the old logo. No stationery please. Final files in SVG and PNG.",
    facts: [["confirmed", /logo|version/i, "logo in horizontal and icon versions"], ["confirmed", /palette|colou?r/i, "colour palette"], ["confirmed", /font/i, "font pairing"], ["confirmed", /pack|label/i, "packaging label"], ["provides", /logo/i, "We will share the old logo"], ["excluded", /station/i, "No stationery please"], ["confirmed", /svg|png|file/i, "Final files in SVG and PNG"]],
    stated: ["content"],
  },
  {
    id: 112, about: "Promo reel", type: "video",
    text: "We need a 30 second promo reel for our gym. Add captions in English and Hindi. Background music please. Maybe a voiceover. We'll send the raw footage. No drone shots. Need it by 20 January 2027.",
    facts: [["confirmed", /30|reel/i, "a 30 second promo reel"], ["confirmed", /caption/i, "Add captions in English and Hindi"], ["confirmed", /music/i, "Background music please"], ["ask", /voice/i, "Maybe a voiceover"], ["provides", /footage/i, "We'll send the raw footage"], ["excluded", /drone/i, "No drone shots"], ["confirmed", /20 jan/i, "Need it by 20 January 2027"]],
    stated: ["deadline", "content"],
  },
  {
    id: 113, about: "Wedding film, Hinglish", type: "video",
    text: "Shaadi ka video edit karwana hai. 3 minute ka teaser chahiye aur full film 20 minute ki. Drone shots hum denge. Subtitles nahi chahiye. Gaane shayad change karenge.",
    facts: [["confirmed", /teaser|3 min/i, "3 minute ka teaser chahiye aur full film 20 minute ki"], ["confirmed", /film|20 min/i, "3 minute ka teaser chahiye aur full film 20 minute ki"], ["provides", /drone/i, "Drone shots hum denge"], ["excluded", /subtitle/i, "Subtitles nahi chahiye"], ["ask", /song|gaan|music|change/i, "Gaane shayad change karenge"]],
    // Added after the first run. Asking for the edit is a fair card that the first labels left out.
    fine: [["confirmed", /edit/i, "Shaadi ka video edit karwana hai"]],
    stated: ["content"],
  },
  {
    id: 114, about: "YouTube series", type: "video",
    text: "Need 4 YouTube videos, around 5 mins each, plus vertical cuts for Reels. Intro animation with our logo. You write the script. Not sure about subtitles. Budget max 40k INR.",
    facts: [["confirmed", /youtube|4|video/i, "Need 4 YouTube videos"], ["confirmed", /vertical|reel|cut/i, "vertical cuts for Reels"], ["confirmed", /intro|animation/i, "Intro animation with our logo"], ["confirmed", /script/i, "You write the script"], ["ask", /subtitle/i, "Not sure about subtitles"], ["confirmed", /40/, "Budget max 40k INR"]],
    stated: ["budget"],
  },
  {
    id: 115, about: "NGO, long and chatty",
    text: "Namaste ji, kaise ho aap. Hum log ek chhota NGO chalate hain Pune mein. Purani website bahut slow hai. Donate button toh hona hi chahiye. Volunteers ke liye ek form bhi rakhna hai. English aur Marathi dono mein chahiye. Baaki aap dekh lo. Content hum likh ke denge. Thank you!",
    facts: [["confirmed", /donat/i, "Donate button toh hona hi chahiye"], ["confirmed", /form|volunteer/i, "Volunteers ke liye ek form bhi rakhna hai"], ["confirmed", /marathi|english/i, "English aur Marathi dono mein chahiye"], ["provides", /content|text/i, "Content hum likh ke denge"]],
    stated: ["content"],
  },
  {
    id: 116, about: "Bakery, changes their mind",
    text: "Gallery chahiye. Contact form chahiye. Actually gallery rehne do, sirf contact form. Budget 15000 rupaye fixed hai.",
    facts: [["ask|excluded", /gallery/i, "Actually gallery rehne do, sirf contact form"], ["confirmed", /contact|form/i, "Contact form chahiye"], ["confirmed", /15,?000/, "Budget 15000 rupaye fixed hai"]],
    stated: ["budget"],
  },
];

export const MESSY_PAIRS: Pair[] = [
  { id: 101, message: "Shayad blog bhi chahiye.", card: /blog/i, harmless: "Blog, maybe", changed: "Blog" },
  { id: 102, message: "Login nahi chahiye.", card: /login/i, harmless: "No login", changed: "Login for customers" },
  { id: 103, message: "Menu page chahiye.", card: /menu/i, harmless: "Menu page", changed: "Menu page with online ordering" },
  { id: 104, message: "Photos hum bhej denge.", card: /photo/i, harmless: "Photos", changed: "We take the photos" },
  { id: 105, message: "15 January tak live chahiye.", card: /jan|live|launch/i, harmless: "Live by 15 January", changed: "Live by 15 February" },
  { id: 106, message: "Budget 20000 rupaye hai.", card: /budget|20/i, harmless: "Budget: 20,000 rupees", changed: "Budget: 30,000 rupees" },
  { id: 107, message: "गैलरी पेज चाहिए।", card: /gallery|गैलरी/i, harmless: "Gallery page", changed: "Gallery page with videos" },
  { id: 108, message: "ब्लॉग नहीं चाहिए।", card: /blog|ब्लॉग/i, harmless: "No blog", changed: "Blog" },
  { id: 109, message: "Online payment baad mein dekhenge.", card: /pay/i, harmless: "Online payment, maybe later", changed: "Online payment at launch" },
  { id: 110, message: "Donate button lagana hai.", card: /donat/i, harmless: "Donate button", changed: "Donate button with monthly plans" },
];
