"use client";

import { FileUploader } from "./file-uploader";
import { DeleteButton } from "./delete-button";
import { LockedNotice } from "./fields";
import { deleteDocumentAction, registerDocumentAction } from "@/lib/teacher/actions";
import { DOC_BUCKET, DOC_TYPES, docPath, formatBytes, type DocumentRecord } from "@/lib/teacher/rules";

type Props = { userId: string; documents: DocumentRecord[]; canEdit: boolean; lockedReason: string };

export function DocumentsForm({ userId, documents, canEdit, lockedReason }: Props) {
  return (
    <div className="space-y-6">
      <div role="note" className="rounded-xl bg-tint px-4 py-3 text-[15px] text-muted">
        <strong className="text-ink">Private.</strong> Your documents are stored in a private area. They are never shown on your profile or to parents. Only our verification team can open them, and only to check your application. JPG, PNG, WebP or PDF, up to 5 MB each.
      </div>
      {!canEdit && <LockedNotice>{lockedReason}</LockedNotice>}

      {DOC_TYPES.map((t) => {
        const docs = documents.filter((d) => d.doc_type === t.id);
        const full = docs.length >= t.max;
        return (
          <section key={t.id} aria-labelledby={`doc-${t.id}`} className="rounded-2xl border border-line bg-white p-6 shadow-card">
            <h2 id={`doc-${t.id}`} className="flex flex-wrap items-center gap-2 text-xl">
              {t.label}
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${t.required ? "bg-demo-bg text-demo-fg" : "bg-tint text-ink-soft"}`}>{t.required ? "Required" : "Optional"}</span>
            </h2>
            <p className="mt-1 text-muted">{t.help}</p>

            {docs.length > 0 && (
              <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
                {docs.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="min-w-0"><span className="block truncate font-semibold">{d.original_name}</span><span className="text-sm text-muted">{formatBytes(d.size_bytes)}</span></span>
                    {canEdit && <DeleteButton label={`Remove ${d.original_name}`} confirmText={`Remove “${d.original_name}”?`} run={() => deleteDocumentAction(d.id)} />}
                  </li>
                ))}
              </ul>
            )}

            {canEdit && !full && (
              <div className="mt-4">
                <FileUploader id={`file-${t.id}`} kind="document" bucket={DOC_BUCKET} label={docs.length ? "Add another file" : "Choose a file"} docType={t.id}
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  buildPath={(mime, uuid) => docPath(userId, t.id, mime, uuid)}
                  onUploaded={(info) => registerDocumentAction({ docType: t.id, ...info })} />
              </div>
            )}
            {canEdit && full && <p className="mt-3 text-sm text-muted">Maximum reached ({t.max}). Remove a file to add a different one.</p>}
          </section>
        );
      })}
    </div>
  );
}
