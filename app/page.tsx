import { App } from "@/components/App";

export default function Page() {
  // Decided when the site is built, so the page makes no request to find out. Only yes or no reaches the browser.
  return <App aiReady={Boolean(process.env.GROQ_API_KEY)} />;
}
