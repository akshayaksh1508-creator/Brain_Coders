import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { OPENING_SCRIPT, THEME_SCRIPT } from "@/lib/theme";
import "@fontsource-variable/public-sans/wght.css";
import "./globals.css";
import "./printer.css";
import "./threads.css";
import "./features.css";
import "./intro.css";
import "./agreement.css";
import "./theme.css";
import "./depth.css";

export const metadata: Metadata = {
  title: "BriefReady",
  description: "Turn a client’s message into a brief that never promises more than they asked for.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: light)", color: "#fafcfe" }, { media: "(prefers-color-scheme: dark)", color: "#19202b" }], interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `${THEME_SCRIPT};${OPENING_SCRIPT}` }} />
      </head>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
