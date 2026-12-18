import Link from "next/link";
import { site } from "@/lib/site";

export function Logo({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-3" aria-label={`${site.name}, home`}>
      <svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true">
        <rect width="38" height="38" rx="10" fill={inverse ? "#fff" : "#0b1f44"} />
        <path d="M8 17.5 19 11l11 6.5L19 24 8 17.5Z" fill="#1e56c8" />
        <path d="M13 21v4.2c0 1.4 2.7 3 6 3s6-1.6 6-3V21l-6 3.5L13 21Z" fill={inverse ? "#0b1f44" : "#fff"} />
      </svg>
      <span className={`font-serif text-lg font-semibold leading-tight ${inverse ? "text-white" : "text-ink"}`}>
        Lahore Home
        <br />
        Tutor Hub
      </span>
    </Link>
  );
}
