import type { MetadataRoute } from "next";
import { categories } from "@/lib/categories";
import { site } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["", "/find-a-tutor", "/subjects", "/become-a-tutor", "/how-it-works", "/about", "/contact", "/faq", "/privacy", "/terms", ...categories.map((c) => c.path)];
  return paths.map((p) => ({ url: `${site.url}${p}` }));
}
