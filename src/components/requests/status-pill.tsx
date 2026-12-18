import { REQUEST_STATUS_INFO, RESPONSE_LABEL, type RequestStatus, type ResponseStatus } from "@/lib/requests/rules";

const tone = {
  neutral: "bg-tint text-ink-soft", info: "bg-tint-strong text-ink", ok: "bg-ok-bg text-ok-fg", warn: "bg-demo-bg text-demo-fg", bad: "bg-red-50 text-red-800",
} as const;

export function RequestStatusPill({ status }: { status: RequestStatus }) {
  const i = REQUEST_STATUS_INFO[status];
  return <span className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${tone[i.tone]}`}>{i.label}</span>;
}

const responseTone: Record<ResponseStatus, string> = {
  invited: "bg-tint-strong text-ink", interested: "bg-ok-bg text-ok-fg", declined: "bg-tint text-ink-soft",
  withdrawn: "bg-tint text-ink-soft", selected: "bg-demo-bg text-demo-fg", not_selected: "bg-tint text-ink-soft",
};
export function ResponsePill({ status }: { status: ResponseStatus }) {
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${responseTone[status]}`}>{RESPONSE_LABEL[status]}</span>;
}
