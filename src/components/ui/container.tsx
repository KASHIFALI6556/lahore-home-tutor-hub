import type { ReactNode } from "react";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 ${className}`}>{children}</div>;
}

export function Section({
  children, className = "", tone = "white", id, labelledBy,
}: { children: ReactNode; className?: string; tone?: "white" | "tint" | "navy"; id?: string; labelledBy?: string }) {
  const bg = tone === "tint" ? "bg-tint" : tone === "navy" ? "bg-ink text-white" : "bg-white";
  return (
    <section id={id} aria-labelledby={labelledBy} className={`${bg} py-14 sm:py-20 ${className}`}>
      <Container>{children}</Container>
    </section>
  );
}

export function SectionHeading({
  id, title, intro, tone = "light", className = "",
}: { id?: string; title: string; intro?: string; tone?: "light" | "dark"; className?: string }) {
  return (
    <div className={`max-w-2xl ${className}`}>
      <h2 id={id} className={`text-3xl sm:text-4xl ${tone === "dark" ? "!text-white" : ""}`}>{title}</h2>
      {intro && <p className={`mt-3 text-lg ${tone === "dark" ? "text-blue-100" : "text-muted"}`}>{intro}</p>}
    </div>
  );
}
