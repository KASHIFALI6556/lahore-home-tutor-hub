"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";
import { Logo } from "./logo";
import { AuthMenu } from "./auth-menu";
import { curriculaNav, mainNav } from "@/lib/nav";

export function SiteHeader() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [levelsOpen, setLevelsOpen] = useState(false);
  const levelsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setLevelsOpen(false); setMobileOpen(false); }
    };
    const onClick = (e: MouseEvent) => {
      if (levelsRef.current && !levelsRef.current.contains(e.target as Node)) setLevelsOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onClick); };
  }, []);

  const close = () => { setMobileOpen(false); setLevelsOpen(false); };
  const linkCls = (href: string) =>
    `rounded-md px-3 py-2 text-[15px] font-medium hover:bg-tint ${pathname === href ? "text-brand" : "text-ink"}`;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[4.5rem] w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          <Link href="/find-a-tutor" onClick={close} aria-current={pathname === "/find-a-tutor" ? "page" : undefined} className={linkCls("/find-a-tutor")}>Find a tutor</Link>
          <div className="relative" ref={levelsRef}>
            <button type="button" aria-expanded={levelsOpen} aria-controls="levels-menu" onClick={() => setLevelsOpen((v) => !v)}
              className="flex items-center gap-1 rounded-md px-3 py-2 text-[15px] font-medium text-ink hover:bg-tint">
              Levels <ChevronDown size={16} aria-hidden="true" className={levelsOpen ? "rotate-180" : ""} />
            </button>
            {levelsOpen && (
              <ul id="levels-menu" className="absolute left-0 top-full mt-2 w-64 rounded-xl border border-line bg-white p-2 shadow-panel">
                {curriculaNav.map((l) => (
                  <li key={l.href}><Link href={l.href} onClick={close} className="block rounded-lg px-3 py-2 text-[15px] hover:bg-tint">{l.label}</Link></li>
                ))}
              </ul>
            )}
          </div>
          {mainNav.slice(1).map((l) => (
            <Link key={l.href} href={l.href} onClick={close} aria-current={pathname === l.href ? "page" : undefined} className={linkCls(l.href)}>{l.label}</Link>
          ))}
        </nav>

        <div className="hidden lg:block">
          <AuthMenu layout="desktop" onNavigate={close} />
        </div>

        <button type="button" className="flex h-11 w-11 items-center justify-center rounded-lg border border-line lg:hidden"
          aria-expanded={mobileOpen} aria-controls="mobile-menu" aria-label={mobileOpen ? "Close menu" : "Open menu"}
          onClick={() => setMobileOpen((v) => !v)}>
          {mobileOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>

      {mobileOpen && (
        <nav id="mobile-menu" aria-label="Mobile" className="max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-t border-line bg-white px-4 pb-6 pt-3 lg:hidden">
          <ul className="space-y-1">
            {mainNav.map((l) => (
              <li key={l.href}><Link href={l.href} onClick={close} className="block rounded-lg px-3 py-3 text-base font-medium hover:bg-tint">{l.label}</Link></li>
            ))}
          </ul>
          <p className="mt-4 px-3 text-sm font-semibold text-muted">Levels</p>
          <ul className="mt-1 space-y-1">
            {curriculaNav.map((l) => (
              <li key={l.href}><Link href={l.href} onClick={close} className="block rounded-lg px-3 py-3 text-base hover:bg-tint">{l.label}</Link></li>
            ))}
          </ul>
          <AuthMenu layout="mobile" onNavigate={close} />
        </nav>
      )}
    </header>
  );
}
