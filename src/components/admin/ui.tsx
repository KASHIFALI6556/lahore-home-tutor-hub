import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ACCOUNT_STATUS_LABEL, MESSAGE_STATUS_LABEL, ROLE_LABEL, barPercent, hrefWith, type AccountStatus, type AdminRole, type MessageStatus, type PageInfo } from "@/lib/admin/rules";

/** Server-rendered building blocks shared by the admin pages. */

export function AdminHeader({ title, intro, back, actions }: { title: string; intro?: string; back?: { href: string; label: string }; actions?: ReactNode }) {
  return (
    <header className="space-y-3">
      {back && <p><Link href={back.href} className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"><ChevronLeft size={16} aria-hidden="true" />{back.label}</Link></p>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-3xl sm:text-4xl">{title}</h1>
          {intro && <p className="mt-2 max-w-2xl text-muted">{intro}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function Panel({ title, id, children, className = "", actions }: { title?: string; id?: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section aria-labelledby={title ? id : undefined} className={`rounded-2xl border border-line bg-white p-5 shadow-card sm:p-6 ${className}`}>
      {title && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 id={id} className="text-xl sm:text-2xl">{title}</h2>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatCard({ label, value, hint, href }: { label: string; value: number | string; hint?: string; href?: string }) {
  const body = (
    <>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 font-serif text-3xl font-semibold tabular-nums">{value}</dd>
      {hint && <dd className="mt-1 text-sm text-muted">{hint}</dd>}
    </>
  );
  const cls = "block h-full rounded-2xl border border-line bg-white p-5 shadow-card";
  return href ? (
    <div><Link href={href} className={`${cls} hover:border-brand`}><dl>{body}</dl></Link></div>
  ) : (
    <div className={cls}><dl>{body}</dl></div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-tint px-5 py-10 text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-1 text-muted">{children}</div>}
    </div>
  );
}

export function LoadError({ what }: { what: string }) {
  return (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-800">
      Could not load {what}. If you just set up Phase 5, make sure <code>supabase/migrations/20261216000100_phase5_admin.sql</code> was run in the Supabase SQL Editor. Otherwise reload the page.
    </p>
  );
}

const pill = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold";
export function AccountPill({ status }: { status: AccountStatus }) {
  return <span className={`${pill} ${status === "suspended" ? "bg-red-50 text-red-800" : "bg-ok-bg text-ok-fg"}`}>{ACCOUNT_STATUS_LABEL[status]}</span>;
}
export function RolePill({ role }: { role: AdminRole }) {
  return <span className={`${pill} ${role === "admin" ? "bg-ink text-white" : "bg-tint-strong text-ink"}`}>{ROLE_LABEL[role]}</span>;
}
export function MessagePill({ status }: { status: MessageStatus }) {
  const tone = status === "new" ? "bg-demo-bg text-demo-fg" : status === "read" ? "bg-tint-strong text-ink" : "bg-ok-bg text-ok-fg";
  return <span className={`${pill} ${tone}`}>{MESSAGE_STATUS_LABEL[status]}</span>;
}

/** GET form: works without JavaScript, and the URL can be bookmarked or shared between admins. */
export function FilterBar({ action, search, searchLabel, placeholder, selects, hidden }: {
  action: string; search: string; searchLabel: string; placeholder?: string;
  selects: { name: string; label: string; value: string; options: { id: string; label: string }[] }[];
  hidden?: Record<string, string>;
}) {
  return (
    <form action={action} method="get" role="search" className="grid gap-3 rounded-2xl border border-line bg-white p-4 shadow-card sm:grid-cols-2 lg:grid-cols-[2fr_repeat(3,1fr)_auto] lg:items-end">
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div>
        <label htmlFor="f-q" className="block text-sm font-semibold">{searchLabel}</label>
        <input id="f-q" name="q" type="search" defaultValue={search} placeholder={placeholder} maxLength={100}
          className="mt-1.5 h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink" />
      </div>
      {selects.map((s) => (
        <div key={s.name}>
          <label htmlFor={`f-${s.name}`} className="block text-sm font-semibold">{s.label}</label>
          <select id={`f-${s.name}`} name={s.name} defaultValue={s.value} className="mt-1.5 h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink">
            {s.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>
      ))}
      <div className="flex gap-2">
        <button type="submit" className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-5 font-semibold text-white hover:bg-brand-dark">Apply</button>
        <Link href={action} className="inline-flex h-11 items-center justify-center rounded-xl border border-line px-4 font-semibold text-ink hover:bg-tint">Reset</Link>
      </div>
    </form>
  );
}

export function Pagination({ info, path, params, noun }: { info: PageInfo; path: string; params: Record<string, string | null>; noun: string }) {
  if (info.total === 0) return null;
  const link = (page: number) => hrefWith(path, { ...params, page: page > 1 ? page : null });
  const btn = "inline-flex min-h-11 items-center gap-1 rounded-xl border border-line bg-white px-4 font-semibold";
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted" aria-live="polite">Showing {info.from}–{info.to} of {info.total} {noun}</p>
      <div className="flex gap-2">
        {info.page > 1 ? <Link href={link(info.page - 1)} className={`${btn} hover:bg-tint`} rel="prev"><ChevronLeft size={16} aria-hidden="true" />Previous</Link>
          : <span className={`${btn} text-muted opacity-60`} aria-disabled="true"><ChevronLeft size={16} aria-hidden="true" />Previous</span>}
        <span className="inline-flex min-h-11 items-center px-2 text-sm">Page {info.page} of {info.pages}</span>
        {info.page < info.pages ? <Link href={link(info.page + 1)} className={`${btn} hover:bg-tint`} rel="next">Next<ChevronRight size={16} aria-hidden="true" /></Link>
          : <span className={`${btn} text-muted opacity-60`} aria-disabled="true">Next<ChevronRight size={16} aria-hidden="true" /></span>}
      </div>
    </nav>
  );
}

/** One-colour horizontal bars with the number printed beside each bar (no colour legend needed). */
export function BarList({ rows, caption, emptyText = "No data yet." }: { rows: { label: string; value: number }[]; caption: string; emptyText?: string }) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  if (rows.length === 0 || max === 0) return <p className="rounded-xl bg-tint px-4 py-6 text-center text-muted">{emptyText}</p>;
  return (
    <table className="w-full text-left text-[15px]">
      <caption className="sr-only">{caption}</caption>
      <thead className="sr-only"><tr><th scope="col">Item</th><th scope="col">Count</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label} title={`${r.label}: ${r.value}`} className="align-middle">
            <th scope="row" className="w-2/5 py-1.5 pr-3 font-normal text-ink-soft">{r.label}</th>
            <td className="py-1.5">
              <div className="flex items-center gap-2">
                <div className="h-3 flex-1 rounded-full bg-tint" aria-hidden="true">
                  <div className="h-3 rounded-full bg-brand" style={{ width: `${barPercent(r.value, max)}%` }} />
                </div>
                <span className="w-10 text-right font-semibold tabular-nums">{r.value}</span>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export const fmtDateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" }) : "—";
export const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" }) : "—";

export const tableWrap = "overflow-x-auto rounded-2xl border border-line bg-white shadow-card";
export const th = "px-4 py-3 font-semibold";
export const td = "px-4 py-3 align-top";
