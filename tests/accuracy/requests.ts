// 30 fictional client requests with the expected reading of each one.
//
// Each expectation is "Area:Status" for one point that the request makes.
// Areas that the request never mentions should be reported as Missing, and
// they are worked out from the list. "holdout" requests were written at the
// same time and scored once before anyone looked at them. ACCURACY.md has that
// first score. We then fixed the general causes of its misses, so the current
// score on them is no longer an independent measure.
//
// Prepared with Claude for Round 2. They are NOT the independently labelled
// set from our Round 1 plan. A person still has to label that one.
export type Labelled = { text: string; expect: string[]; holdout?: boolean };
export const requests: Labelled[] = [
  {
    text: "We need five pages: Home, About, Services, Gallery and Contact. Budget is INR 45000. Launch by 10 March 2027.",
    expect: ["Pages:Confirmed", "Budget:Confirmed", "Deadline:Confirmed"],
  },
  {
    text: "Can you build a modern website for my salon quickly?",
    expect: ["Style:Unclear", "Deadline:Unclear"],
  },
  {
    text: "I want a landing page for my tuition classes. Parents should fill a form to enquire. Budget is around 15k.",
    expect: ["Pages:Confirmed", "Features:Confirmed", "Budget:Unclear"],
  },
  {
    text: "No online payments. Customers will order on WhatsApp. I will send the photos and prices.",
    expect: ["Features:Confirmed", "Features:Confirmed", "Content:Confirmed"],
  },
  {
    text: "We might add a blog later. For now we need 4 pages. You will write the content.",
    expect: ["Features:Unclear", "Pages:Confirmed", "Content:Confirmed"],
  },
  {
    text: "Hi, I'm Meera. I own a small boutique. I need a website where customers can see my collection. Please launch before Diwali.",
    expect: ["Features:Confirmed", "Deadline:Unclear"],
  },
  {
    text: "Our budget is $800 maximum. The site must be live by Friday. We already have a logo.",
    expect: ["Budget:Confirmed", "Deadline:Confirmed", "Content:Confirmed"],
  },
  {
    text: "Maybe 6 or 7 pages. Not sure about hosting. Budget is Rs. 30000.",
    expect: ["Pages:Unclear", "Hosting:Unclear", "Budget:Confirmed"],
  },
  {
    text: "We need table bookings. No login. The site is done when bookings reach our email.",
    expect: ["Features:Confirmed", "Features:Confirmed", "Handover:Confirmed"],
  },
  {
    text: "Need it ASAP. Something simple and clean. Mail me at asha@example.com",
    expect: ["Deadline:Unclear", "Style:Unclear"],
  },
  {
    text: "Add a photo gallery and a contact form. I will buy the domain and hosting.",
    expect: ["Features:Confirmed", "Features:Confirmed", "Hosting:Confirmed"],
  },
  {
    text: "We want an online store with cart and checkout for 40 products. Budget is INR 120000, fixed.",
    expect: ["Features:Confirmed", "Budget:Confirmed"],
  },
  {
    text: "Could you also host it? We need three pages (Home, Menu and Contact). The deadline is flexible.",
    expect: ["Hosting:Unclear", "Pages:Confirmed", "Deadline:Unclear"],
  },
  {
    text: "Please use green and white colours. The text will be sent by my partner. We need the site in two weeks.",
    expect: ["Style:Confirmed", "Content:Confirmed", "Deadline:Confirmed"],
  },
  {
    text: "I'd like online appointment bookings and payments, but we haven't decided yet.",
    expect: ["Features:Unclear", "Features:Unclear"],
  },
  {
    text: "How much would a 5 page website cost? We need it by 1 May 2027.",
    expect: ["Budget:Unclear", "Pages:Unclear", "Deadline:Confirmed"],
  },
  {
    text: "The website should be in two languages. No blog, no chat. We run a clinic in Mysuru.",
    // Our first label missed one of these three. The labels were wrong here.
    expect: ["Features:Confirmed", "Features:Confirmed", "Features:Confirmed"],
  },
  {
    text: "I want to update the class timings myself. Students must be able to view the timetable.",
    expect: ["Features:Confirmed", "Features:Confirmed"],
  },
  {
    text: "Budget between 20k and 30k. If possible, add reviews.",
    expect: ["Budget:Unclear", "Features:Unclear"],
  },
  {
    text: "We host it ourselves. You supply the photos. It is finished when all pages work on mobile.",
    expect: ["Hosting:Confirmed", "Content:Confirmed", "Handover:Confirmed"],
  },
  // Held back until the rules were finished.
  {
    holdout: true,
    text: "We are opening a cafe in Indiranagar. We need a one page website with our menu and location map. Launch by 5 January 2027.",
    expect: ["Pages:Confirmed", "Features:Confirmed", "Deadline:Confirmed"],
  },
  {
    holdout: true,
    text: "Looking for a professional portfolio site. I have around 25 photographs. Budget is €600.",
    expect: ["Style:Unclear", "Content:Unclear", "Budget:Confirmed"],
  },
  {
    holdout: true,
    text: "We need a donation page for our NGO. Payments through UPI only. We don't need user accounts.",
    expect: ["Pages:Confirmed", "Features:Confirmed", "Features:Confirmed"],
  },
  {
    holdout: true,
    text: "Can we get the site before the exams? The college will host it. We want a notice board and search.",
    expect: ["Deadline:Unclear", "Hosting:Confirmed", "Features:Confirmed"],
  },
  {
    holdout: true,
    text: "Our old website is slow. We want 8 pages and a newsletter. My team will write all the copy.",
    expect: ["Pages:Confirmed", "Features:Confirmed", "Content:Confirmed"],
  },
  {
    holdout: true,
    text: "Perhaps a chat widget. The price should not cross INR 25000. Launch sometime next month.",
    expect: ["Features:Unclear", "Budget:Confirmed", "Deadline:Unclear"],
  },
  {
    holdout: true,
    text: "Customers should pay a deposit when they book. We accept the site once ten test bookings pass.",
    expect: ["Features:Confirmed", "Handover:Confirmed"],
  },
  {
    holdout: true,
    text: "Make it look like Apple's website. No animations. I don't know who will arrange the domain.",
    expect: ["Style:Confirmed", "Hosting:Unclear"],
  },
  {
    holdout: true,
    text: "Thanks for the call! As discussed, 3 pages, INR 18000, live by 20 February 2027.",
    expect: ["Pages:Confirmed", "Budget:Confirmed", "Deadline:Confirmed"],
  },
  {
    holdout: true,
    text: "We sell pickles from home. People order by phone now. We would like an order form, but delivery is undecided.",
    expect: ["Features:Unclear", "Features:Unclear"],
  },
];
