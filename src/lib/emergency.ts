/** Emergency drafts and transport injection. Tests supply inert handlers; no consumer modes. */

import { type Fix, fixAge, validCoordinates } from "./coordinates";

/** Shown in the draft where the person has to fill something in. */
export const NO_SITUATION = "";

/** "within 26 ft", plus the age once a fix is old enough to mislead. */
function fixQuality(fix: Fix, now: number): string {
  const age = fixAge(fix, now);
  return [
    fix.accuracy != null && fix.accuracy >= 0
      ? `within ${Math.round(fix.accuracy * 3.28084)} ft`
      : "accuracy unknown",
    age >= 120 ? `${Math.round(age / 60)} min old` : "",
    fix.mocked ? "SIMULATED" : "",
  ]
    .filter(Boolean)
    .join(", ");
}

/**
 * The text that opens in Messages for 911. Dispatchers need the location and the kind of help first,
 * and a single text holds 160 basic characters, so this stays short, plain ASCII and ready to send.
 *
 * @param fix Current in-memory GPS fix, or null if location is unavailable.
 * @param situation What happened, if the person chose it.
 * @param phone Callback number (optional; a text already carries the sender's number).
 * @param locationKind "elsewhere" never includes the reporter's own GPS.
 */
export function buildEmergencyDraft(
  fix: Fix | null,
  situation = NO_SITUATION,
  phone = "",
  locationKind: "here" | "elsewhere" = "here",
  now = Date.now(),
): string {
  const missing = /overdue|missing/i.test(situation);
  const where =
    missing || locationKind === "elsewhere"
      ? `${missing ? "Missing or overdue hiker" : "Someone else needs help"}. Last known location: [trail or area]. Last seen: [time].`
      : fix && validCoordinates(fix.latitude, fix.longitude)
        ? `Emergency at ${fix.latitude.toFixed(5)}, ${fix.longitude.toFixed(5)} (${fixQuality(fix, now)}).`
        : "Emergency. My GPS location is not available. I am near: [trail or trailhead].";
  // Curly quotes would switch the whole text to a shorter, splittable format.
  const what = situation.replace(/[‘’]/g, "'");
  const need =
    what && !missing
      ? `${what}. Need search and rescue.`
      : "Need search and rescue.";
  return [where, need, phone.trim() ? `Call back: ${phone.trim()}` : ""]
    .filter(Boolean)
    .join("\n");
}

/** Dispatches only to the injected handler. Unit tests never import native transports. */
export async function performEmergencyAction(
  action: "call" | "text",
  handlers: { call: () => Promise<void>; text: () => Promise<void> },
): Promise<void> {
  await handlers[action]();
}

/** A composer result is not a delivery receipt; Android returns unknown. */
export function smsOutcomeMessage(
  result: "sent" | "cancelled" | "unknown",
): string {
  if (result === "cancelled")
    return "Text cancelled. Contact your trusted contact directly if needed.";
  if (result === "unknown")
    return "Check your messaging app. TrailSafe cannot verify sending or delivery.";
  return "Composer closed. Confirm sending in your messaging app; TrailSafe cannot verify delivery.";
}
