import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <Container className="py-24 text-center">
      <h1 className="text-4xl">Page not found</h1>
      <p className="mx-auto mt-3 max-w-md text-muted">The page you opened doesn’t exist or has moved.</p>
      <div className="mt-6 flex justify-center gap-3">
        <ButtonLink href="/">Go to home</ButtonLink>
        <ButtonLink href="/find-a-tutor" variant="outline">Find a tutor</ButtonLink>
      </div>
    </Container>
  );
}
