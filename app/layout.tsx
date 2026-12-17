import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { APP_NAME } from "@coach/shared";
import "./globals.css";

export const runtime = "nodejs";

const display = Fraunces({ subsets: ["latin"], variable: "--font-display" });
const sans = Outfit({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Coach desk for weekly check-ins, nutrition, training and messages.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body className={`${display.variable} ${sans.variable}`}>{children}</body>
    </html>
  );
}
