import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import couple from "@/content/couple.json";
import "./globals.css";

// SIL Open Font License fonts, bundled locally
const serif = localFont({ src: "../fonts/CormorantGaramond-VF.ttf", variable: "--font-serif", weight: "300 700" });
const caps = localFont({ src: "../fonts/Cinzel-VF.ttf", variable: "--font-caps", weight: "400 900" });

const title = `${couple.groom.name} & ${couple.bride.name} · Haba`;
const description = `${couple.groom.full} and ${couple.bride.full} invite you to their wedding, ${couple.dateLabel}, ${couple.place}.`;

// The picture shown with a shared link is opengraph-image.jpg beside this file (made by design/link_image.py).
// It needs the site's full address: Vercel gives it by itself, any other host needs SITE_URL.
export const metadata: Metadata = {
  metadataBase: process.env.SITE_URL ? new URL(process.env.SITE_URL) : undefined,
  title,
  description,
  openGraph: { type: "website", title, description, siteName: title },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#D08D10",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        {/* before anything is drawn: never put the page back where it was scrolled to on a refresh */}
        <script dangerouslySetInnerHTML={{ __html: `if("scrollRestoration"in history)history.scrollRestoration="manual";scrollTo(0,0)` }} />
      </head>
      {/* the page arrives locked to one screen (the cover), so a refresh can't land mid-page;
          the opening unlocks it once it has played */}
      <body className={`${serif.variable} ${caps.variable} is-locked`}>{children}</body>
    </html>
  );
}
