import { test } from "node:test";
import assert from "node:assert/strict";
import {
  newPlan,
  validatePlan,
  suggestOverdue,
  buildPlanText,
  planHTML,
  isOverdue,
  addDays,
  dateTimeInZone,
  roundedDateTimeInZone,
  buildSafeReturnDraft,
  parseDateTimeInTimeZone,
  activateTrip,
  completeTrip,
  duplicateTrip,
  saveCurrentTrip,
  saveTripDraft,
  saveTrip,
  isValidTimeZone,
  localDate,
  normalizeTimeInput,
  formatWhen,
  markShared,
  nextLiveTrip,
  rememberDetails,
  tripPhase,
  validateForSharing,
  withReturn,
  withReturnDay,
  withStart,
  emptyProfile,
} from "../src/lib/plans";
import { initialData, parseStoredData } from "../src/lib/persistence";
const p = {
  ...newPlan(),
  title: "Granite Mountain",
  travelerName: "Hiker",
  defaultTrustedContactName: "Jane",
  travelerPhone: "206 555 0100",
  defaultTrustedContactPhone: "999",
  partySize: "2",
  trailhead: "Granite Mountain trailhead",
  route: "Summit and return",
  date: "2026-09-06",
  startTime: "08:00",
  returnDate: "2026-09-06",
  returnTime: "23:00",
  overdueDate: "2026-09-07",
  overdueTime: "01:00",
  timeZone: "America/Los_Angeles",
};
test("a complete overnight plan validates", () =>
  assert.deepEqual(validatePlan(p), []));
test("overdue suggestion carries the date across midnight and year end", () => {
  assert.deepEqual(suggestOverdue("2026-12-31", "23:30"), {
    overdueDate: "2027-01-01",
    overdueTime: "01:30",
  });
});
test("invalid dates, times, party sizes, and reversed deadlines are rejected", () => {
  for (const patch of [
    { date: "2026-02-30" },
    { startTime: "25:10" },
    { partySize: "2.5" },
    { overdueDate: "2026-09-06", overdueTime: "22:00" },
    { returnDate: "2026-09-05" },
  ])
    assert.ok(validatePlan({ ...p, ...patch }).length);
});
test("plan text puts what to do first, in dates people read, and skips blanks", () => {
  const text = buildPlanText({ ...p, route: "First leg\nSecond leg" });
  assert.ok(
    text.startsWith(
      "MY TRIP PLAN\n\nIf you haven't heard from me by Mon, Sep 7, 1:00 AM PDT:\n1. Call or text me.\n2. If you can't reach me, call 911.",
    ),
    text,
  );
  assert.match(text, /Route: First leg\nSecond leg/);
  assert.match(text, /Back by: Sun, Sep 6, 11:00 PM/);
  assert.match(text, /Hiker: Hiker, 206 555 0100/);
  assert.match(text, /Nobody is tracking me/);
  assert.doesNotMatch(text, /not set|Revision|2026-09|America\//);
  const bare = buildPlanText({
    ...p,
    trailhead: "",
    route: "",
    travelerName: "",
    travelerPhone: "",
  });
  assert.match(bare, /^[\x20-\x7e\n]*$/);
  assert.doesNotMatch(bare, /Trailhead|Route|Hiker:|Car:/);
});
test("only a plan that changed after it was sent is called updated", () => {
  const draft = saveTripDraft({ ...p, trustedContactName: "Sam" }, []);
  const again = saveTripDraft(draft.plan, draft.plans);
  const live = saveTrip(again.plan, again.plans, "current");
  assert.ok(live.ok && live.plan.revision > 1);
  if (!live.ok) return;
  assert.match(buildPlanText(live.plan), /^MY TRIP PLAN/);
  const sent = markShared(live.plan.id, live.plans);
  assert.ok(sent.ok);
  if (!sent.ok) return;
  assert.equal(sent.plan.revision, live.plan.revision);
  assert.match(buildPlanText(sent.plan), /^MY TRIP PLAN/);
  const edited = saveTrip({ ...sent.plan, route: "New route" }, sent.plans);
  assert.ok(edited.ok);
  if (edited.ok) assert.match(buildPlanText(edited.plan), /^UPDATED TRIP PLAN/);
});
test("three answers make a complete plan", () => {
  const now = new Date("2026-12-26T18:00:00Z");
  const answers = withReturn(
    {
      ...newPlan(emptyProfile, now),
      timeZone: "America/Los_Angeles",
      date: "2026-12-26",
      startTime: "10:00",
      title: "Rattlesnake Ledge",
      trustedContactName: "Sam",
    },
    { returnDate: "2026-12-26", returnTime: "16:00" },
  );
  assert.equal(answers.overdueTime, "18:00");
  assert.equal(answers.partySize, "1");
  assert.deepEqual(validateForSharing(answers, now), []);
  assert.equal(validateForSharing({ ...answers, title: "" }, now).length, 1);
  assert.equal(
    validateForSharing({ ...answers, trustedContactName: "" }, now).length,
    1,
  );
  assert.equal(
    validateForSharing({ ...answers, returnTime: "" }, now).length,
    1,
  );
  assert.match(
    validateForSharing(answers, new Date("2026-12-27T00:30:00Z"))[0],
    /already passed/,
  );
});
test("the check-in time follows the return time and keeps the chosen margin", () => {
  const plan = {
    ...p,
    returnDate: "2026-12-26",
    returnTime: "16:00",
    overdueDate: "2026-12-26",
    overdueTime: "19:00",
  };
  const later = withReturn(plan, { returnTime: "22:30" });
  assert.equal(`${later.overdueDate} ${later.overdueTime}`, "2026-12-27 01:30");
  const nextDay = withReturn(plan, { returnDate: "2026-12-27" });
  assert.equal(
    `${nextDay.overdueDate} ${nextDay.overdueTime}`,
    "2026-12-27 19:00",
  );
  const first = withReturn(
    { ...plan, returnTime: "", overdueTime: "" },
    { returnTime: "16:00" },
  );
  assert.equal(first.overdueTime, "18:00");
});
test("a day hike planned for tomorrow doesn't claim to leave today", () => {
  const now = new Date("2026-12-27T00:38:00Z"); // 4:38 PM in Washington
  const fresh = {
    ...newPlan(emptyProfile, now),
    timeZone: "America/Los_Angeles",
    date: "2026-12-26",
    returnDate: "2026-12-26",
    startTime: "16:40",
  };
  const tomorrow = withReturnDay(fresh, "2026-12-27", true, now);
  assert.equal(`${tomorrow.date} ${tomorrow.startTime}`, "2026-12-27 08:00");
  const back = withReturnDay(tomorrow, "2026-12-26", true, now);
  assert.equal(`${back.date} ${back.startTime}`, "2026-12-26 16:40");
  // A saved plan keeps its own start time; overnight and sent plans keep their start day.
  const saved = withReturnDay(
    { ...fresh, startTime: "06:30" },
    "2026-12-27",
    false,
    now,
  );
  assert.equal(`${saved.date} ${saved.startTime}`, "2026-12-27 06:30");
  const overnight = withReturnDay(
    { ...fresh, returnDate: "2026-12-27" },
    "2026-12-28",
    true,
    now,
  );
  assert.equal(overnight.date, "2026-12-26");
  const sent = withReturnDay(
    { ...fresh, status: "current" as const },
    "2026-12-27",
    false,
    now,
  );
  assert.equal(sent.date, "2026-12-26");
});
test("moving the start moves an overnight trip with it", () => {
  const plan = {
    ...p,
    date: "2026-12-30",
    returnDate: "2027-01-01",
    returnTime: "12:00",
    overdueDate: "2027-01-01",
    overdueTime: "14:00",
  };
  const moved = withStart(plan, { date: "2027-01-02" });
  assert.equal(moved.returnDate, "2027-01-04");
  assert.equal(moved.overdueDate, "2027-01-04");
});
test("a live trip is upcoming, active or overdue by its times alone", () => {
  const live = { ...p, status: "current" as const };
  assert.equal(tripPhase(live, new Date("2026-09-06T14:00:00Z")), "upcoming");
  assert.equal(tripPhase(live, new Date("2026-09-06T16:00:00Z")), "active");
  assert.equal(tripPhase(live, new Date("2026-09-07T08:00:00Z")), "overdue");
  assert.equal(
    tripPhase(
      { ...live, status: "completed" },
      new Date("2026-09-07T08:00:00Z"),
    ),
    "past",
  );
  // An unsent plan can't be overdue: nobody is waiting on it.
  assert.equal(
    tripPhase({ ...live, status: "draft" }, new Date("2026-09-09T08:00:00Z")),
    "past",
  );
  const later = {
    ...live,
    id: "later",
    date: "2026-10-01",
    returnDate: "2026-10-01",
    overdueDate: "2026-10-02",
  };
  assert.equal(
    nextLiveTrip([later, live], new Date("2026-09-07T08:00:00Z"))?.id,
    live.id,
  );
});
test("details are remembered once and never overwritten or mixed", () => {
  const plan = {
    ...p,
    trustedContactName: "Sam",
    trustedContactPhone: "1",
    vehicle: "Blue Subaru",
    plate: "WA 1",
  };
  const first = rememberDetails(emptyProfile, plan);
  assert.equal(first.defaultTrustedContactName, "Sam");
  assert.equal(first.vehicle, "Blue Subaru");
  const second = rememberDetails(
    { ...first, defaultTrustedContactPhone: "", plate: "" },
    {
      ...plan,
      trustedContactName: "Alex",
      trustedContactPhone: "2",
      vehicle: "Red Ford",
      plate: "WA 2",
    },
  );
  assert.equal(second.defaultTrustedContactName, "Sam");
  assert.equal(second.defaultTrustedContactPhone, "");
  assert.equal(second.plate, "");
});
test("dates and times read the way people write them", () => {
  assert.equal(formatWhen("2026-12-26", "16:00"), "Sat, Dec 26, 4:00 PM");
  assert.equal(formatWhen("2026-12-26", "00:05"), "Sat, Dec 26, 12:05 AM");
  assert.equal(formatWhen("2026-12-26", ""), "Sat, Dec 26");
});
test("PDF output escapes user input", () => {
  const html = planHTML({ ...p, title: '<script>alert("test")</script>' });
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;"));
});
test("overdue state uses saved time zone and requires a current plan", () => {
  const q = { ...p, status: "current" as const, remind: true };
  assert.equal(isOverdue(q, new Date("2026-09-07T07:59:00Z")), false);
  assert.equal(isOverdue(q, new Date("2026-09-07T08:00:00Z")), true);
  assert.equal(
    isOverdue({ ...q, status: "completed" }, new Date("2026-09-08T08:00:00Z")),
    false,
  );
});
test("versioned storage round trips without losing plan details", () => {
  const s = {
    ...initialData,
    plans: [p],
    checks: ["ess-1"],
    format: "UTM" as const,
  };
  assert.deepEqual(parseStoredData(JSON.stringify(s)), s);
});
test("versioned storage supports dual vehicles in profile and migrates legacy profile", () => {
  const withDualCars = {
    ...initialData,
    profile: {
      ...initialData.profile,
      vehicle: "Silver Subaru Outback",
      plate: "WA ABC123",
      vehicle2: "Blue Rivian R1S",
      plate2: "WA XYZ789",
    },
  };
  assert.deepEqual(parseStoredData(JSON.stringify(withDualCars)), withDualCars);

  // Legacy profile with only vehicle and plate (no vehicle2 or plate2)
  const legacyProfile = {
    travelerName: "Hiker",
    defaultTrustedContactName: "Jane",
    travelerPhone: "206 555 0100",
    defaultTrustedContactPhone: "999",
    vehicle: "Silver Subaru Outback",
    plate: "WA ABC123",
    medical: "None",
    comms: ["Phone"],
  };
  const legacyRaw = JSON.stringify({
    ...initialData,
    profile: legacyProfile,
  });
  const parsed = parseStoredData(legacyRaw);
  assert.equal(parsed.profile.vehicle, "Silver Subaru Outback");
  assert.equal(parsed.profile.plate, "WA ABC123");
  assert.equal(parsed.profile.vehicle2, "");
  assert.equal(parsed.profile.plate2, "");
});
test("damaged or unknown storage is rejected instead of silently reset", () => {
  for (const raw of [
    "invalid",
    "{}",
    JSON.stringify({ ...initialData, version: 4 }),
    JSON.stringify({ ...initialData, plans: [{}] }),
    JSON.stringify({ ...initialData, plans: [{ ...p, timeZone: "bad-zone" }] }),
  ])
    assert.throws(() => parseStoredData(raw));
});
test("safe return notification draft includes destination and safe confirmation", () => {
  const draft = buildSafeReturnDraft(p);
  assert.match(draft, /Granite Mountain/);
  assert.match(draft, /back safe/);
  assert.match(draft, /reply so I know/);
  assert.doesNotMatch(draft, /plan is complete|Sent via/);
});
test("addDays correctly increments dates", () => {
  assert.equal(addDays("2026-09-13", 1), "2026-09-14");
  assert.equal(addDays("2026-09-30", 1), "2026-10-01");
  assert.equal(addDays("2026-12-31", 2), "2027-01-02");
});
test("suggestOverdue with custom hours calculates correct deadline", () => {
  assert.deepEqual(suggestOverdue("2026-09-13", "14:00", 3), {
    overdueDate: "2026-09-13",
    overdueTime: "17:00",
  });
  assert.deepEqual(suggestOverdue("2026-09-13", "22:00", 4), {
    overdueDate: "2026-09-14",
    overdueTime: "02:00",
  });
});
test("date shortcuts use the trip zone and rounding carries midnight and year end", () => {
  const instant = new Date("2026-10-15T06:58:00Z");
  assert.deepEqual(dateTimeInZone("America/Los_Angeles", instant), {
    date: "2026-10-14",
    time: "23:58",
  });
  assert.deepEqual(roundedDateTimeInZone("America/Los_Angeles", instant), {
    date: "2026-10-15",
    time: "00:00",
  });
  assert.deepEqual(roundedDateTimeInZone("America/New_York", instant), {
    date: "2026-10-15",
    time: "03:00",
  });
  assert.deepEqual(
    roundedDateTimeInZone(
      "America/Los_Angeles",
      new Date("2027-01-01T07:58:30Z"),
    ),
    { date: "2027-01-01", time: "00:00" },
  );
  assert.equal(dateTimeInZone("invalid"), null);
});
test("rounded shortcuts cross DST using the real instant instead of invented wall time", () => {
  assert.deepEqual(
    roundedDateTimeInZone(
      "America/Los_Angeles",
      new Date("2026-03-08T09:58:00Z"),
    ),
    { date: "2026-03-08", time: "03:00" },
  );
  const repeated = roundedDateTimeInZone(
    "America/Los_Angeles",
    new Date("2026-11-01T08:58:00Z"),
  )!;
  assert.deepEqual(repeated, { date: "2026-11-01", time: "01:00" });
  assert.equal(
    parseDateTimeInTimeZone(
      repeated.date,
      repeated.time,
      "America/Los_Angeles",
    ),
    null,
  );
});

test("parseDateTimeInTimeZone correctly parses PDT, PST, and EDT without timezone corruption", () => {
  const pdt = parseDateTimeInTimeZone(
    "2026-07-15",
    "14:30",
    "America/Los_Angeles",
  );
  assert.ok(pdt);
  assert.equal(pdt.toISOString(), "2026-07-15T21:30:00.000Z");

  const pst = parseDateTimeInTimeZone(
    "2026-01-15",
    "14:30",
    "America/Los_Angeles",
  );
  assert.ok(pst);
  assert.equal(pst.toISOString(), "2026-01-15T22:30:00.000Z");

  const edt = parseDateTimeInTimeZone(
    "2026-07-15",
    "14:30",
    "America/New_York",
  );
  assert.ok(edt);
  assert.equal(edt.toISOString(), "2026-07-15T18:30:00.000Z");

  assert.equal(
    parseDateTimeInTimeZone("invalid", "14:30", "America/Los_Angeles"),
    null,
  );
  assert.equal(
    parseDateTimeInTimeZone("2026-07-15", "25:30", "America/Los_Angeles"),
    null,
  );
});

test("activateTrip needs a contact and leaves other live trips alone", () => {
  const planA = {
    ...p,
    id: "plan-a",
    status: "current" as const,
    title: "Plan A",
  };
  const planB = {
    ...p,
    id: "plan-b",
    status: "draft" as const,
    title: "Plan B",
    trustedContactName: "Alice",
    trustedContactPhone: "206 555 1234",
  };
  const planC = {
    ...p,
    id: "plan-c",
    status: "draft" as const,
    title: "Plan C",
    trustedContactName: "",
    trustedContactPhone: "",
  };

  // Attempt to activate planC without trusted contact fails
  const resC = activateTrip("plan-c", [planA, planB, planC]);
  assert.equal(resC.ok, false);
  if (!resC.ok) {
    assert.ok(resC.errors.some((e) => e.includes("who we should text")));
  }

  // Activating planB succeeds and demotes planA to draft
  const resB = activateTrip("plan-b", [planA, planB, planC]);
  assert.equal(resB.ok, true);
  if (resB.ok) {
    assert.equal(resB.plan.status, "current");
    const updatedA = resB.plans.find((x) => x.id === "plan-a");
    assert.equal(updatedA?.status, "current");
    const updatedB = resB.plans.find((x) => x.id === "plan-b");
    assert.equal(updatedB?.status, "current");
  }
});

test("completeTrip marks plan as completed locally and increments revision", () => {
  const plan = {
    ...p,
    id: "plan-active",
    status: "current" as const,
    revision: 1,
  };
  const res = completeTrip("plan-active", [plan]);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.plan.status, "completed");
    assert.equal(res.plan.revision, 2);
    assert.equal(res.plans[0].status, "completed");
  }
});

test("using a plan again starts a fresh, unsent draft for today", () => {
  const original = {
    ...p,
    id: "original-id",
    status: "current" as const,
    revision: 5,
    sharedRevision: 5,
    remind: true,
  };
  const res = duplicateTrip("original-id", [original]);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.notEqual(res.plan.id, "original-id");
    assert.equal(res.plan.status, "draft");
    assert.equal(res.plan.revision, 1);
    assert.equal(res.plan.remind, true);
    assert.equal(res.plan.title, original.title);
    assert.equal(res.plan.sharedRevision, undefined);
    assert.equal(res.plan.date, localDate(new Date(), original.timeZone));
    assert.equal(res.plan.returnDate, res.plan.date);
    assert.equal(res.plan.overdueDate, addDays(res.plan.date, 1));
    assert.equal(res.plans.length, 2);
  }
});

test("saveCurrentTrip validates and allows several live trips", () => {
  const existingCurrent = {
    ...p,
    id: "p1",
    status: "current" as const,
    title: "Trip 1",
  };
  const invalidCandidate = {
    ...p,
    id: "p2",
    title: "",
    trailhead: "",
    trustedContactName: "Bob",
    trustedContactPhone: "555-1234",
  };
  const resInvalid = saveCurrentTrip(invalidCandidate, [existingCurrent]);
  assert.equal(resInvalid.ok, false);

  const validCandidate = {
    ...p,
    id: "p2",
    title: "Trip 2",
    trustedContactName: "Bob",
    trustedContactPhone: "555-1234",
  };
  const resValid = saveCurrentTrip(validCandidate, [existingCurrent]);
  assert.equal(resValid.ok, true);
  if (resValid.ok) {
    assert.equal(resValid.plan.status, "current");
    const other = resValid.plans.find((x) => x.id === "p1");
    assert.equal(other?.status, "current");
  }
});

test("saveTripDraft updates plan and increments revision", () => {
  const original = {
    ...p,
    id: "p-draft",
    status: "draft" as const,
    revision: 2,
    title: "Draft 1",
  };
  const updated = { ...original, title: "Draft 1 Updated" };
  const res = saveTripDraft(updated, [original]);
  assert.equal(res.plan.title, "Draft 1 Updated");
  assert.equal(res.plan.revision, 3);
  assert.equal(res.plan.status, "draft");
});

test("completed plan edits survive saving with status and revision intact", () => {
  const old = { ...p, status: "completed" as const, revision: 7 };
  const result = saveTrip(
    { ...old, title: "Edited completed trip", route: "Edited route" },
    [old],
  );
  assert.ok(result.ok);
  if (!result.ok) return;
  assert.equal(result.plan.title, "Edited completed trip");
  assert.equal(result.plan.route, "Edited route");
  assert.equal(result.plan.status, "completed");
  assert.equal(result.plan.revision, 8);
});
test("overdue status does not require opting into notifications", () => {
  assert.equal(
    isOverdue(
      { ...p, status: "current", remind: false },
      new Date("2026-09-08T00:00Z"),
    ),
    true,
  );
});
test("DST gaps and repeated times are rejected instead of silently choosing an instant", () => {
  assert.equal(
    parseDateTimeInTimeZone("2027-03-14", "02:30", "America/Los_Angeles"),
    null,
  );
  assert.equal(
    parseDateTimeInTimeZone("2026-11-01", "01:30", "America/Los_Angeles"),
    null,
  );
  assert.equal(
    parseDateTimeInTimeZone(
      "2027-03-14",
      "03:30",
      "America/Los_Angeles",
    )?.toISOString(),
    "2027-03-14T10:30:00.000Z",
  );
  assert.ok(
    validatePlan({ ...p, date: "2027-03-14", startTime: "02:30" }).some((e) =>
      e.includes("clocks change"),
    ),
  );
});
test("legacy essentials preserve meaning when the list changes", () => {
  const parsed = parseStoredData(
    JSON.stringify({
      ...initialData,
      checklist: {
        ...initialData.checklist,
        checks: ["ess-5", "ess-1", "food"],
      },
    }),
  );
  assert.deepEqual(parsed.checklist.checks, [
    "communication",
    "essential:Navigation",
    "essential:Food",
  ]);
});

test("relative overdue suggestions add elapsed hours across DST changes", () => {
  assert.deepEqual(
    suggestOverdue("2027-03-14", "01:30", 2, "America/Los_Angeles"),
    { overdueDate: "2027-03-14", overdueTime: "04:30" },
  );
  assert.deepEqual(
    suggestOverdue("2026-11-01", "00:30", 3, "America/Los_Angeles"),
    { overdueDate: "2026-11-01", overdueTime: "02:30" },
  );
});

test("invalid time zones are rejected by validatePlan and saveTrip and sanitized by saveTripDraft", () => {
  assert.equal(isValidTimeZone("America/Los_Angeles"), true);
  assert.equal(isValidTimeZone("America/Phoenix"), true);
  assert.equal(isValidTimeZone(""), false);
  assert.equal(isValidTimeZone("America/Seattle"), false);

  const badZonePlan = { ...p, timeZone: "America/Seattle", startTime: "" };
  const issues = validatePlan(badZonePlan);
  assert.ok(issues.some((e) => e.includes("valid time zone")));

  const draftRes = saveTrip(
    { ...p, status: "draft", timeZone: "bad-zone" },
    [],
  );
  assert.equal(draftRes.ok, false);

  const completedRes = saveTrip(
    { ...p, status: "completed", timeZone: "bad-zone" },
    [],
  );
  assert.equal(completedRes.ok, false);

  const directDraft = saveTripDraft({ ...p, timeZone: "bad-zone" }, [p]);
  assert.equal(directDraft.plan.timeZone, "America/Los_Angeles");
  assert.doesNotThrow(() =>
    parseStoredData(
      JSON.stringify({ ...initialData, plans: directDraft.plans }),
    ),
  );
});

test("single-digit 24-hour times normalize and validate cleanly", () => {
  assert.equal(normalizeTimeInput("8:05"), "08:05");
  assert.equal(normalizeTimeInput(" 9:30 "), "09:30");
  assert.deepEqual(validatePlan({ ...p, startTime: "8:00" }), []);
  const saved = saveTripDraft({ ...p, startTime: "7:15" }, []);
  assert.equal(saved.plan.startTime, "07:15");
  assert.equal(
    localDate(new Date("2026-10-15T06:58:00Z"), "America/Los_Angeles"),
    "2026-10-14",
  );
  assert.equal(
    localDate(new Date("2026-10-15T06:58:00Z"), "America/New_York"),
    "2026-10-15",
  );
});

test("legacy positional add-on and phone checklist keys migrate to stable semantic IDs", () => {
  const parsed = parseStoredData(
    JSON.stringify({
      ...initialData,
      checklist: {
        ...initialData.checklist,
        checks: ["overnight-0", "winter-0", "phone-1"],
      },
    }),
  );
  assert.deepEqual(parsed.checklist.checks, [
    "addon:overnight:Sleep system for expected conditions",
    "addon:winter:Traction — microspikes or crampons",
    "phone:Portable battery pack carried",
  ]);
});
