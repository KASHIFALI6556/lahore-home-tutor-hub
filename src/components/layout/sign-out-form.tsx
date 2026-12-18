import { buttonClass } from "@/components/ui/button";

/** Plain HTML form post to /auth/signout, so it works without JavaScript. */
export function SignOutForm({ className = "" }: { className?: string }) {
  return (
    <form action="/auth/signout" method="post">
      <button type="submit" className={buttonClass("outline", className)}>Log out</button>
    </form>
  );
}
