import { PageHero } from "./page-hero";
import { Container } from "@/components/ui/container";

export function LegalPage({ title, crumb, sections }: { title: string; crumb: string; sections: { heading: string; body: string[] }[] }) {
  return (
    <>
      <PageHero title={title} crumb={crumb} />
      <Container className="py-12">
        <p className="mb-8 max-w-3xl rounded-xl bg-demo-bg px-4 py-3 text-demo-fg">
          <strong>Draft for legal review.</strong> This text is a starting template. Have it reviewed by a qualified lawyer in Pakistan before launch, especially because it covers ID documents and children’s tuition details.
        </p>
        <div className="max-w-3xl space-y-8">
          {sections.map((s) => (
            <section key={s.heading}>
              <h2 className="text-2xl">{s.heading}</h2>
              {s.body.map((p, i) => <p key={i} className="mt-3 text-muted">{p}</p>)}
            </section>
          ))}
        </div>
      </Container>
    </>
  );
}
