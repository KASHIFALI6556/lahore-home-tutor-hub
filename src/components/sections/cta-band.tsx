import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

export function CtaBand({ title, text, primary, secondary }: { title: string; text: string; primary: { href: string; label: string }; secondary?: { href: string; label: string } }) {
  return (
    <section className="bg-ink py-14 text-white">
      <Container className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
        <div className="max-w-xl">
          <h2 className="text-3xl !text-white">{title}</h2>
          <p className="mt-2 text-blue-100">{text}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={primary.href} variant="light">{primary.label}</ButtonLink>
          {secondary && <ButtonLink href={secondary.href} variant="primary">{secondary.label}</ButtonLink>}
        </div>
      </Container>
    </section>
  );
}
