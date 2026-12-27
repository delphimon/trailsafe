import { test } from "node:test";
import assert from "node:assert/strict";
import { createAutoUpdater, holdUpdates } from "../src/lib/auto-update";
import { newPlan, type TripPlan } from "../src/lib/plans";

const HOUR = 60 * 60 * 1000;
const trip = (changes: Partial<TripPlan> = {}): TripPlan => ({
  ...newPlan(),
  status: "current",
  timeZone: "America/Los_Angeles",
  date: "2026-07-10",
  startTime: "08:00",
  returnDate: "2026-07-10",
  overdueDate: "2026-07-10",
  overdueTime: "20:00",
  ...changes,
});

test("updates wait while a trip is under way or recently overdue", () => {
  const at = (iso: string) => new Date(iso);
  assert.equal(holdUpdates([], at("2026-07-10T12:00:00-07:00")), false);
  assert.equal(holdUpdates([trip()], at("2026-07-09T12:00:00-07:00")), false);
  assert.equal(holdUpdates([trip()], at("2026-07-10T12:00:00-07:00")), true);
  assert.equal(holdUpdates([trip()], at("2026-07-12T12:00:00-07:00")), true);
  // Forgotten, never marked finished.
  assert.equal(holdUpdates([trip()], at("2026-07-14T12:00:00-07:00")), false);
  assert.equal(
    holdUpdates(
      [trip({ status: "completed" })],
      at("2026-07-10T12:00:00-07:00"),
    ),
    false,
  );
});

test("an available update downloads, then checks wait an hour", async () => {
  let time = 0,
    checks = 0,
    downloads = 0;
  const run = createAutoUpdater({
    check: async () => ++checks === 1,
    download: async () => ++downloads,
    now: () => time,
  });
  await run(false);
  assert.deepEqual([checks, downloads], [1, 1]);
  time = HOUR - 1;
  await run(false);
  assert.equal(checks, 1);
  time = HOUR;
  await run(false);
  assert.deepEqual([checks, downloads], [2, 1]);
});

test("no network is quiet and is retried the next time the app opens", async () => {
  let online = false,
    downloads = 0;
  const run = createAutoUpdater({
    check: async () => {
      if (!online) throw new Error("The Internet connection appears offline.");
      return true;
    },
    download: async () => ++downloads,
    now: () => 0,
  });
  await run(false);
  assert.equal(downloads, 0);
  online = true;
  await run(false);
  assert.equal(downloads, 1);
});

test("nothing is checked during a trip, and a slow check is not repeated", async () => {
  let checks = 0;
  let finish!: (available: boolean) => void;
  const run = createAutoUpdater({
    check: () => {
      checks++;
      return new Promise<boolean>((resolve) => (finish = resolve));
    },
    download: async () => {},
  });
  await run(true);
  assert.equal(checks, 0);
  const slow = run(false);
  await run(false);
  assert.equal(checks, 1);
  finish(false);
  await slow;
});
