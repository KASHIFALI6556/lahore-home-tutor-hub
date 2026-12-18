"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity, BarChart3, ClipboardList, GraduationCap, LayoutDashboard, LogOut, Mail, Menu, Settings, Users, X,
} from "lucide-react";

const ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/teachers", label: "Tutors and verification", icon: GraduationCap },
  { href: "/admin/users", label: "Parents and users", icon: Users },
  { href: "/admin/requests", label: "Tuition requests", icon: ClipboardList },
  { href: "/admin/messages", label: "Contact messages", icon: Mail },
  { href: "/admin/reports", label: "Reports", icon: BarChart3 },
  { href: "/admin/activity", label: "Activity log", icon: Activity },
  { href: "/admin/settings", label: "Account settings", icon: Settings },
] as const;

function NavList({ pathname, badges, onNavigate }: { pathname: string; badges: Record<string, number>; onNavigate?: () => void }) {
  return (
    <ul className="space-y-1">
      {ITEMS.map((item) => {
        const active = "exact" in item ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        const badge = badges[item.href] ?? 0;
        return (
          <li key={item.href}>
            <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-[15px] font-medium ${active ? "bg-ink text-white" : "text-ink hover:bg-tint-strong"}`}>
              <Icon size={18} aria-hidden="true" />
              <span className="flex-1">{item.label}</span>
              {badge > 0 && (
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${active ? "bg-white text-ink" : "bg-demo-bg text-demo-fg"}`}>
                  {badge}<span className="sr-only"> waiting</span>
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function SignOut() {
  return (
    <form action="/auth/signout" method="post">
      <button type="submit" className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-[15px] font-medium text-ink hover:bg-tint-strong">
        <LogOut size={18} aria-hidden="true" /> Log out
      </button>
    </form>
  );
}

/** Sidebar on large screens, a menu button + panel on small screens. */
export function AdminNav({ name, badges }: { name: string; badges: Record<string, number> }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const current = ITEMS.find((i) => ("exact" in i ? pathname === i.href : pathname === i.href || pathname.startsWith(`${i.href}/`)))?.label ?? "Admin";

  return (
    <>
      {/* Small screens */}
      <div className="border-b border-line bg-tint lg:hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <p className="text-sm"><span className="font-semibold">Admin</span> <span aria-hidden="true">/</span> {current}</p>
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="admin-mobile-nav"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-3 font-semibold">
            {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />} Menu
          </button>
        </div>
        {open && (
          <nav id="admin-mobile-nav" aria-label="Admin" className="border-t border-line px-4 pb-4 pt-3">
            <NavList pathname={pathname} badges={badges} onNavigate={() => setOpen(false)} />
            <div className="mt-3 border-t border-line pt-3"><SignOut /></div>
          </nav>
        )}
      </div>

      {/* Large screens */}
      <aside className="hidden w-72 shrink-0 border-r border-line bg-tint lg:block">
        <div className="sticky top-[4.5rem] flex max-h-[calc(100vh-4.5rem)] flex-col gap-6 overflow-y-auto p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Admin</p>
            <p className="mt-1 truncate font-semibold" title={name}>{name}</p>
          </div>
          <nav aria-label="Admin"><NavList pathname={pathname} badges={badges} /></nav>
          <div className="mt-auto border-t border-line pt-4"><SignOut /></div>
        </div>
      </aside>
    </>
  );
}
