/**
 * @file plans.ts
 * @description Trip planning data models, validation, overdue calculations, and export formatting.
 *
 * Design Principles:
 * 1. Explicit Deadlines: Start, expected return, and overdue times are explicit dates and times.
 *    Overnight and multi-day trips are first-class, and overdue times carry across midnight and year boundaries.
 * 2. SAR Standard Formatting: Exported trip plans produce human-readable, chronological summaries
 *    structured specifically for Search & Rescue incident commanders and 911 dispatchers.
 * 3. Local Privacy: Plans are stored locally on the device and never transmitted to remote servers.
 * 4. Dual Vehicle Prefill: Reusable profile supports two vehicles, allowing one-tap selection
 *    during plan creation while keeping individual plans tied to their specific trailhead vehicle.
 */

/** Lifecycle state of a trip plan. */
export type PlanStatus = "draft" | "current" | "completed";

/**
 * Reusable hiker profile stored on device.
 * Used to automatically prefill new trip plans without retyping boilerplate.
 */
export type Profile = {
  /** Traveler name. */
  travelerName: string;
  /** Traveler primary contact phone or contact method. */
  travelerPhone: string;
  /** Default trusted contact name. */
  defaultTrustedContactName: string;
  /** Default trusted contact phone. */
  defaultTrustedContactPhone: string;
  /** Primary vehicle (Car 1): color, make, model (e.g. "Silver Subaru Outback"). */
  vehicle: string;
  /** Primary vehicle (Car 1): license plate and state (e.g. "WA ABC123"). */
  plate: string;
  /** Secondary vehicle (Car 2): color, make, model (e.g. "Blue Rivian R1S"). */
  vehicle2: string;
  /** Secondary vehicle (Car 2): license plate and state (e.g. "WA XYZ789"). */
  plate2: string;
  /** Medical considerations, allergies, or chronic conditions. */
  medical: string;
  /** Usual communication devices carried (e.g. "Phone", "Satellite messenger", "PLB"). */
  comms: string[];
};

/**
 * Complete specification of an individual outdoor trip plan.
 */
export type TripPlan = {
  /** Unique plan identifier. */
  id: string;
  /** Plan lifecycle status ("draft" | "current" | "completed"). */
  status: PlanStatus;
  /** Revision counter incremented on each saved update. */
  revision: number;
  /** Epoch timestamp in ms when created. */
  createdAt: number;
  /** Epoch timestamp in ms when last modified. */
  updatedAt: number;
  /** Trip title or destination (e.g. "Granite Mountain Trail"). */
  title: string;
  /** Start date (YYYY-MM-DD). */
  date: string;
  /** Start time in 24-hour HH:MM format. */
  startTime: string;
  /** Expected return date (YYYY-MM-DD). */
  returnDate: string;
  /** Expected return time in 24-hour HH:MM format. */
  returnTime: string;
  /** Overdue trigger date (YYYY-MM-DD) when emergency contact should take action. */
  overdueDate: string;
  /** Overdue trigger time in 24-hour HH:MM format. */
  overdueTime: string;
  /** IANA time zone identifier (e.g. "America/Los_Angeles"). */
  timeZone: string;
  /** Trailhead name, parking location, or starting access road. */
  trailhead: string;
  /** Planned travel route, summits, waypoints, and landmarks. */
  route: string;
  /** Backup or turnaround contingency plan. */
  backup: string;
  /** Total party count (must be a positive integer). */
  partySize: string;
  /** Traveler name. */
  travelerName: string;
  /** Traveler phone number. */
  travelerPhone: string;
  /** Trusted contact name holding the plan. */
  trustedContactName: string;
  /** Trusted contact phone holding the plan. */
  trustedContactPhone: string;
  /** Primary vehicle description parked at trailhead. */
  vehicle: string;
  /** Primary vehicle license plate. */
  plate: string;
  /** Communication devices carried on this trip. */
  comms: string[];
  /** Other party member names, ages, and phone numbers. */
  members: string;
  /** Medical notes relevant to the party. */
  medical: string;
  /** Known allergies and medications carried. */
  allergies: string;
  /** Wilderness experience level of the party. */
  experience: string;
  /** Colors of jackets, packs, and rain gear. */
  outerwear: string;
  /** Tent, tarp, or bivy sack description and color. */
  shelter: string;
  /** Footwear type, brand, and sole description. */
  boots: string;
  /** Additional vehicles parked at trailhead or shuttle endpoint. */
  extraVehicles: string;
  /** Miscellaneous notes for rescuers. */
  notes: string;
  /** Local OS check-in reminders; overdue status is independent of this. */
  remind: boolean;
  /** Revision last handed to a share sheet or composer. Never proof of delivery. */
  sharedRevision?: number;
};

/** Default empty profile values. */
export const emptyProfile: Profile = {
  travelerName: "",
  travelerPhone: "",
  defaultTrustedContactName: "",
  defaultTrustedContactPhone: "",
  vehicle: "",
  plate: "",
  vehicle2: "",
  plate2: "",
  medical: "",
  comms: [],
};

/** Returns today's date formatted as a YYYY-MM-DD calendar string (optionally in a specific IANA time zone). */
export function localDate(date = new Date(), timeZone?: string): string {
  if (timeZone) {
    const dt = dateTimeInZone(timeZone, date);
    if (dt) return dt.date;
  }
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * Adds an integer number of days to a YYYY-MM-DD date string using UTC arithmetic.
 *
 * @param dateStr Base date string in YYYY-MM-DD format.
 * @param days Number of days to add (or subtract).
 * @returns Resulting YYYY-MM-DD date string.
 */
export function addDays(dateStr: string, days: number): string {
  if (!validDate(dateStr)) return localDate();
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Validates that a string is a supported IANA time zone identifier. */
export function isValidTimeZone(tz: string): boolean {
  const trimmed = tz.trim();
  if (!trimmed) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

/** Pads single-digit 24-hour times (e.g. "8:00" -> "08:00") while trimming whitespace. */
export function normalizeTimeInput(s: string): string {
  const trimmed = s.trim();
  const match = /^(\d):([0-5]\d)$/.exec(trimmed);
  return match ? `0${match[1]}:${match[2]}` : trimmed;
}

/** Calendar date and wall time in the trip's zone; invalid zones have no fallback. */
export function dateTimeInZone(
  timeZone: string,
  now = new Date(),
): { date: string; time: string } | null {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    const part = (type: string) => parts.find((p) => p.type === type)!.value;
    return {
      date: `${part("year")}-${part("month")}-${part("day")}`,
      time: `${part("hour")}:${part("minute")}`,
    };
  } catch {
    return null;
  }
}

/** Round the instant up, then convert both date and time, including midnight/DST. */
export function roundedDateTimeInZone(timeZone: string, now = new Date()) {
  return dateTimeInZone(
    timeZone,
    new Date(Math.ceil(now.getTime() / 300000) * 300000),
  );
}

/**
 * Initializes a new TripPlan object with sensible defaults and prefilled profile details.
 *
 * @param profile Hiker profile to prefill from (defaults to emptyProfile).
 * @returns New draft TripPlan.
 */
export function newPlan(
  profile: Profile = emptyProfile,
  now = new Date(),
): TripPlan {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const start = roundedDateTimeInZone(timeZone, now);
  const date = start?.date ?? localDate(now);
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
    status: "draft",
    revision: 1,
    createdAt: now.getTime(),
    updatedAt: now.getTime(),
    title: "",
    // Leaving now, alone, until the person says otherwise.
    date,
    startTime: start?.time ?? "",
    returnDate: date,
    returnTime: "",
    overdueDate: date,
    overdueTime: "",
    timeZone,
    trailhead: "",
    route: "",
    backup: "",
    partySize: "1",
    travelerName: profile.travelerName,
    travelerPhone: profile.travelerPhone,
    trustedContactName: profile.defaultTrustedContactName,
    trustedContactPhone: profile.defaultTrustedContactPhone,
    vehicle: profile.vehicle,
    plate: profile.plate,
    medical: profile.medical,
    comms: [...profile.comms],
    members: "",
    allergies: "",
    experience: "",
    outerwear: "",
    shelter: "",
    boots: "",
    extraVehicles: "",
    notes: "",
    remind: true,
  };
}

/**
 * Remembers who you are, your car and your contact the first time you enter them.
 * Never replaces a detail that was already saved.
 */
export function rememberDetails(profile: Profile, plan: TripPlan): Profile {
  const next = { ...profile };
  if (!next.travelerName.trim()) next.travelerName = plan.travelerName.trim();
  if (!next.travelerPhone.trim())
    next.travelerPhone = plan.travelerPhone.trim();
  // A contact or a car is one pair of details; never mix two people or two cars.
  if (
    !next.defaultTrustedContactName.trim() &&
    !next.defaultTrustedContactPhone.trim()
  ) {
    next.defaultTrustedContactName = plan.trustedContactName.trim();
    next.defaultTrustedContactPhone = plan.trustedContactPhone.trim();
  }
  if (!next.vehicle.trim() && !next.plate.trim()) {
    next.vehicle = plan.vehicle.trim();
    next.plate = plan.plate.trim();
  }
  return next;
}

/** Validates that a string is a legitimate calendar date in YYYY-MM-DD format. */
export function validDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T12:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Validates that a string is a 24-hour time in HH:MM format (00:00 to 23:59). */
export const validTime = (s: string): boolean =>
  /^([01]\d|2[0-3]):[0-5]\d$/.test(normalizeTimeInput(s));

/**
 * Validates a plan that someone else will rely on.
 *
 * Only three answers are required: where, when you'll be back, and who holds the plan.
 * Everything else is optional, but anything entered has to make sense.
 *
 * @returns Plain-language problems (empty if the plan is ready).
 */
export function validatePlan(p: TripPlan): string[] {
  const errors: string[] = [];
  if (!p.title.trim() && !p.trailhead.trim())
    errors.push("Add where you’re going.");
  if (
    p.partySize.trim() &&
    (!/^\d+$/.test(p.partySize.trim()) || Number(p.partySize) < 1)
  )
    errors.push("Number of people must be 1 or more.");
  const zone = p.timeZone.trim();
  const zoneOk = isValidTimeZone(zone);
  if (!zoneOk)
    errors.push("Choose a valid time zone (for example, America/Los_Angeles).");
  const startOk = validDate(p.date) && validTime(p.startTime);
  const backOk = validDate(p.returnDate) && validTime(p.returnTime);
  const overdueOk = validDate(p.overdueDate) && validTime(p.overdueTime);
  if (!startOk) errors.push("Choose when you’re leaving.");
  if (!backOk) errors.push("Choose when you’ll be back.");
  else if (!overdueOk)
    errors.push("Choose when your contact should start to worry.");
  if (zoneOk && startOk && backOk && overdueOk) {
    const start = parseDateTimeInTimeZone(p.date, p.startTime, zone);
    const back = parseDateTimeInTimeZone(p.returnDate, p.returnTime, zone);
    const overdue = parseDateTimeInTimeZone(p.overdueDate, p.overdueTime, zone);
    if (!start || !back || !overdue)
      errors.push(
        "One of those times is skipped or repeated when the clocks change. Choose a time an hour or two earlier or later.",
      );
    if (start && back && back <= start)
      errors.push(
        `You’ll be back before you leave (${formatWhen(p.date, p.startTime)}). Choose a later return time or date.`,
      );
    if (back && overdue && overdue <= back)
      errors.push(
        "The time your contact should worry must be after you expect to be back.",
      );
  }
  if (
    p.status === "current" &&
    !p.trustedContactName.trim() &&
    !p.trustedContactPhone.trim()
  )
    errors.push("Add who we should text.");
  return errors;
}

/** Validates a plan about to be handed to a contact, including that it isn't already over. */
export function validateForSharing(p: TripPlan, now = new Date()): string[] {
  const errors = validatePlan({ ...p, status: "current" });
  if (errors.length) return errors;
  const back = parseDateTimeInTimeZone(
    p.returnDate,
    p.returnTime,
    p.timeZone.trim(),
  );
  return back && back <= now
    ? ["That return time has already passed. Choose a later one."]
    : [];
}

/** What to call the trip anywhere it is shown. */
export const planName = (p: TripPlan) =>
  p.title.trim() || p.trailhead.trim() || "Untitled trip";

/** What to call the person holding the plan. */
export const contactName = (p: TripPlan) =>
  p.trustedContactName.trim() || p.trustedContactPhone.trim() || "your contact";

// Some engines put a narrow no-break space before AM/PM, which turns a text into Unicode SMS.
const plainSpaces = (text: string) => text.replace(/[\u202f\u00a0]/g, " ");

/** "Sat, Dec 26" from a stored calendar date, without shifting it between zones. */
export function formatDay(date: string): string {
  if (!validDate(date)) return "";
  return plainSpaces(
    new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }),
  );
}

/** "4:00 PM" from a stored 24-hour wall time. */
export function formatClock(time: string): string {
  if (!validTime(time)) return "";
  const [h, m] = normalizeTimeInput(time).split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "Sat, Dec 26, 4:00 PM". Missing parts are left out. */
export function formatWhen(date: string, time: string): string {
  return [formatDay(date), formatClock(time)].filter(Boolean).join(", ");
}

/** "PST" for a moment in the trip's zone, or the zone's own name when there is no short one. */
export function zoneLabel(p: TripPlan): string {
  const zone = p.timeZone.trim();
  const at =
    parseDateTimeInTimeZone(p.overdueDate, p.overdueTime, zone) ??
    parseDateTimeInTimeZone(p.date, "12:00", zone);
  if (!at) return zone;
  return (
    new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "short" })
      .formatToParts(at)
      .find((part) => part.type === "timeZoneName")?.value || zone
  );
}

/** Where a trip is right now, worked out from its times. Only shared ("current") trips are live. */
export type TripPhase = "draft" | "upcoming" | "active" | "overdue" | "past";

export function tripPhase(p: TripPlan, now = new Date()): TripPhase {
  if (p.status === "completed") return "past";
  if (p.status === "draft") {
    const end = p.returnDate || p.date;
    return end && end < localDate(now, p.timeZone) ? "past" : "draft";
  }
  if (isOverdue(p, now)) return "overdue";
  const start = parseDateTimeInTimeZone(p.date, p.startTime, p.timeZone);
  return start && start > now ? "upcoming" : "active";
}

/** The live trip that matters most now: overdue, then under way, then the next to start. */
export function nextLiveTrip(
  plans: TripPlan[],
  now = new Date(),
): TripPlan | undefined {
  const rank = { overdue: 0, active: 1, upcoming: 2, draft: 3, past: 3 };
  return plans
    .filter((p) => p.status === "current")
    .sort(
      (a, b) =>
        rank[tripPhase(a, now)] - rank[tripPhase(b, now)] ||
        `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`),
    )[0];
}

/**
 * Changes the return time and moves the check-in time with it, keeping the margin the person chose.
 */
export function withReturn(
  p: TripPlan,
  change: { returnDate?: string; returnTime?: string },
): TripPlan {
  const next = { ...p, ...change };
  const zone = p.timeZone.trim();
  const oldBack = parseDateTimeInTimeZone(p.returnDate, p.returnTime, zone);
  const oldOverdue = parseDateTimeInTimeZone(
    p.overdueDate,
    p.overdueTime,
    zone,
  );
  const gap =
    oldBack && oldOverdue ? (+oldOverdue - +oldBack) / 3600000 : undefined;
  const moved = suggestOverdue(
    next.returnDate,
    next.returnTime,
    gap && gap > 0 ? gap : 2,
    zone,
  );
  return { ...next, ...(moved ?? {}) };
}

/** Changes the start and keeps a trip of the same length in days. */
/**
 * Picks the return day while a plan is still being written. A day hike leaves the
 * day it comes back, so its start moves too; an overnight or sent plan's start stays.
 */
export function withReturnDay(
  p: TripPlan,
  returnDate: string,
  isNew: boolean,
  now = new Date(),
): TripPlan {
  const dayHike = p.status === "draft" && p.date === p.returnDate;
  if (!dayHike || !validDate(returnDate)) return withReturn(p, { returnDate });
  const current = roundedDateTimeInZone(p.timeZone.trim(), now);
  const startTime = !isNew
    ? p.startTime
    : current?.date === returnDate
      ? current.time
      : "08:00";
  return withReturn({ ...p, date: returnDate, startTime }, { returnDate });
}
export function withStart(
  p: TripPlan,
  change: { date?: string; startTime?: string },
): TripPlan {
  const next = { ...p, ...change };
  if (!validDate(next.date) || next.date === p.date) return next;
  const nights =
    validDate(p.date) && validDate(p.returnDate)
      ? Math.max(
          0,
          Math.round(
            (Date.parse(p.returnDate) - Date.parse(p.date)) / 86400000,
          ),
        )
      : 0;
  return withReturn(next, { returnDate: addDays(next.date, nights) });
}

/**
 * Suggests an overdue deadline by adding a specified duration (default +2 hours) to expected return.
 * Safely wraps over midnight and year-end boundaries in UTC.
 *
 * @param date Return date (YYYY-MM-DD).
 * @param time Return time (HH:MM).
 * @param hours Number of buffer hours to add (defaults to 2).
 * @returns Object with suggested overdueDate and overdueTime, or null if inputs are invalid.
 */
export function suggestOverdue(
  date: string,
  time: string,
  hours = 2,
  timeZone?: string,
) {
  const normTime = normalizeTimeInput(time);
  if (!validDate(date) || !validTime(normTime)) return null;
  const d = timeZone
    ? parseDateTimeInTimeZone(date, normTime, timeZone)
    : new Date(`${date}T${normTime}:00Z`);
  if (!d || !Number.isFinite(hours)) return null;
  d.setTime(d.getTime() + hours * 3600000);
  if (timeZone) {
    const parts = new Intl.DateTimeFormat("en", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(d);
    const get = (key: string) => parts.find((p) => p.type === key)?.value;
    return {
      overdueDate: `${get("year")}-${get("month")}-${get("day")}`,
      overdueTime: `${get("hour")}:${get("minute")}`,
    };
  }
  return {
    overdueDate: d.toISOString().slice(0, 10),
    overdueTime: d.toISOString().slice(11, 16),
  };
}

/**
 * Converts a calendar date (YYYY-MM-DD) and 24-hour time (HH:MM) in a specific IANA time zone
 * into a UTC Date object, correctly handling daylight saving time (DST) shifts.
 *
 * @param dateStr Date in YYYY-MM-DD format.
 * @param timeStr Time in HH:MM format.
 * @param timeZone IANA time zone identifier (e.g. "America/Los_Angeles").
 * @returns Date object in UTC, or null if inputs are invalid.
 */
export function parseDateTimeInTimeZone(
  dateStr: string,
  timeStr: string,
  timeZone: string,
): Date | null {
  const normTime = normalizeTimeInput(timeStr);
  if (!validDate(dateStr) || !validTime(normTime) || !timeZone) return null;
  try {
    const [y, m, d] = dateStr.split("-").map(Number);
    const [hr, min] = normTime.split(":").map(Number);
    if (!y || !m || !d || hr === undefined || min === undefined) return null;

    let utc = Date.UTC(y, m - 1, d, hr, min, 0);

    const dtf = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });

    for (let i = 0; i < 3; i++) {
      const parts = dtf.formatToParts(new Date(utc));
      const get = (type: string) => parts.find((p) => p.type === type)?.value;
      const fY = Number(get("year"));
      const fM = Number(get("month"));
      const fD = Number(get("day"));
      let fHr = Number(get("hour"));
      if (fHr === 24) fHr = 0;
      const fMin = Number(get("minute"));
      const fSec = Number(get("second"));

      const asUtc = Date.UTC(fY, fM - 1, fD, fHr, fMin, fSec);
      const targetUtc = Date.UTC(y, m - 1, d, hr, min, 0);
      const diff = targetUtc - asUtc;
      if (diff === 0) break;
      utc += diff;
    }
    const wallMatches = (instant: number) => {
      const parts = dtf.formatToParts(new Date(instant));
      const get = (type: string) =>
        Number(parts.find((p) => p.type === type)?.value);
      return (
        get("year") === y &&
        get("month") === m &&
        get("day") === d &&
        get("hour") % 24 === hr &&
        get("minute") === min
      );
    };
    if (!wallMatches(utc)) return null;
    // Reject repeated wall-clock hours rather than guessing which occurrence is intended.
    for (const minutes of [-120, -90, -60, -30, 30, 60, 90, 120]) {
      if (wallMatches(utc + minutes * 60000)) return null;
    }
    return new Date(utc);
  } catch {
    return null;
  }
}

/**
 * Checks whether a current trip plan is overdue based on device clock and the plan's specific time zone.
 * Requires:
 * 1. Plan status is "current".
 * 2. Valid overdueDate and overdueTime.
 * 3. Local clock time in plan's timeZone has reached or passed the deadline.
 *
 * @param p The TripPlan to evaluate.
 * @param now Current Date object (defaults to new Date()).
 * @returns True if the plan is currently overdue.
 */
export function isOverdue(p: TripPlan, now = new Date()): boolean {
  if (
    p.status !== "current" ||
    !validDate(p.overdueDate) ||
    !validTime(p.overdueTime)
  )
    return false;
  const deadline = parseDateTimeInTimeZone(
    p.overdueDate,
    p.overdueTime,
    p.timeZone,
  );
  if (!deadline) return false;
  return now.getTime() >= deadline.getTime();
}

export type LifecycleResult<T> =
  { ok: true; plans: TripPlan[]; plan: T } | { ok: false; errors: string[] };

/**
 * Makes a draft or completed plan live ("current"). Several trips can be live at once: whether
 * each is upcoming, under way or overdue comes from its times (see `tripPhase`).
 */
export function activateTrip(
  planId: string,
  plans: TripPlan[],
): LifecycleResult<TripPlan> {
  const target = plans.find((p) => p.id === planId);
  if (!target) return { ok: false, errors: ["Plan not found."] };

  const candidate: TripPlan = { ...target, status: "current" };
  const errors = validatePlan(candidate);
  if (errors.length > 0) return { ok: false, errors };

  const now = Date.now();
  const activated: TripPlan = {
    ...candidate,
    updatedAt: now,
    revision: target.revision + 1,
  };

  return {
    ok: true,
    plans: plans.map((p) => (p.id === planId ? activated : p)),
    plan: activated,
  };
}

/**
 * Marks an active or draft trip plan as completed locally.
 * Increments revision and updates timestamp.
 */
export function completeTrip(
  planId: string,
  plans: TripPlan[],
): LifecycleResult<TripPlan> {
  const target = plans.find((p) => p.id === planId);
  if (!target) return { ok: false, errors: ["Plan not found."] };

  const now = Date.now();
  const completed: TripPlan = {
    ...target,
    status: "completed",
    updatedAt: now,
    revision: target.revision + 1,
  };

  const newPlans = plans.map((p) => (p.id === planId ? completed : p));
  return { ok: true, plans: newPlans, plan: completed };
}

/**
 * Copies an earlier trip into a fresh draft for today.
 */
export function duplicateTrip(
  planId: string,
  plans: TripPlan[],
): LifecycleResult<TripPlan> {
  const target = plans.find((p) => p.id === planId);
  if (!target) return { ok: false, errors: ["Plan not found."] };

  const fresh = newPlan();
  // Same trip, starting today, with the same times and number of nights.
  const duplicate: TripPlan = {
    ...withStart(target, { date: localDate(new Date(), target.timeZone) }),
    id: fresh.id,
    status: "draft",
    revision: 1,
    createdAt: fresh.createdAt,
    updatedAt: fresh.updatedAt,
    remind: true,
    sharedRevision: undefined,
  };

  return { ok: true, plans: [...plans, duplicate], plan: duplicate };
}

/** Records that this revision was handed to a composer or share sheet. Not proof of delivery. */
export function markShared(
  planId: string,
  plans: TripPlan[],
): LifecycleResult<TripPlan> {
  const target = plans.find((p) => p.id === planId);
  if (!target) return { ok: false, errors: ["Plan not found."] };
  const plan = { ...target, sharedRevision: target.revision };
  return {
    ok: true,
    plan,
    plans: plans.map((p) => (p.id === planId ? plan : p)),
  };
}

/**
 * Saves a trip plan as a draft, normalizing time inputs and ensuring a valid IANA time zone.
 */
export function saveTripDraft(
  plan: TripPlan,
  plans: TripPlan[],
): { plans: TripPlan[]; plan: TripPlan } {
  const existing = plans.find((p) => p.id === plan.id);
  const now = Date.now();
  const tz = plan.timeZone.trim();
  const validZone = isValidTimeZone(tz)
    ? tz
    : existing && isValidTimeZone(existing.timeZone)
      ? existing.timeZone.trim()
      : Intl.DateTimeFormat().resolvedOptions().timeZone ||
        "America/Los_Angeles";
  const saved: TripPlan = {
    ...plan,
    timeZone: validZone,
    startTime: normalizeTimeInput(plan.startTime),
    returnTime: normalizeTimeInput(plan.returnTime),
    overdueTime: normalizeTimeInput(plan.overdueTime),
    status: "draft",
    updatedAt: now,
    revision: existing ? existing.revision + 1 : 1,
  };
  const exists = plans.some((p) => p.id === saved.id);
  const newPlans = exists
    ? plans.map((p) => (p.id === saved.id ? saved : p))
    : [...plans, saved];
  return { plans: newPlans, plan: saved };
}

/**
 * Saves edits to a plan that is currently active ("current").
 * Validates the updated plan against all current requirements.
 */
export function saveCurrentTrip(
  plan: TripPlan,
  plans: TripPlan[],
): LifecycleResult<TripPlan> {
  const candidate: TripPlan = {
    ...plan,
    timeZone: plan.timeZone.trim(),
    startTime: normalizeTimeInput(plan.startTime),
    returnTime: normalizeTimeInput(plan.returnTime),
    overdueTime: normalizeTimeInput(plan.overdueTime),
    status: "current",
  };
  const errors = validatePlan(candidate);
  if (errors.length > 0) return { ok: false, errors };

  const existing = plans.find((p) => p.id === plan.id);
  const now = Date.now();
  const saved: TripPlan = {
    ...candidate,
    updatedAt: now,
    revision: existing ? existing.revision + 1 : 1,
  };

  const newPlans = plans.map((p) => (p.id === saved.id ? saved : p));
  if (!newPlans.some((p) => p.id === saved.id)) {
    newPlans.push(saved);
  }

  return { ok: true, plans: newPlans, plan: saved };
}

/** True once an earlier version of this plan went to someone and it has changed since. */
export const isUpdatedPlan = (p: TripPlan) =>
  p.sharedRevision !== undefined && p.revision > p.sharedRevision;

/**
 * The plan as a text message: what to do and when comes first, then only the details that were given.
 * Our own wording stays within the basic SMS character set so that a text isn't split needlessly.
 *
 * @param p The TripPlan to format.
 * @returns Formatted multi-line trip plan string.
 */
export function buildPlanText(p: TripPlan): string {
  const worry = formatWhen(p.overdueDate, p.overdueTime);
  const back = formatWhen(p.returnDate, p.returnTime);
  const lines = [
    isUpdatedPlan(p)
      ? "UPDATED TRIP PLAN - use this instead of the one I sent before"
      : "MY TRIP PLAN",
    "",
    `If you haven't heard from me by ${worry ? `${worry} ${zoneLabel(p)}` : "(time not set)"}:`,
    "1. Call or text me.",
    "2. If you can't reach me, call 911.",
    "3. Say I'm overdue from a hike and read them this plan.",
    "",
  ];
  const add = (label: string, value: string) => {
    if (value.trim()) lines.push(`${label}: ${value.trim()}`);
  };
  add("Where", planName(p));
  if (p.title.trim()) add("Trailhead", p.trailhead);
  add("Route", p.route);
  add("Leaving", formatWhen(p.date, p.startTime));
  add("Back by", back || "(time not set)");
  add("People", p.partySize);
  add(
    "Hiker",
    [p.travelerName, p.travelerPhone]
      .map((v) => v.trim())
      .filter(Boolean)
      .join(", "),
  );
  add(
    "Car",
    [p.vehicle, p.plate]
      .map((v) => v.trim())
      .filter(Boolean)
      .join(", "),
  );
  for (const [label, value] of [
    ["If plans change", p.backup],
    ["Carrying", p.comms.join(", ")],
    ["Group", p.members],
    ["Allergies & medications", p.allergies],
    ["Medical", p.medical],
    ["Experience", p.experience],
    ["Clothing", p.outerwear],
    ["Tent / shelter", p.shelter],
    ["Footwear", p.boots],
    ["Other cars", p.extraVehicles],
    ["Notes", p.notes],
  ])
    add(label, value);
  lines.push(
    "",
    "I'll text you when I'm back. Nobody is tracking me, and TrailSafe won't alert you.",
  );
  return lines.join("\n");
}

/**
 * Escapes characters with HTML special meaning to prevent injection in generated PDF/HTML views.
 *
 * @param text Raw user input string.
 * @returns HTML-safe escaped string.
 */
export function escapeHTML(text: string): string {
  return text.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}

/**
 * Wraps the formatted plan text in a clean, print-optimized HTML document for PDF generation.
 *
 * @param p The TripPlan to convert.
 * @returns Complete HTML document string.
 */
export function planHTML(p: TripPlan): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title>TrailSafe Trip Plan</title><style>@page{margin:24mm}body{font:14px system-ui;color:#171B18}h1{color:#1B3A2E}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;line-height:1.6}</style></head><body><h1>TrailSafe · Trip Plan</h1><pre>${escapeHTML(buildPlanText(p))}</pre></body></html>`;
}

/**
 * Creates a pre-populated "safe return" SMS message draft for checking in with emergency contacts.
 *
 * @param p The completed TripPlan.
 * @returns Friendly check-in text.
 */
export function buildSafeReturnDraft(p: TripPlan): string {
  const destination = p.title.trim() || p.trailhead.trim() || "my hike";
  return `I'm back safe from ${destination}. You don't need to do anything. Please reply so I know you got this.`;
}

export interface ScheduledReminderIntent {
  planId: string;
  planRevision: number;
  type: "return" | "overdue";
  triggerDate: Date;
  title: string;
  body: string;
}

/**
 * Calculates scheduled reminder intents for a trip plan.
 *
 * Rules:
 * - Only live ("current") trips with `plan.remind` get reminders; the times decide the rest.
 * - Future expected return times trigger a "return" reminder.
 * - Future overdue times trigger an "overdue" reminder.
 * - Times are parsed in `plan.timeZone`.
 * - If return or overdue times have already passed (`<= now`), no reminder is scheduled for that trigger.
 *
 * @param plan The TripPlan to evaluate.
 * @param now Reference timestamp (ms) for evaluation; defaults to Date.now().
 */
export function computeTripReminderIntents(
  plan: TripPlan,
  now: number = Date.now(),
): ScheduledReminderIntent[] {
  if (!plan.remind || plan.status !== "current") return [];

  const intents: ScheduledReminderIntent[] = [];

  const returnDate = parseDateTimeInTimeZone(
    plan.returnDate,
    plan.returnTime,
    plan.timeZone,
  );
  if (returnDate && returnDate.getTime() > now) {
    intents.push({
      planId: plan.id,
      planRevision: plan.revision,
      type: "return",
      triggerDate: returnDate,
      title: `Back from ${planName(plan)}?`,
      body: `Tap to text ${contactName(plan)} that you’re safe.`,
    });
  }

  const overdueDate = parseDateTimeInTimeZone(
    plan.overdueDate,
    plan.overdueTime,
    plan.timeZone,
  );
  if (overdueDate && overdueDate.getTime() > now) {
    intents.push({
      planId: plan.id,
      planRevision: plan.revision,
      type: "overdue",
      triggerDate: overdueDate,
      title: "Your check-in time has passed",
      body: `If you’re safe, tell ${contactName(plan)} now. They may be about to call 911.`,
    });
  }

  return intents;
}

/** Save edited values while preserving the requested lifecycle status. */
export function saveTrip(
  plan: TripPlan,
  plans: TripPlan[],
  status = plan.status,
): LifecycleResult<TripPlan> {
  if (status === "current") return saveCurrentTrip(plan, plans);
  if (!isValidTimeZone(plan.timeZone)) {
    return {
      ok: false,
      errors: ["Choose a valid time zone (for example, America/Los_Angeles)."],
    };
  }
  const draft = saveTripDraft(plan, plans);
  if (status === "draft") return { ok: true, ...draft };
  const saved = { ...draft.plan, status: "completed" as const };
  return {
    ok: true,
    plan: saved,
    plans: draft.plans.map((p) => (p.id === saved.id ? saved : p)),
  };
}
