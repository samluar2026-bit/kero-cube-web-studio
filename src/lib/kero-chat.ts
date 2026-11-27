export const MAX_HISTORY = 20;
export const MAX_MESSAGE_CHARS = 6000;
export const MAX_ICON_BYTES = 4 * 1024 * 1024;

export type HistoryEntry = { role: "user" | "kero"; text: string };

/** Last messages Kero remembers, trimmed to what the server accepts. */
export function buildHistory(entries: HistoryEntry[]): HistoryEntry[] {
  return entries
    .map((e) => ({ role: e.role, text: e.text.trim().slice(0, MAX_MESSAGE_CHARS) }))
    .filter((e) => e.text.length > 0)
    .slice(-MAX_HISTORY);
}

/** Split an image data URL into the parts Gemini expects; null for anything else. */
export function splitDataUrl(url: string | undefined): { mimeType: string; data: string } | null {
  if (!url) return null;
  const match = /^data:(image\/(?:png|jpeg|webp|gif));base64,(.+)$/.exec(url);
  const mimeType = match?.[1];
  const data = match?.[2];
  if (!mimeType || !data) return null;
  return { mimeType, data };
}
