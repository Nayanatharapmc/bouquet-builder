import { getSupabasePublicConfig } from "@/lib/supabase/config";

type FlowerPhotoDetails = { name: string; flower_type: string; colour: string };
const legacyBouquetPhotos = new Set([
  "/flowers/romantic-bouquet.png",
  "/flowers/hero-bouquet.png",
  "/flowers/graduation-bouquet.png",
  "/flowers/celebration-bouquet.png",
]);

function demoFlowerPhoto(details: FlowerPhotoDetails): string | null {
  const text = `${details.name} ${details.flower_type} ${details.colour}`.toLowerCase();
  if (/eucalyptus/.test(text)) return "/flowers/stem-eucalyptus.webp";
  if (/fern/.test(text)) return "/flowers/stem-fern.webp";
  if (/baby.?s breath/.test(text)) return "/flowers/stem-babys-breath.webp";
  if (/alstroemeria/.test(text)) return "/flowers/stem-alstroemeria.webp";
  if (/chrysanthemum/.test(text)) return "/flowers/stem-chrysanthemum.webp";
  if (/lisianthus/.test(text)) return "/flowers/stem-lisianthus.webp";
  if (/carnation/.test(text)) return "/flowers/stem-carnation.webp";
  if (/gerbera/.test(text)) return "/flowers/stem-gerbera.webp";
  if (/lily/.test(text)) return "/flowers/stem-lily.webp";
  if (/rose/.test(text) && /coral/.test(text)) return "/flowers/stem-coral-rose.webp";
  if (/rose/.test(text) && /red|burgundy/.test(text)) return "/flowers/stem-red-rose.webp";
  if (/rose/.test(text)) return "/flowers/stem-rose.webp";
  return null;
}

/** `photo_path` may be an app-relative asset, a complete URL, or an object key in `flower-photos`. */
export function getFlowerPhotoUrl(photoPath: string, flower?: FlowerPhotoDetails): string {
  if (flower && legacyBouquetPhotos.has(photoPath)) photoPath = demoFlowerPhoto(flower) ?? photoPath;
  if (/^https?:\/\//i.test(photoPath) || photoPath.startsWith("/")) return photoPath;

  const config = getSupabasePublicConfig();
  if (!config) return "/flowers/hero-bouquet.png";

  const objectKey = photoPath.split("/").map(encodeURIComponent).join("/");
  return `${config.url.replace(/\/$/, "")}/storage/v1/object/public/flower-photos/${objectKey}`;
}
