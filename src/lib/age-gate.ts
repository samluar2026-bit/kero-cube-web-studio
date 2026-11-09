export const MIN_AGE = 10;
export const ADULT_AGE = 18;
export const MAX_AGE = 120;
export const AGE_STORAGE_KEY = "kero-age-status";

export type AgeResult =
  | { status: "invalid" }
  | { status: "too-young" }
  | { status: "junior"; age: number }
  | { status: "adult"; age: number };

/** Decide whether a typed age may enter Kero (10+; 18+ counts as adult). */
export function evaluateAge(input: string): AgeResult {
  const trimmed = input.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return { status: "invalid" };
  const age = Number(trimmed);
  if (age < 1 || age > MAX_AGE) return { status: "invalid" };
  if (age < MIN_AGE) return { status: "too-young" };
  if (age < ADULT_AGE) return { status: "junior", age };
  return { status: "adult", age };
}
