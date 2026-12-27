import { parseDateTimeInTimeZone, tripPhase, type TripPlan } from "./plans";

const HOUR = 60 * 60 * 1000;
/** A trip nobody marked as finished must not block updates for good. */
const OVERDUE_HOLD = 72 * HOUR;

/** The app a hiker set out with is the app they keep: no new version during a trip. */
export function holdUpdates(plans: TripPlan[], now = new Date()): boolean {
  return plans.some((p) => {
    const phase = tripPhase(p, now);
    if (phase === "active") return true;
    if (phase !== "overdue") return false;
    const deadline = parseDateTimeInTimeZone(
      p.overdueDate,
      p.overdueTime,
      p.timeZone,
    );
    return !deadline || now.getTime() - deadline.getTime() < OVERDUE_HOLD;
  });
}

/**
 * Checks for and downloads an update without anyone waiting on it. With no network the check
 * fails quietly and doesn't count, so the next time the app is opened tries again.
 */
export function createAutoUpdater({
  check,
  download,
  now = Date.now,
}: {
  check: () => Promise<boolean>;
  download: () => Promise<unknown>;
  now?: () => number;
}) {
  let running = false;
  let checkedAt = -Infinity;
  return async (hold: boolean): Promise<void> => {
    if (hold || running || now() - checkedAt < HOUR) return;
    running = true;
    try {
      if (await check()) await download();
      checkedAt = now();
    } catch {
      // Offline or a weak signal. Nothing to tell the user.
    } finally {
      running = false;
    }
  };
}
