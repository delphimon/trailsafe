import type { StoredData } from "./persistence";
import { nextLiveTrip } from "./plans";

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** Link progress to a live trip as soon as there is one; keep an older trip's identity. */
export function toggleChecklist(
  data: StoredData,
  key: string,
  now = Date.now(),
) {
  const checklist = data.checklist;
  const live = nextLiveTrip(data.plans, new Date(now))?.id;
  const starting = checklist.checks.length === 0;
  return {
    ...checklist,
    planId: starting ? live : (checklist.planId ?? live),
    startedAt: starting ? now : checklist.startedAt,
    checks: checklist.checks.includes(key)
      ? checklist.checks.filter((k) => k !== key)
      : [...checklist.checks, key],
    updatedAt: now,
  };
}

/**
 * True only when the ticks clearly belong to an earlier outing: their trip is finished, or nothing
 * has been ticked for a week. Packing before writing a plan is normal and never counts.
 */
export function checklistIsFromEarlierTrip(
  data: StoredData,
  now = Date.now(),
): boolean {
  const { checks, planId, updatedAt } = data.checklist;
  if (!checks.length) return false;
  const plan = data.plans.find((p) => p.id === planId);
  if (plan) return plan.status === "completed";
  return now - updatedAt > WEEK;
}

/** Clears the ticks for the next outing without touching saved plans. */
export function freshChecklist(data: StoredData, now = Date.now()) {
  return {
    checks: [],
    startedAt: now,
    updatedAt: now,
    planId: nextLiveTrip(data.plans, new Date(now))?.id,
  };
}
