import Link from "next/link";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { Logo } from "./logo";
import { Container } from "@/components/ui/container";
import { footerGroups } from "@/lib/nav";
import { site } from "@/lib/site";

function Social({ href, label }: { href: string; label: string }) {
  const cls = "flex items-center gap-2 text-sm";
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${cls} hover:underline`}>{label}</a>
  ) : (
    <span className={`${cls} text-blue-200`}>{label} (coming soon)</span>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-ink text-blue-100">
      <Container className="py-14">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_2fr]">
          <div>
            <Logo inverse />
            <p className="mt-4 max-w-sm text-sm">Connecting Lahore families with reviewed home and online tutors for Classes 1 to 12, O Level, A Level and IGCSE.</p>
            <ul className="mt-5 space-y-2 text-sm">
              {site.email && <li><a className="flex items-center gap-2 hover:underline" href={`mailto:${site.email}`}><Mail size={16} aria-hidden="true" /> {site.email}</a></li>}
              {site.phone && <li><a className="flex items-center gap-2 hover:underline" href={`tel:${site.phone.replace(/\s/g, "")}`}><Phone size={16} aria-hidden="true" /> {site.phone}</a></li>}
              {site.whatsapp && <li><a className="flex items-center gap-2 hover:underline" href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} aria-hidden="true" /> WhatsApp us</a></li>}
              {!site.email && !site.phone && !site.whatsapp && <li><Link href="/contact" className="hover:underline">Contact us</Link></li>}
            </ul>
            <div className="mt-5 flex flex-col gap-2">
              <Social href={site.facebook} label="Facebook" />
              <Social href={site.instagram} label="Instagram" />
            </div>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {footerGroups.map((g) => (
              <div key={g.title}>
                <p className="font-semibold text-white">{g.title}</p>
                <ul className="mt-3 space-y-2 text-sm">
                  {g.links.map((l) => <li key={l.href + l.label}><Link href={l.href} className="hover:text-white hover:underline">{l.label}</Link></li>)}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mt-12 border-t border-white/15 pt-6 text-xs leading-relaxed text-blue-200">
          <p>© {site.name}. All rights reserved.</p>
          <p className="mt-2">School and exam board names (such as LGS, Beaconhouse, Cambridge and Punjab Board) are used only to describe the students and syllabuses we support. {site.name} is not affiliated with or endorsed by them.</p>
        </div>
      </Container>
    </footer>
  );
}
