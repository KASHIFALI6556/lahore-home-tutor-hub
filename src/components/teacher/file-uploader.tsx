"use client";

import { useRef, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { removeUploaded, uploadWithProgress } from "@/lib/storage/upload";
import { formatBytes, validateFileContent, validateFileMeta, type DocTypeId } from "@/lib/teacher/rules";

type Registered = { path: string; name: string; mime: string; size: number };
type Props = {
  id: string;
  kind: "avatar" | "document";
  bucket: string;
  label: string;
  accept: string;
  /** Builds the storage path for a file of this type (always inside the teacher's own folder). */
  buildPath: (mime: string, uuid: string) => string;
  /** Records the uploaded file on the server. Returning an error removes the uploaded file again. */
  onUploaded: (info: Registered) => Promise<{ ok: true } | { ok: false; error: string }>;
  docType?: DocTypeId;
  hint?: string;
};

type Phase = { kind: "idle" } | { kind: "uploading"; percent: number } | { kind: "saving" } | { kind: "error"; message: string; canRetry: boolean } | { kind: "done" };

export function FileUploader({ id, kind, bucket, label, accept, buildPath, onUploaded, hint }: Props) {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [current, setCurrent] = useState<File | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const busy = phase.kind === "uploading" || phase.kind === "saving";

  async function start(file: File) {
    setCurrent(file);
    const metaError = validateFileMeta(file, kind);
    if (metaError) return setPhase({ kind: "error", message: metaError, canRetry: false });
    const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const contentError = validateFileContent(file.type, head);
    if (contentError) return setPhase({ kind: "error", message: contentError, canRetry: false });

    const path = buildPath(file.type, crypto.randomUUID());
    setPhase({ kind: "uploading", percent: 0 });
    const up = await uploadWithProgress({ bucket, path, file, onProgress: (percent) => setPhase({ kind: "uploading", percent }) });
    if (!up.ok) return setPhase({ kind: "error", message: up.error, canRetry: up.retryable });

    setPhase({ kind: "saving" });
    const saved = await onUploaded({ path, name: file.name, mime: file.type, size: file.size });
    if (!saved.ok) {
      await removeUploaded(bucket, path);
      return setPhase({ kind: "error", message: saved.error, canRetry: true });
    }
    setPhase({ kind: "done" });
    setCurrent(null);
    if (input.current) input.current.value = "";
  }

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
      <input ref={input} id={id} type="file" accept={accept} disabled={busy}
        aria-describedby={`${id}-status`}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void start(f); }}
        className="mt-1.5 block w-full rounded-xl border border-line bg-white p-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-tint file:px-3 file:py-2 file:font-semibold" />
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      <div id={`${id}-status`} aria-live="polite" className="mt-2 text-sm">
        {phase.kind === "uploading" && (
          <div>
            <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={phase.percent} aria-label="Upload progress" className="h-2.5 w-full overflow-hidden rounded-full bg-tint-strong">
              <div className="h-full bg-brand transition-all" style={{ width: `${phase.percent}%` }} />
            </div>
            <p className="mt-1 text-muted">Uploading… {phase.percent}%{current ? ` (${formatBytes(current.size)})` : ""}</p>
          </div>
        )}
        {phase.kind === "saving" && <p className="text-muted">Finishing…</p>}
        {phase.kind === "done" && <p className="text-ok-fg">Uploaded.</p>}
        {phase.kind === "error" && (
          <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-red-800">
            <p>{phase.message}</p>
            {phase.canRetry && current && (
              <button type="button" onClick={() => void start(current)} className={`${buttonClass("outline")} mt-2 !min-h-9 !py-1.5 text-sm`}>Try again</button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
