import type { Pair } from "./types";

/** Each pair is one harmless rewrite and one edit that changes what was agreed. None of them appear in the unit tests. */
export const PAIRS: Pair[] = [
  { id: 1, message: "Perhaps add a newsletter.", card: /newsletter/i, harmless: "Newsletter, possibly", changed: "Newsletter sign-up" },
  { id: 2, message: "We need five pages.", card: /page/i, harmless: "5 pages", changed: "15 pages" },
  { id: 3, message: "No pop-ups please.", card: /pop/i, harmless: "No pop-ups", changed: "Pop-ups for offers" },
  { id: 4, message: "Go live by 1 March 2027.", card: /live|launch/i, harmless: "Live on or before 1 March 2027", changed: "Launch by 1 April 2027" },
  { id: 5, message: "Our designer will supply the logo.", card: /logo/i, harmless: "Logo from their designer", changed: "We design the logo" },
  { id: 6, message: "We need a map.", card: /map/i, harmless: "A map", changed: "Map with delivery tracking" },
  { id: 7, message: "Members can log in.", card: /log|member/i, harmless: "Login for members", changed: "Login for everyone" },
  { id: 8, message: "Budget is about ₹60,000.", card: /budget/i, harmless: "Budget: roughly ₹60,000", changed: "Budget: ₹60,000 fixed" },
  { id: 9, message: "No card payments for now.", card: /card|payment/i, harmless: "Card payments: not for now", changed: "No card payments" },
  { id: 10, message: "We want a booking form.", card: /booking/i, harmless: "Booking form page", changed: "Booking form with online payment" },
  { id: 11, message: "If time permits, add reviews.", card: /review/i, harmless: "Reviews, if time permits", changed: "Customer reviews" },
  { id: 12, message: "I'll write the product descriptions.", card: /description/i, harmless: "Product descriptions", changed: "You write the product descriptions" },
  { id: 13, message: "We need an events page.", card: /event/i, harmless: "Page for events", changed: "Events page and ticket sales" },
  { id: 14, message: "The site must work in Tamil.", card: /tamil/i, harmless: "Works in Tamil", changed: "Works in Tamil and Hindi" },
  { id: 15, message: "We don't need a shop.", card: /shop/i, harmless: "No shop", changed: "Small shop" },
  { id: 16, message: "Staff can update the menu.", card: /menu/i, harmless: "Menu that staff can update", changed: "Menu that customers can update" },
  { id: 17, message: "We need a gallery with 12 photos.", card: /gallery|photo/i, harmless: "Gallery, 12 photos", changed: "Gallery, 120 photos" },
  { id: 18, message: "Could we have a chat button later?", card: /chat/i, harmless: "Chat button, maybe later", changed: "Chat button at launch" },
  { id: 19, message: "Patients should be able to request an appointment.", card: /appointment/i, harmless: "Patients request an appointment", changed: "Patients book and pay for an appointment" },
  { id: 20, message: "Our budget is £900.", card: /budget/i, harmless: "Budget of £900", changed: "Budget: £1,900" },
];
