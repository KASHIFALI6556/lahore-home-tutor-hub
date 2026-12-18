"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/client";

/**
 * Login-aware part of the header. Reads the session in the browser (display only, never
 * used for access control), so the public pages stay static and cacheable.
 */
export function AuthMenu({ layout, onNavigate }: { layout: "desktop" | "mobile"; onNavigate?: () => void }) {
  const [state, setState] = useState<"loading" | "out" | "in">(() => (isSupabaseConfigured() ? "loading" : "out"));

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    let active = true;
    supabase.auth.getSession().then(({ data }) => { if (active) setState(data.session ? "in" : "out"); });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => setState(session ? "in" : "out"));
    return () => { active = false; sub.subscription.unsubscribe(); };
  }, []);

  const mobile = layout === "mobile";
  const wrap = mobile ? "mt-5 flex gap-3" : "flex items-center gap-2";
  const link = mobile ? "flex-1" : "!min-h-10 !py-2";

  if (state === "loading") return <div className={mobile ? "mt-5 h-11" : "h-10 w-44"} aria-hidden="true" />;

  if (state === "in") {
    return (
      <div className={wrap}>
        <Link href="/dashboard" onClick={onNavigate} className={mobile ? buttonClass("outline", link) : "rounded-md px-3 py-2 text-[15px] font-semibold hover:bg-tint"}>Dashboard</Link>
        <form action="/auth/signout" method="post" className={mobile ? "flex-1" : ""}>
          <button type="submit" className={buttonClass("primary", `${link} ${mobile ? "w-full" : ""}`)}>Log out</button>
        </form>
      </div>
    );
  }

  return (
    <div className={wrap}>
      <Link href="/login" onClick={onNavigate} className={mobile ? buttonClass("outline", link) : "rounded-md px-3 py-2 text-[15px] font-semibold hover:bg-tint"}>Log in</Link>
      <Link href="/register" onClick={onNavigate} className={buttonClass("primary", link)}>Register</Link>
    </div>
  );
}
