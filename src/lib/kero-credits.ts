export const DAILY_CREDITS = 20;
export const RESET_HOUR = 8;
export const CREDITS_KEY = "kero-credits";

export type CreditState = { remaining: number; periodStart: number };

/** Start of the credit period containing `now`: the latest 8:00 AM local time at or before it. */
export function periodStartFor(now: Date): number {
  const start = new Date(now);
  start.setHours(RESET_HOUR, 0, 0, 0);
  if (now.getTime() < start.getTime()) start.setDate(start.getDate() - 1);
  return start.getTime();
}

export function nextReset(now: Date): Date {
  const next = new Date(periodStartFor(now));
  next.setDate(next.getDate() + 1);
  return next;
}

/** Refill to 20 once an 8:00 AM has passed since the stored period began. */
export function refresh(state: CreditState | null, now: Date): CreditState {
  const periodStart = periodStartFor(now);
  if (!state || state.periodStart < periodStart) return { remaining: DAILY_CREDITS, periodStart };
  return { remaining: Math.max(0, Math.min(DAILY_CREDITS, state.remaining)), periodStart: state.periodStart };
}

/** Each web job costs one credit; returns null when none are left. */
export function spend(state: CreditState): CreditState | null {
  if (state.remaining <= 0) return null;
  return { ...state, remaining: state.remaining - 1 };
}

export function parseCredits(raw: string | null): CreditState | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<CreditState>;
    return typeof v.remaining === "number" && typeof v.periodStart === "number"
      ? { remaining: v.remaining, periodStart: v.periodStart }
      : null;
  } catch {
    return null;
  }
}


export const BLACK_FRIDAY_BONUS = 90;
export const BLACK_FRIDAY_BONUS_KEY = "kero-black-friday-bonus";
export const BLACK_FRIDAY_CLAIMED_KEY = "kero-black-friday-claimed";
export const BLACK_FRIDAY_ACKNOWLEDGED_KEY = "kero-black-friday-acknowledged";

/** Grants the one-time Black Friday bonus on this browser. */
export function claimBlackFridayBonus(): boolean {
  if (typeof window === "undefined") return false;
  if (localStorage.getItem(BLACK_FRIDAY_CLAIMED_KEY) === "true") {
    return localStorage.getItem(BLACK_FRIDAY_ACKNOWLEDGED_KEY) !== "true";
  }
  localStorage.setItem(BLACK_FRIDAY_BONUS_KEY, String(BLACK_FRIDAY_BONUS));
  localStorage.setItem(BLACK_FRIDAY_CLAIMED_KEY, "true");
  return true;
}

export function readBlackFridayBonus(): number {
  if (typeof window === "undefined") return 0;
  const amount = Number(localStorage.getItem(BLACK_FRIDAY_BONUS_KEY) ?? 0);
  return Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
}

/** Mark the welcome reward screen as acknowledged. */
export function acknowledgeBlackFridayBonus(): void {
  if (typeof window !== "undefined") {
    localStorage.setItem(BLACK_FRIDAY_ACKNOWLEDGED_KEY, "true");
  }
}

/** Spend promotional credits before the daily allowance. */
export function spendBlackFridayBonus(): boolean {
  const remaining = readBlackFridayBonus();
  if (remaining <= 0 || typeof window === "undefined") return false;
  localStorage.setItem(BLACK_FRIDAY_BONUS_KEY, String(remaining - 1));
  return true;
}
