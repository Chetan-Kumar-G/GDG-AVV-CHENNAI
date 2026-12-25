/** Whole days, hours, minutes and seconds until `target`, never below zero. */
export function timeLeft(target: number, now: number) {
  const s = Math.max(0, Math.ceil((target - now) / 1000));
  return { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 };
}

/** Results are hidden until their time. Without a time there is nothing to show. */
export const resultsOut = (resultsAt: Date | string | null | undefined, now = Date.now()) => Boolean(resultsAt) && new Date(resultsAt!).getTime() <= now;
