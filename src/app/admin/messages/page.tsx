import type { Metadata } from "next";
import { MessageStatusButton } from "@/components/admin/message-status-button";
import { AdminHeader, EmptyState, FilterBar, LoadError, MessagePill, Pagination, fmtDateTime } from "@/components/admin/ui";
import { listMessages } from "@/lib/admin/data";
import { MESSAGE_STATUSES, MESSAGE_STATUS_LABEL, pageInfo, parsePage, parseSearch, pickParam } from "@/lib/admin/rules";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Contact messages" };

export default async function AdminMessagesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const q = parseSearch(sp.q);
  const status = pickParam(sp.status, MESSAGE_STATUSES, null);
  const page = parsePage(sp.page);

  const { data, error } = await listMessages({ search: q, status, page });
  const info = pageInfo(data?.total ?? 0, page);

  return (
    <div className="space-y-6">
      <AdminHeader title="Contact messages" intro="Messages sent through the Contact Us form. Only admins can read them. Reply from your own email; status changes are saved in the activity log." />

      <FilterBar action="/admin/messages" search={q} searchLabel="Search messages" placeholder="Name, email or text"
        selects={[{ name: "status", label: "Status", value: status ?? "", options: [{ id: "", label: "All" }, ...MESSAGE_STATUSES.map((s) => ({ id: s, label: MESSAGE_STATUS_LABEL[s] }))] }]} />

      {error ? <LoadError what="messages" /> : !data || data.rows.length === 0 ? (
        <EmptyState title={q || status ? "No messages match these filters" : "No messages yet"} />
      ) : (
        <>
          <ul className="space-y-4">
            {data.rows.map((m) => (
              <li key={m.id} className="rounded-2xl border border-line bg-white p-5 shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{m.name} <span className="font-normal text-muted">· {m.topic}</span></p>
                  <MessagePill status={m.status} />
                </div>
                <p className="mt-1 text-sm text-muted"><a href={`mailto:${m.email}`} className="break-all hover:underline">{m.email}</a> · {fmtDateTime(m.created_at)}</p>
                <p className="mt-3 whitespace-pre-line break-words">{m.message}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {MESSAGE_STATUSES.filter((s) => s !== m.status).map((s) => (
                    <MessageStatusButton key={s} id={m.id} status={s} label={`Mark as ${MESSAGE_STATUS_LABEL[s].toLowerCase()}`} />
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <Pagination info={info} path="/admin/messages" params={{ q, status }} noun="messages" />
        </>
      )}
    </div>
  );
}
