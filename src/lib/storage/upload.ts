import { createClient } from "@/lib/supabase/client";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";

/** Browser-only helper. Uploads straight to Supabase Storage as the logged-in teacher. */
export type UploadResult = { ok: true } | { ok: false; error: string; retryable: boolean };

type Body = { statusCode?: string | number; error?: string; message?: string };

function explain(status: number, body: Body): { error: string; retryable: boolean } {
  // Storage often answers HTTP 400 with the real code inside the JSON body.
  const code = Number(body.statusCode ?? status);
  const msg = (body.message ?? "").toLowerCase();
  if (code === 401) return { error: "Your session has expired. Please log in again.", retryable: false };
  if (code === 403 || msg.includes("row-level security"))
    return { error: "You can’t upload files right now. If your application is under review, uploads are paused.", retryable: false };
  if (code === 413 || msg.includes("exceeded the maximum") || msg.includes("too large")) return { error: "This file is too large.", retryable: false };
  if (msg.includes("mime") || code === 415) return { error: "This file type is not allowed.", retryable: false };
  if (code === 409) return { error: "This file was already uploaded. Please try again.", retryable: true };
  return { error: "The upload failed. Please try again.", retryable: true };
}

export async function uploadWithProgress(opts: {
  bucket: string;
  path: string;
  file: File;
  onProgress: (percent: number) => void;
}): Promise<UploadResult> {
  const { data } = await createClient().auth.getSession();
  const token = data.session?.access_token;
  if (!token) return { ok: false, error: "Your session has expired. Please log in again.", retryable: false };

  return new Promise<UploadResult>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${supabaseUrl}/storage/v1/object/${opts.bucket}/${opts.path}`);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", supabaseKey);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.timeout = 120_000;

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) opts.onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve({ ok: true });
      let body: Body = {};
      try { body = JSON.parse(xhr.responseText) as Body; } catch { /* not JSON */ }
      resolve({ ok: false, ...explain(xhr.status, body) });
    };
    xhr.onerror = () => resolve({ ok: false, error: "Network problem. Check your connection and try again.", retryable: true });
    xhr.ontimeout = () => resolve({ ok: false, error: "The upload took too long. Check your connection and try again.", retryable: true });

    const form = new FormData();
    form.append("cacheControl", "3600");
    form.append("", opts.file); // same field layout the official client uses
    xhr.send(form);
  });
}

/** Best effort clean-up of a file that was uploaded but could not be recorded. */
export async function removeUploaded(bucket: string, path: string): Promise<void> {
  try { await createClient().storage.from(bucket).remove([path]); } catch { /* ignore */ }
}
