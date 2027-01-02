export const RECEIPT_BUCKET = "payment-receipts";
export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024;
export const RECEIPT_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };

/** Explains why a chosen file can't be used, or returns null when it can. Storage enforces the same limits. */
export function receiptProblem(file: { type: string; size: number }): string | null {
  if (!RECEIPT_TYPES[file.type]) return "Choose a photo, screenshot or PDF of your receipt.";
  if (file.size > RECEIPT_MAX_BYTES) return "That file is larger than 5 MB. Try a screenshot of the receipt instead.";
  return file.size === 0 ? "That file is empty. Choose another one." : null;
}

/** A WhatsApp link to a Sri Lankan or international number, or null when the number can't be used. */
export function whatsAppLink(phone: string, message: string): string | null {
  const digits = phone.replace(/\D/g, "");
  const number = digits.length === 10 && digits.startsWith("0") ? `94${digits.slice(1)}` : digits.length === 9 ? `94${digits}` : digits;
  return /^[1-9]\d{9,14}$/.test(number) ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : null;
}
