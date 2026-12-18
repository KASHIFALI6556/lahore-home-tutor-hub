import type { Metadata } from "next";
import "@fontsource-variable/figtree";
import "@fontsource-variable/source-serif-4";
import "./globals.css";
import { PreviewBanner } from "@/components/layout/preview-banner";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} | Home and online tutors in Lahore`, template: `%s | ${site.name}` },
  description: "Find reviewed home and online tutors in Lahore for Classes 1 to 12, O Level, A Level, IGCSE, Matric and Intermediate.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-semibold">Skip to main content</a>
        <PreviewBanner />
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
