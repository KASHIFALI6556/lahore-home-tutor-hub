import type { Metadata } from "next";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { ContactForm } from "@/components/forms/contact-form";
import { FounderProfile } from "@/components/sections/founder-profile";
import { PageHero } from "@/components/sections/page-hero";
import { Container } from "@/components/ui/container";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Contact Us", description: "Contact Lahore Home Tutor Hub." };

export default function ContactPage() {
  const any = site.email || site.phone || site.whatsapp;
  return (
    <>
      <PageHero title="Contact us" intro="Questions about finding a tutor or becoming one? Meet the founder and send us a message." crumb="Contact us" />
      <FounderProfile />
      <Container className="grid gap-10 py-12 lg:grid-cols-[1.3fr_1fr]">
        <ContactForm />
        <div>
          <h2 className="text-2xl">Other ways to reach us</h2>
          {any ? (
            <ul className="mt-4 space-y-3">
              {site.email && <li><a className="flex items-center gap-2 font-medium hover:underline" href={`mailto:${site.email}`}><Mail size={18} aria-hidden="true" /> {site.email}</a></li>}
              {site.phone && <li><a className="flex items-center gap-2 font-medium hover:underline" href={`tel:${site.phone.replace(/\s/g, "")}`}><Phone size={18} aria-hidden="true" /> {site.phone}</a></li>}
              {site.whatsapp && <li><a className="flex items-center gap-2 font-medium hover:underline" href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden="true" /> WhatsApp</a></li>}
            </ul>
          ) : <p className="mt-3 text-muted">Public contact details will be added before launch.</p>}
          <p className="mt-6 text-sm text-muted">Please don’t send CNIC numbers, documents or home addresses by email or WhatsApp.</p>
        </div>
      </Container>
    </>
  );
}
