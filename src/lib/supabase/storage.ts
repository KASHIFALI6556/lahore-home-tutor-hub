import { AVATAR_BUCKET } from "@/lib/teacher/rules";
import { supabaseUrl } from "./env";

const AVATAR_PATH = /^[0-9a-f-]{36}\/[a-z0-9-]{8,64}\.(jpg|png|webp)$/;

/**
 * Public URL of a teacher's profile photo (public bucket). Returns undefined for anything
 * that is not exactly the path shape we create, so odd database values never become URLs.
 */
export function publicAvatarUrl(path: string | null | undefined): string | undefined {
  if (!supabaseUrl || !path || !AVATAR_PATH.test(path)) return undefined;
  return `${supabaseUrl}/storage/v1/object/public/${AVATAR_BUCKET}/${path}`;
}
