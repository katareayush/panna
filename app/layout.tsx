import { DM_Sans, Newsreader, Noto_Serif_Devanagari } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const sans = DM_Sans({ subsets: ["latin"], variable: "--font-panna-sans", display: "swap" });
const serif = Newsreader({ subsets: ["latin"], variable: "--font-panna-serif", display: "swap" });
const devanagari = Noto_Serif_Devanagari({ subsets: ["devanagari"], variable: "--font-panna-deva", display: "swap" });

export const metadata = {
  title: "Panna — पढ़ा हुआ, याद रह जाए",
  description: "A reading companion for India. Read, reflect, and remember in your own language.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body className={`${sans.variable} ${serif.variable} ${devanagari.variable}`}>{children}</body></html>;
}
