import type { Metadata } from "next";
import { Google_Sans, Google_Sans_Code } from "next/font/google";
import "./globals.css";
import LampToggle from "@/components/LampToggle";
import Festive from "@/components/Festive";
import MemoryNudge from "@/components/MemoryNudge";
import { THEME_KEY } from "@/lib/theme-key";

const sans = Google_Sans({ subsets: ["latin"], variable: "--font-gsans" });
const mono = Google_Sans_Code({ subsets: ["latin"], variable: "--font-gmono" });

export const metadata: Metadata = {
  title: "GDG on Campus",
  description: "The student developer community on campus. Workshops, hackathons, talks and more.",
};

// Runs before the page paints so a dark-mode visitor never sees a white flash.
// A saved choice wins; otherwise follow the system setting. See lib/theme.ts.
const themeScript = `try{
  var saved = localStorage.getItem("${THEME_KEY}");
  var dark = saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  if (dark) document.documentElement.classList.add("dark");
}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: themeScript adds the "dark" class before React hydrates.
    <html lang="en" className={`${sans.variable} ${mono.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {children}
        <LampToggle />
        <Festive />
        <MemoryNudge />
      </body>
    </html>
  );
}
