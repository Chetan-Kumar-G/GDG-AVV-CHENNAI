import type { Metadata } from "next";
import { Google_Sans, Google_Sans_Code } from "next/font/google";
import "./globals.css";

const sans = Google_Sans({ subsets: ["latin"], variable: "--font-gsans" });
const mono = Google_Sans_Code({ subsets: ["latin"], variable: "--font-gmono" });

export const metadata: Metadata = {
  title: "GDG on Campus",
  description: "The student developer community on campus. Workshops, hackathons, talks and more.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
