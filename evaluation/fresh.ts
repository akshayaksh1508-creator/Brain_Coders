import type { ProjectType } from "../lib/templates";

/**
 * Quotes and messages written on 29 December 2026, with their expected answers, before they were run.
 * Each round was scored once before anyone read its misses. The first scores are in README.md.
 */
const PRESCHOOL = "Hi, I'm Meera from Little Oaks Preschool. We need an admissions page, a photo gallery and a contact form. I will send the photos and our logo. No online fee payment. We may want a parent login later. Budget is ₹55,000 and it has to be live by 10 April 2027.";
const SPICES = "We need a logo and a visiting card for Rasa Spices. We'll give you the brand story. No packaging design. Maybe a brochure later. Budget ₹18,000.";
const LAUNCH = "We need a 60 second launch video with background music. We will provide the product footage. No voiceover. We might want a square version later. $1,200 budget. Ready by 3 June 2027.";

const LISTED = "Dear Meera,\n\nThank you for getting in touch. Here is my quote.\n\nWhat's included\n• Admissions page\n• Photo gallery\n• Contact form\n\nWhat I need from you\n• Photos\n• Your logo\n\nNot included\n• Online fee payment\n\nCost: ₹55,000\nLaunch: 10 April 2027\n\nA parent login can be added later if you decide you want it.\n\nBest,\nArjun";
const EMAIL = "Hi Meera, happy to help. For ₹55,000 we'll build the admissions page, photo gallery and contact form, live by 10 April 2027. Please send the photos and your logo. Online fee payment isn't part of this. We can look at a parent login later.";
const SCOPE = "Scope of work: admissions page, gallery of photos, contact form. You will share the photos and the logo. Fee payment online is excluded. The parent login is still to be decided. Total ₹55,000. Go live on 10 April 2027.";
const PLAN = "We will start on Monday and share a first draft within a week. The site has an admissions page, a photo gallery and a contact form. You send us photos and the logo. There is no online fee payment. Price ₹55,000, live by 10/04/2027. Parent login: not decided yet.";
const CARD = "Hi, for ₹18,000 I'll design a logo and a visiting card for Rasa Spices. You'll give me the brand story. Packaging design is not included. A brochure can be quoted separately later.";
const NUMBERED = "Deliverables\n1. Logo\n2. Visiting card\n\nClient to provide\n- Brand story\n\nExclusions\n- Packaging design\n\nOptional, to be decided\n- Brochure\n\nPrice: Rs. 18,000";
const EDIT = "We'll edit a 60 second launch video with background music from your product footage. There's no voiceover. A square version can wait until you decide. $1,200, ready by 3 June 2027.";
const LABELS = "Included: one 60 second launch video, background music. From you: product footage. Not included: voiceover. To decide: square version. Fee: $1,200. Delivery: June 3, 2027.";

export interface FreshQuotes {
  /** Each round was written after the rules had been changed again, and scored once. */
  round: 1 | 2 | 3;
  brief: string;
  type: ProjectType;
  /** Quotes that keep the agreement. */
  clean: string[];
  /** Quotes with one mistake, and what a warning about it has to mention. */
  changed: [quote: string, about: RegExp][];
}

export const FRESH_QUOTES: FreshQuotes[] = [
  {
    round: 1, brief: PRESCHOOL, type: "website", clean: [LISTED, EMAIL, SCOPE, PLAN],
    changed: [
      [EMAIL.replace("We can look at a parent login later.", "We'll also set up a parent login."), /login/i],
      [LISTED.replace("\n• Contact form", ""), /contact form/i],
      [EMAIL.replace("isn't part of this", "is included"), /fee payment|online payment/i],
      [SCOPE.replace("You will share the photos and the logo.", "You will share the logo. Our photographer will take the photos."), /photos/i],
      [EMAIL.replace("₹55,000", "₹65,000"), /65,?000/],
      [EMAIL.replace("10 April", "10 May"), /10 April/i],
      [LISTED.replace("• Contact form", "• Contact form\n• Blog with monthly posts"), /blog/i],
      [EMAIL.replace(" Online fee payment isn't part of this.", ""), /fee payment|online payment/i],
      [`${PLAN} We will also run your Google Ads for a month.`, /ads|commitment/i],
      [LISTED.replace("• Contact form", "• Contact form\n• Logo design").replace("\n• Your logo", ""), /logo/i],
    ],
  },
  {
    round: 1, brief: SPICES, type: "branding", clean: [CARD, NUMBERED],
    changed: [
      [CARD.replace("A brochure can be quoted separately later.", "A brochure is included too."), /brochure/i],
      [NUMBERED.replace("2. Visiting card", "2. Visiting card\n3. Packaging design").replace("\n\nExclusions\n- Packaging design", ""), /packaging/i],
      [CARD.replace("You'll give me the brand story.", "I'll write the brand story."), /brand story/i],
    ],
  },
  {
    round: 1, brief: LAUNCH, type: "video", clean: [EDIT, LABELS],
    changed: [
      [`${EDIT.replace("from your product footage", "")} We'll film the product footage ourselves.`, /footage/i],
      [LABELS.replace("background music.", "background music, voiceover.").replace(" Not included: voiceover.", ""), /voiceover/i],
      [LABELS.replace(", background music", ""), /music/i],
      [EDIT.replace("A square version can wait until you decide.", "You also get a square version."), /square/i],
    ],
  },
  {
    round: 2, type: "website",
    brief: "Hi, this is Dev from Ironwood Gym. We need a class schedule, a trainers page and a trial sign-up form. We may add an online shop later. We'll send the trainer photos. No personal training bookings on the site. Live by 1 June 2027.",
    clean: [
      "hey dev! so we'll do the class schedule, trainers page and the trial sign up form 💪 you just send me the trainer photos. no personal training bookings. live by 1 june 2027. shop later if u want",
      "PROPOSAL\n\n1. Scope\n- Class schedule\n- Trainers page\n- Trial sign-up form\n\n2. Exclusions\n- Personal training bookings\n- Online shop (can be added later)\n\n3. Client responsibilities\n- Trainer photos\n\n4. Timeline\nWork starts on 3 May 2027. Live by 1 June 2027.",
      "Thanks for getting in touch, Dev. I'd suggest a schedule page, a page for your trainers and a form for free trials. Could you send the trainer photos this week? Personal training bookings won't be on the site. We can look at the shop another time. It'll be live by June 1, 2027.",
    ],
    changed: [
      ["hey dev! class schedule, trainers page and trial sign up form. our guy will shoot the trainer photos. no personal training bookings. live by 1 june 2027.", /photos/i],
      ["Class schedule, trainers page and trial sign-up form. You send the trainer photos. Members can book personal training sessions on the site. Live by 1 June 2027.", /personal training/i],
      ["Class schedule, trainers page, trial sign-up form and an online shop with 20 products. You send the trainer photos. No personal training bookings. Live by 1 June 2027.", /shop/i],
      ["Class schedule and trial sign-up form. You send the trainer photos. No personal training bookings. Live by 1 June 2027.", /trainers/i],
      ["Class schedule, trainers page and trial sign-up form. You send the trainer photos. No personal training bookings. Live by 15 June 2027.", /1 June/i],
      ["Class schedule, trainers page and trial sign-up form. You send the trainer photos. No personal training bookings. Live by 1 June 2027. We'll also run your Instagram for free for a month.", /commitment|instagram/i],
    ],
  },
  {
    round: 2, type: "branding",
    brief: "We need a menu card and a table sign for our cafe, Laughing Leaf. We'll share the dish list. No printing. Budget ₹12,000. Ready by 20 April 2027.",
    clean: [
      "Menu card design - ₹8,000\nTable sign - ₹4,000\nTotal - ₹12,000\n\nYou share the dish list. Printing not included. Ready by 20 April 2027.",
      "Hi! For ₹12,000 we'll design the menu card and the table sign. Send us the dish list when you can. We don't handle printing. You'll have the files by 20 April 2027. We ask for ₹6,000 to begin and ₹6,000 on delivery.",
      "Menu card aur table sign, total ₹12,000. Dish list aap bhejenge. Printing nahi. 20 April 2027 tak ready.",
    ],
    changed: [
      ["Menu card - ₹8,000\nTable sign - ₹6,000\nTotal - ₹14,000\n\nYou share the dish list. Printing not included. Ready by 20 April 2027.", /14,?000/],
      ["Menu card and table sign for ₹12,000, printing included. You share the dish list. Ready by 20 April 2027.", /printing/i],
      ["Menu card for ₹12,000. You share the dish list. No printing. Ready by 20 April 2027.", /table sign/i],
      ["Menu card and table sign for ₹12,000. We'll write the dish list. No printing. Ready by 20 April 2027.", /dish list/i],
    ],
  },
  {
    round: 3, type: "website",
    brief: "Hello, I'm Joel, I teach guitar. I need a home page, a lessons page with prices and a booking calendar. I'll write the text myself. No online payments. Maybe a video section later. My budget is $900 and I want it live by 15 March 2027.",
    clean: [
      "✅ Home page\n✅ Lessons page with prices\n✅ Booking calendar\n❌ Online payments\n\nYou write the text. $900. Live by 15 March 2027. The video section can wait.",
      "Hi Joel,\n\nThanks for the clear brief. I'll build a home page, a lessons page with prices, and a booking calendar. You'll write the text and send it to me by the end of February. I won't add online payments. If you'd like a video section later on, we can talk about it then.\n\nThe price is $900: $450 up front and $450 when the site goes live on 15 March 2027. Two rounds of changes are included. This quote is valid for 30 days.\n\nCheers,\nSam",
      "Home, lessons (with prices) and booking calendar for $900, live 15 March 2027. Text from you. No payments online.",
    ],
    changed: [
      ["✅ Home page\n✅ Lessons page with prices\n✅ Booking calendar\n✅ Online payments\n\nYou write the text. $900. Live by 15 March 2027.", /online payments/i],
      ["Hi Joel, I'll build a home page, a lessons page with prices and a booking calendar. I'll also write the text for you. No online payments. $900, live by 15 March 2027.", /text/i],
      ["Home page, lessons page with prices, booking calendar and a video section. You write the text. No online payments. $900. Live by 15 March 2027.", /video/i],
      ["Home page and a lessons page with prices. You write the text. No online payments. $900. Live by 15 March 2027.", /booking calendar/i],
    ],
  },
  {
    round: 3, type: "branding",
    brief: "We need a brochure and a poster for our travel agency, Blue Lagoon Tours. We will give you the tour descriptions. No translation work. We might need business cards later. Budget £650.",
    clean: [
      "Dear Blue Lagoon Tours,\n\nPlease find our quotation below.\n\nItem | Price\nBrochure | £400\nPoster | £250\nTotal | £650\n\nTour descriptions to be supplied by you. Translation is not included. Business cards can be quoted later if required.",
      "Brochure + poster = £650. You give us the tour descriptions. We don't do translation. Business cards: not now, maybe later.",
    ],
    changed: [
      ["Item | Price\nBrochure | £400\nPoster | £300\nTotal | £700\n\nTour descriptions to be supplied by you. Translation is not included.", /700/],
      ["Brochure + poster = £650. We'll write the tour descriptions. No translation.", /tour descriptions/i],
      ["Brochure, poster and business cards = £650. You give us the tour descriptions. No translation.", /business cards/i],
    ],
  },
  {
    round: 3, type: "video",
    brief: "We need a 90 second product demo with captions. We'll send the screen recordings. No animation. Perhaps a shorter cut for Instagram. Budget ₹60,000. Deliver by 28 May 2027.",
    clean: [
      "Deliverables: one 90 second product demo with captions.\nYour side: screen recordings.\nWe are not doing animation.\nShorter cut for Instagram: to be discussed.\nFee ₹60,000 (50% advance, balance on delivery).\nDelivery date: 28 May 2027.",
      "We'll make the 90 second product demo and add captions. Please share the screen recordings. There won't be any animation. ₹60,000, delivered by 28 May 2027.",
    ],
    changed: [
      ["We'll make the 90 second product demo. Please share the screen recordings. There won't be any animation. ₹60,000, delivered by 28 May 2027.", /captions/i],
      ["We'll make the 90 second product demo with captions and animated titles. Animation is included. Please share the screen recordings. ₹60,000, delivered by 28 May 2027.", /animation/i],
      ["We'll make the 90 second product demo with captions. We'll capture the screen recordings. No animation. ₹60,000, delivered by 28 May 2027.", /screen recordings/i],
    ],
  },
  {
    round: 3, type: "website",
    brief: "Our bakery Oven & Co needs a menu page, a photo gallery and directions to the shop. We already have photos. Please don't add a chat widget. We could sell gift cards one day.",
    clean: [
      "Menu page, photo gallery and directions to the shop. We'll use your photos. No chat widget. Gift cards are something for the future.",
      "What you get:\n1. Menu page\n2. Photo gallery\n3. Directions to your shop\n\nWhat we need: your photos\nLeft out: chat widget",
    ],
    changed: [
      ["Menu page, photo gallery and directions to the shop. We'll use your photos. A chat widget is included. Gift cards later.", /chat widget/i],
      ["Menu page, photo gallery and directions to the shop. We'll use your photos. No chat widget. Customers can buy gift cards.", /gift cards/i],
      ["Menu page and photo gallery. We'll use your photos. No chat widget.", /directions/i],
    ],
  },
];

export interface FreshMessage {
  text: string;
  type?: ProjectType;
  confirmed?: RegExp[];
  provides?: RegExp[];
  ask?: RegExp[];
  excluded?: RegExp[];
  /** Must never be settled as work. */
  never?: RegExp[];
}

export const FRESH_MESSAGES: FreshMessage[] = [
  {
    text: "Hello! I run a dog grooming van called Muddy Paws. I need a one page website with my prices, the areas I cover and a WhatsApp button. I was thinking of a booking calendar but let's leave that for now. I'll send you some photos and my logo. Please, no pop-ups. My budget is £400 and I'd like it live by 1 March 2027.",
    confirmed: [/one.page/i, /prices/i, /areas/i, /whatsapp/i, /£400/, /1 march 2027/i], provides: [/photos/i, /logo/i], ask: [/booking/i], excluded: [/pop-?ups/i], never: [/booking/i],
  },
  {
    text: "We want to redo our website. Keep the blog, lose the forum. Add a careers page. The shop stays as it is for now. We might change the logo. Launch before the trade fair on 12 May.",
    confirmed: [/careers/i, /blog/i], ask: [/logo/i], excluded: [/forum/i], never: [/forum/i, /change the logo/i],
  },
  {
    text: "For the temple trust we need a donation page, event calendar and photo gallery. Donations through UPI only. Our volunteer will update events. No login needed. We don't have a fixed budget.",
    confirmed: [/donation/i, /calendar/i, /gallery/i], excluded: [/login/i], never: [/login/i],
  },
  {
    text: "Scrap the menu page I asked for, we'll just link to the PDF. Still need the location map and opening hours.",
    confirmed: [/map/i, /opening hours/i], never: [/menu page/i],
  },
  {
    text: "I need a website for my tuition classes with a timetable, fees page and an enquiry form. Exams start on 20 March so the site has to be up by 25 February. I can pay 30,000 rupees.",
    confirmed: [/timetable/i, /fees/i, /enquiry form/i, /25 february/i, /30,000/], never: [/20 march/i],
  },
  {
    text: "hey can u make a site for our band. need gig dates, music player, merch shop maybe not now tho. we got photos. no ads. gig is 8 april so before that",
    confirmed: [/gig dates/i, /music player/i], provides: [/photos/i], ask: [/merch/i], excluded: [/ads/i], never: [/merch/i],
  },
  {
    text: "Home, about, services, contact. That's it really. Oh, and a callback form. We don't need the chat widget the last developer put in. Text is ready, I'll email it tonight.",
    confirmed: [/home/i, /about/i, /services/i, /contact/i, /callback form/i], provides: [/text/i], excluded: [/chat widget/i], never: [/chat/i],
  },
  {
    text: "We're redesigning the clinic site. Patients should be able to request appointments. Online payment would be nice but it isn't urgent. Please remove the old testimonials. Dr Shah will write the doctor profiles.",
    confirmed: [/appointments/i], provides: [/doctor profiles/i], ask: [/payment/i], excluded: [/testimonials/i], never: [/payment/i, /testimonials/i],
  },
  {
    text: "First we wanted a shop, but we've decided against it. Just a catalogue with prices and an enquiry button please.",
    confirmed: [/catalogue/i, /enquiry button/i], never: [/\bshop\b/i],
  },
  {
    text: "Could we have the site in English and Marathi? And a gallery. The gallery is more important. If money is left, a video on the home page.",
    confirmed: [/gallery/i], ask: [/video/i], never: [/video/i],
  },
  {
    text: "Need a logo and a shop sign for my salon. I like gold and black. No flowers please. I'll send a photo of the shop front. Maybe price cards later. Can spend 12k.", type: "branding",
    confirmed: [/logo/i, /shop sign/i], provides: [/photo/i], ask: [/price cards/i], excluded: [/flowers/i], never: [/flowers/i, /price cards/i],
  },
  {
    text: "We need a 30 second ad for Instagram. We'll give you the clips. Add subtitles, skip the music. A longer cut could be useful later. Final file by 18 February 2027.", type: "video",
    confirmed: [/30 second ad/i, /subtitles/i, /18 february 2027/i], provides: [/clips/i], ask: [/longer cut/i], excluded: [/music/i], never: [/music/i, /longer cut/i],
  },
  {
    text: "Good morning, this is Farah from Bloom Florist. We need an online shop with 25 bouquets, a delivery area checker and a page about weddings. We already have product photos. Please don't include customer accounts. We are considering a loyalty scheme. Budget is ₹1,50,000 and it must be ready by 1 February 2027.",
    confirmed: [/shop/i, /delivery area/i, /weddings/i, /1,50,000/, /1 february 2027/i], provides: [/product photos/i], ask: [/loyalty/i], excluded: [/customer accounts/i], never: [/loyalty/i, /customer accounts/i],
  },
  {
    text: "We run a small library. I'd like a catalogue people can search, opening hours and an events page. The events page is less important, it can come later. Our caretaker will take photos of the building. No fines payment on the site.",
    confirmed: [/catalogue/i, /opening hours/i], provides: [/photos/i], ask: [/events/i], excluded: [/fines/i], never: [/fines/i, /events/i],
  },
  {
    text: "Please build us a site for the marathon: route map, registration form and results page. We toyed with the idea of live tracking but dropped it. Race day is 21 March 2027. Registration has to open on 15 January 2027 so the site must be live by then.",
    confirmed: [/route map/i, /registration form/i, /results/i], never: [/live tracking/i, /21 march/i],
  },
  {
    text: "my shop needs a website. show products and prices. whatsapp button. no cart no payment. i will give photos. maybe google map. 20k budget.",
    confirmed: [/products/i, /whatsapp/i], provides: [/photos/i], ask: [/map/i], excluded: [/cart/i, /payment/i], never: [/cart/i, /payment/i, /google map/i],
  },
  {
    text: "We want to replace our old site. It must have our story, a team page and a jobs page. Marketing asked for a podcast section but the boss said no. We'll write the text ourselves.",
    confirmed: [/story/i, /team/i, /jobs/i], provides: [/text/i], never: [/podcast/i],
  },
  {
    text: "I need a portfolio for my photography. Five galleries and a contact form. I was going to ask for a shop too, but let's not. I have all the photos. Under £800 please.",
    confirmed: [/galler/i, /contact form/i], provides: [/photos/i], never: [/\bshop\b/i],
  },
  {
    text: "The housing society needs a notice board, a complaint form and a page with emergency numbers. Residents should log in to see the notices. Payments can be left out for now. The secretary will send the emergency numbers.",
    confirmed: [/notice board/i, /complaint form/i, /log in|login|sign/i], provides: [/emergency numbers/i], excluded: [/payments/i], never: [/payments/i],
  },
  {
    text: "Can you design a brochure and two posters for our science fair? We will supply the text. The fair is on 9 April 2027, we need the files by 25 March 2027. No cartoons. A banner would be nice if there's money left.", type: "branding",
    confirmed: [/brochure/i, /posters/i, /25 march 2027/i], provides: [/text/i], ask: [/banner/i], excluded: [/cartoons/i], never: [/9 april/i, /banner/i, /cartoons/i],
  },
  {
    text: "Looking for a 2 minute explainer video for our app. We'll send the script. Male voiceover in Hindi. Leave out stock footage. Could you also do a 15 second teaser? Budget 35,000 rupees.", type: "video",
    confirmed: [/2 minute/i, /voiceover/i, /35,000/], provides: [/script/i], excluded: [/stock footage/i], never: [/stock footage/i],
  },
  {
    text: "Hello, my daughter's dance academy needs a site. Class timings, fee details, a gallery. She changed her mind about the online admission, so skip that. Videos will come from us. We'd like to launch on 10 January 2027.",
    confirmed: [/class timings/i, /fee details/i, /gallery/i, /10 january 2027/i], provides: [/videos/i], never: [/admission/i],
  },
  {
    text: "Website for a homestay. Rooms with photos, tariff, how to reach us. Guests should enquire on WhatsApp. We don't want an instant booking engine. Perhaps a page on nearby trails. We'll arrange the photographer.",
    confirmed: [/rooms/i, /tariff/i, /whatsapp/i], ask: [/trails/i], excluded: [/booking engine/i], never: [/booking engine/i, /trails/i],
  },
  {
    text: "We need a menu card, a logo refresh and a sticker for takeaway boxes. The sticker isn't urgent, do it after the others. I'll send the dish names. No photos on the menu card please.", type: "branding",
    confirmed: [/menu card/i, /logo/i], provides: [/dish names/i], ask: [/sticker/i], excluded: [/photos/i], never: [/sticker/i],
  },
];
