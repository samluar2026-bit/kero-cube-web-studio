export type KeroSecret = { provider: string; name: string; value: string };

const SECRETS_KEY = "kero-secrets-v1";

/** Secrets live only in this browser; call from effects or event handlers. */
export function loadSecrets(): KeroSecret[] {
  try {
    const raw = localStorage.getItem(SECRETS_KEY);
    const parsed = raw ? (JSON.parse(raw) as KeroSecret[]) : [];
    return Array.isArray(parsed) ? parsed.filter((s) => s && s.name && typeof s.value === "string") : [];
  } catch {
    return [];
  }
}

export function saveSecrets(secrets: KeroSecret[]) {
  try {
    localStorage.setItem(SECRETS_KEY, JSON.stringify(secrets));
  } catch {
    // Storage full or blocked: secrets stay in memory for this visit.
  }
}

export function mergeSecrets(current: KeroSecret[], incoming: KeroSecret[]): KeroSecret[] {
  const map = new Map(current.map((s) => [s.name, s]));
  for (const s of incoming) map.set(s.name, s);
  return [...map.values()];
}

export function secretsToRecord(secrets: KeroSecret[]): Record<string, string> {
  return Object.fromEntries(secrets.map((s) => [s.name, s.value]));
}
