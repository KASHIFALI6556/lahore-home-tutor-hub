const clean = (v: string | undefined) => (v && v.trim() ? v.trim() : "");

/**
 * The public address used in emails (verify / reset links), the sitemap and metadata.
 * Set NEXT_PUBLIC_SITE_URL. If it is missing on Vercel, fall back to the project's
 * production domain (server only) instead of localhost, so email links never point
 * at localhost on the live site.
 */
export function resolveSiteUrl(siteUrlEnv: string | undefined, vercelProductionHost: string | undefined): string {
  const vercelHost = clean(vercelProductionHost);
  return (clean(siteUrlEnv) || (vercelHost ? `https://${vercelHost}` : "") || "http://localhost:3000").replace(/\/+$/, "");
}

const siteUrl = resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL);

export const site = {
  name: "Lahore Home Tutor Hub",
  url: siteUrl,
  email: clean(process.env.NEXT_PUBLIC_CONTACT_EMAIL),
  phone: clean(process.env.NEXT_PUBLIC_CONTACT_PHONE),
  whatsapp: clean(process.env.NEXT_PUBLIC_CONTACT_WHATSAPP).replace(/\D/g, ""),
  facebook: clean(process.env.NEXT_PUBLIC_FACEBOOK_URL),
  instagram: clean(process.env.NEXT_PUBLIC_INSTAGRAM_URL),
  previewMode: process.env.NEXT_PUBLIC_PREVIEW_MODE !== "false",
  /**
   * Default placement policy, shown on public pages for transparency.
   * In Phase 7/8 the live value will come from the admin-configured policy table.
   */
  firstMonthFeePercent: 50,
} as const;
