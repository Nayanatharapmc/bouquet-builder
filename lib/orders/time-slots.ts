const SEPARATOR = " · ";

function formatTime(value: string): string {
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "am" : "pm"}`;
}

/** Customers see one label, so its times are always built from the real ones. */
export function timeSlotLabel(name: string, start: string, end: string): string {
  return `${name}${SEPARATOR}${formatTime(start)}–${formatTime(end)}`;
}

export function timeSlotName(label: string): string {
  return label.split(SEPARATOR)[0];
}
