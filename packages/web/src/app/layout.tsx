import type { Metadata } from "next";
import { Inter, Sora } from "next/font/google";
import { BASE_PATH, withBase } from "@/lib/base";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const sora = Sora({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-sora", display: "swap" });

export const metadata: Metadata = {
  title: "VoidSMP Bans",
  description: "Look up punishments and appeals for VoidSMP.",
  // As part of a bigger site, its icon files, so every page on the address has the same one.
  icons: BASE_PATH
    ? {
        icon: [
          { url: "/favicon.ico", sizes: "48x48" },
          { url: "/assets/img/favicon-32.png", type: "image/png", sizes: "32x32" },
        ],
        apple: "/assets/img/apple-touch-icon.png",
      }
    : { icon: withBase("/site-icon") },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${sora.variable}`}>
      <body>{children}</body>
    </html>
  );
}
