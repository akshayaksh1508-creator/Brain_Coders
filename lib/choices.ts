import type { Card } from "./types";

export type ChoiceTopic = "ordering" | "bookings" | "signin";

export interface ChoiceOption {
  id: string;
  label: string;
  effort: "Smallest" | "Medium" | "Largest";
  summary: string;
  clientProvides: string;
  proposedTitle: string;
}

export interface ChoiceGuide {
  topic: ChoiceTopic;
  heading: string;
  intro: string;
  options: ChoiceOption[];
}

export const CHOICE_GUIDES: Record<ChoiceTopic, ChoiceGuide> = {
  ordering: {
    topic: "ordering",
    heading: "Options for ordering",
    intro: "Compare what each option actually builds. Viewing these changes nothing on your board.",
    options: [
      {
        id: "menu-only",
        label: "Menu only",
        effort: "Smallest",
        summary: "Visitors browse items and prices, then call or visit to order.",
        clientProvides: "Item list, prices and photos.",
        proposedTitle: "Static menu page (no online ordering)",
      },
      {
        id: "whatsapp-link",
        label: "WhatsApp / phone chat link",
        effort: "Medium",
        summary: "“Order now” opens a pre-filled WhatsApp or phone message. Payment happens offline or on pickup.",
        clientProvides: "WhatsApp number or phone line and pickup instructions.",
        proposedTitle: "Order via WhatsApp / phone link",
      },
      {
        id: "checkout",
        label: "Cart & online checkout",
        effort: "Largest",
        summary: "Customers add items to a cart, pay online and get order confirmations.",
        clientProvides: "Payment gateway account, stock rules, delivery zones and refund policy.",
        proposedTitle: "Online cart and secure checkout",
      },
    ],
  },
  bookings: {
    topic: "bookings",
    heading: "Options for bookings",
    intro: "Compare how customers can book. Viewing these changes nothing on your board.",
    options: [
      {
        id: "enquiry-form",
        label: "Contact form or phone call",
        effort: "Smallest",
        summary: "Visitors send a preferred date/time and you confirm manually.",
        clientProvides: "Email address or phone number for enquiries.",
        proposedTitle: "Booking enquiry form (manual confirmation)",
      },
      {
        id: "external-link",
        label: "External booking link",
        effort: "Medium",
        summary: "Buttons open a third-party calendar (e.g. Calendly or Fresha) to reserve a slot.",
        clientProvides: "Booking tool account, services list and opening hours.",
        proposedTitle: "Link to external booking calendar",
      },
      {
        id: "built-in-booking",
        label: "Built-in booking & deposits",
        effort: "Largest",
        summary: "Live slot availability, automatic reminders and optional deposit payment on the site.",
        clientProvides: "Payment gateway, staff schedules and cancellation policy.",
        proposedTitle: "Built-in online booking with deposits",
      },
    ],
  },
  signin: {
    topic: "signin",
    heading: "Options for sign-in & accounts",
    intro: "Compare who actually needs to log in. Viewing these changes nothing on your board.",
    options: [
      {
        id: "no-login",
        label: "No login (public site)",
        effort: "Smallest",
        summary: "Everyone sees the same pages with no passwords or accounts to manage.",
        clientProvides: "Final text and images.",
        proposedTitle: "Public site with no login",
      },
      {
        id: "staff-only",
        label: "Staff / admin login only",
        effort: "Medium",
        summary: "Your team signs in to edit content or upload albums; visitors stay public.",
        clientProvides: "List of staff accounts and what they should edit.",
        proposedTitle: "Staff-only admin sign-in",
      },
      {
        id: "customer-accounts",
        label: "Customer accounts & login",
        effort: "Largest",
        summary: "Visitors register, reset passwords and view private history or saved items.",
        clientProvides: "Privacy terms and rules for what logged-in users can access.",
        proposedTitle: "Customer accounts and login",
      },
    ],
  },
};

/** Detect whether a card touches ordering, bookings, or sign-in. */
export function choiceTopicFor(card: Pick<Card, "title" | "question">): ChoiceTopic | null {
  const text = `${card.title} ${card.question ?? ""}`;
  if (/\b(?:order(?:s|ing)?|cart|checkout|menu|takeaway|deposits?)\b/i.test(text)) return "ordering";
  if (/\b(?:book(?:ing|ings)?|appointments?|reservations?|slots?|timetable)\b/i.test(text)) return "bookings";
  if (/\b(?:log ?in|sign[- ]?(?:in|up)|accounts?|password|membership)\b/i.test(text)) return "signin";
  return null;
}
