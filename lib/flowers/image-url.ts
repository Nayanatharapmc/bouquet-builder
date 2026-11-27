import { getSupabasePublicConfig } from "@/lib/supabase/config";

/** `photo_path` may be an app-relative asset, a complete URL, or an object key in `flower-photos`. */
export function getFlowerPhotoUrl(photoPath: string): string {
  if (/^https?:\/\//i.test(photoPath) || photoPath.startsWith("/")) return photoPath;

  const config = getSupabasePublicConfig();
  if (!config) return "/flowers/hero-bouquet.png";

  const objectKey = photoPath.split("/").map(encodeURIComponent).join("/");
  return `${config.url.replace(/\/$/, "")}/storage/v1/object/public/flower-photos/${objectKey}`;
}
