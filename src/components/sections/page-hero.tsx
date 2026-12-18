import type { ReactNode } from "react";
import Link from "next/link";
import { Container } from "@/components/ui/container";

export function PageHero({ title, intro, crumb, children }: { title: string; intro?: string; crumb?: string; children?: ReactNode }) {
  return (
    <div className="border-b border-line bg-tint">
      <Container className="py-12 sm:py-16">
        {crumb && (
          <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
            <Link href="/" className="hover:underline">Home</Link> <span aria-hidden="true">/</span> <span aria-current="page">{crumb}</span>
          </nav>
        )}
        <h1 className="max-w-3xl text-4xl sm:text-5xl">{title}</h1>
        {intro && <p className="mt-4 max-w-2xl text-lg text-muted">{intro}</p>}
        {children && <div className="mt-6">{children}</div>}
      </Container>
    </div>
  );
}
