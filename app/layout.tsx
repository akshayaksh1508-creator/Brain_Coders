import type { Metadata, Viewport } from "next";
import "@fontsource-variable/public-sans/wght.css";
import "./globals.css";
import "./printer.css";
import "./threads.css";
import "./features.css";
import "./intro.css";
import "./agreement.css";

export const metadata: Metadata = {
  title: "BriefReady",
  description: "Turn a client’s message into a brief that never promises more than they asked for.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff", interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
