import Link from "next/link";
import { formatDate } from "@/lib/format";
import type { NotificationRow } from "@/lib/requests/data";

export function NotificationList({ items, empty = "No notifications yet." }: { items: NotificationRow[]; empty?: string }) {
  if (items.length === 0) return <p className="rounded-xl bg-tint px-4 py-6 text-center text-muted">{empty}</p>;
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white shadow-card">
      {items.map((n) => {
        const inner = (
          <>
            <span className="flex items-center gap-2 font-semibold">{!n.read_at && <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-brand" />}{n.title}{!n.read_at && <span className="sr-only"> (unread)</span>}</span>
            {n.body && <span className="mt-0.5 block text-[15px] text-muted">{n.body}</span>}
            <span className="mt-0.5 block text-sm text-muted">{formatDate(n.created_at)}</span>
          </>
        );
        return <li key={n.id}>{n.link ? <Link href={n.link} className="block px-4 py-3 hover:bg-tint">{inner}</Link> : <div className="px-4 py-3">{inner}</div>}</li>;
      })}
    </ul>
  );
}
