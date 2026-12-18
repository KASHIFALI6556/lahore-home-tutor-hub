import type { Metadata } from "next";
import Link from "next/link";
import { AccountPill, AdminHeader, EmptyState, FilterBar, LoadError, Pagination, RolePill, fmtDate, fmtDateTime, tableWrap, td, th } from "@/components/admin/ui";
import { StatusPill } from "@/components/teacher/status-pill";
import { listUsers } from "@/lib/admin/data";
import { ACCOUNT_STATUSES, ACCOUNT_STATUS_LABEL, ROLES, ROLE_LABEL, pageInfo, parsePage, parseSearch, pickParam } from "@/lib/admin/rules";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Parents and users" };

const SORTS = ["newest", "oldest", "name"] as const;

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const q = parseSearch(sp.q);
  const role = pickParam(sp.role, ROLES, null);
  const status = pickParam(sp.status, ACCOUNT_STATUSES, null);
  const sort = pickParam(sp.sort, SORTS, "newest");
  const page = parsePage(sp.page);

  const { data, error } = await listUsers({ search: q, role, status, sort, page });
  const info = pageInfo(data?.total ?? 0, page);

  return (
    <div className="space-y-6">
      <AdminHeader title="Parents and users" intro="Every registered account. Passwords and sign-in tokens are never stored here or shown. Roles cannot be changed from the website." />

      <FilterBar action="/admin/users" search={q} searchLabel="Search users" placeholder="Name, email or phone"
        selects={[
          { name: "role", label: "Role", value: role ?? "", options: [{ id: "", label: "All roles" }, ...ROLES.map((r) => ({ id: r, label: ROLE_LABEL[r] }))] },
          { name: "status", label: "Account", value: status ?? "", options: [{ id: "", label: "Any" }, ...ACCOUNT_STATUSES.map((s) => ({ id: s, label: ACCOUNT_STATUS_LABEL[s] }))] },
          { name: "sort", label: "Sort", value: sort, options: [{ id: "newest", label: "Newest first" }, { id: "oldest", label: "Oldest first" }, { id: "name", label: "Name A–Z" }] },
        ]} />

      {error ? <LoadError what="users" /> : !data || data.rows.length === 0 ? (
        <EmptyState title={q || role || status ? "No users match these filters" : "No users yet"} />
      ) : (
        <>
          <div className={tableWrap}>
            <table className="w-full min-w-[54rem] text-left text-[15px]">
              <caption className="sr-only">Users</caption>
              <thead className="bg-tint text-sm"><tr>
                <th scope="col" className={th}>Name</th><th scope="col" className={th}>Role</th><th scope="col" className={th}>Account</th>
                <th scope="col" className={th}>Joined</th><th scope="col" className={th}>Last sign-in</th><th scope="col" className={th}>Activity</th>
                <th scope="col" className={th}><span className="sr-only">Open</span></th>
              </tr></thead>
              <tbody>
                {data.rows.map((u) => (
                  <tr key={u.id} className="border-t border-line">
                    <td className={td}><span className="font-semibold">{u.full_name ?? "Unnamed account"}</span><span className="block break-all text-sm text-muted">{u.email}</span>{u.phone && <span className="block text-sm text-muted">{u.phone}</span>}</td>
                    <td className={td}><RolePill role={u.role} /></td>
                    <td className={td}><AccountPill status={u.account_status} /></td>
                    <td className={`${td} text-muted`}>{fmtDate(u.created_at)}</td>
                    <td className={`${td} text-sm text-muted`}>{fmtDateTime(u.last_sign_in_at)}</td>
                    <td className={`${td} text-sm`}>
                      {u.role === "parent" ? `${u.request_count} request${u.request_count === 1 ? "" : "s"}` : u.teacher_status ? <StatusPill status={u.teacher_status} /> : "—"}
                    </td>
                    <td className={`${td} text-right`}><Link href={`/admin/users/${u.id}`} className="font-semibold text-brand hover:underline">Open<span className="sr-only"> {u.full_name ?? u.email}</span></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination info={info} path="/admin/users" params={{ q, role, status, sort: sort === "newest" ? null : sort }} noun="users" />
        </>
      )}
    </div>
  );
}
