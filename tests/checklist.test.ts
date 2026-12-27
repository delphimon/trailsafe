import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checklistIsFromEarlierTrip,
  toggleChecklist,
} from "../src/lib/checklist";
import library from "../src/content/library.json";
import { initialData } from "../src/lib/persistence";
import { newPlan } from "../src/lib/plans";
const current = {
  ...newPlan(),
  id: "current-trip",
  status: "current" as const,
};
test("first check attaches empty progress to the latest current trip", () => {
  const result = toggleChecklist(
    { ...initialData, plans: [current] },
    "essential:Water",
    100,
  );
  assert.equal(result.planId, current.id);
  assert.equal(result.startedAt, 100);
  assert.equal(result.updatedAt, 100);
  assert.deepEqual(result.checks, ["essential:Water"]);
});
test("existing older progress keeps its identity until cleared", () => {
  const checklist = {
    checks: ["essential:Water"],
    planId: "old-trip",
    startedAt: 1,
    updatedAt: 2,
  };
  const result = toggleChecklist(
    { ...initialData, plans: [current], checklist },
    "essential:Food",
    100,
  );
  assert.equal(result.planId, "old-trip");
  assert.equal(result.startedAt, 1);
  const empty = toggleChecklist(
    { ...initialData, plans: [current], checklist },
    "essential:Water",
    100,
  );
  assert.deepEqual(empty.checks, []);
  assert.equal(
    toggleChecklist(
      { ...initialData, plans: [current], checklist: empty },
      "essential:Water",
      101,
    ).planId,
    current.id,
  );
});
test("empty progress without a current trip never retains a previous trip association", () => {
  const result = toggleChecklist(
    {
      ...initialData,
      checklist: { ...initialData.checklist, planId: "old-trip" },
    },
    "essential:Water",
    100,
  );
  assert.equal(result.planId, undefined);
});

test("packing before writing a plan never looks like an earlier trip", () => {
  const now = Date.now();
  const packed = {
    ...initialData,
    checklist: { checks: ["essential:Water"], startedAt: now, updatedAt: now },
  };
  assert.equal(checklistIsFromEarlierTrip(packed, now), false);
  assert.equal(
    checklistIsFromEarlierTrip({ ...packed, plans: [current] }, now),
    false,
  );
  // The next tick links the list to that trip, and finishing it makes the list an old one.
  const linked = toggleChecklist(
    { ...packed, plans: [current] },
    "essential:Food",
    now,
  );
  assert.equal(linked.planId, current.id);
  const done = { ...current, status: "completed" as const };
  assert.equal(
    checklistIsFromEarlierTrip(
      { ...packed, checklist: linked, plans: [done] },
      now,
    ),
    true,
  );
});
test("untouched progress counts as old after a week; an empty list never does", () => {
  const now = Date.now();
  const checklist = {
    checks: ["essential:Water"],
    startedAt: 0,
    updatedAt: now - 8 * 86400000,
  };
  assert.equal(
    checklistIsFromEarlierTrip({ ...initialData, checklist }, now),
    true,
  );
  assert.equal(
    checklistIsFromEarlierTrip(
      { ...initialData, checklist: { ...checklist, checks: [] } },
      now,
    ),
    false,
  );
});
test("renamed checklist items keep the saved IDs of earlier versions", () => {
  const ids = (items: { id: string }[]) => items.map((i) => i.id);
  assert.deepEqual(ids(library.ESSENTIALS), [
    "Water",
    "Navigation",
    "Insulation",
    "Headlamp",
    "Fire starter",
    "Food",
    "Repair kit",
    "Sun protection",
    "Emergency shelter",
    "First aid",
  ]);
  for (const id of [
    "Sleep system for expected conditions",
    "Extra food",
    "Water treatment",
    "Any overnight medications",
  ])
    assert.ok(ids(library.ADD_ONS.overnight.items).includes(id), id);
  for (const id of [
    "Traction — microspikes or crampons",
    "Insulating layers",
    "Waterproof outer layers",
    "Emergency shelter",
    "Winter-capable communication",
    "Avalanche gear — only in avalanche terrain, and only with training",
  ])
    assert.ok(ids(library.ADD_ONS.winter.items).includes(id), id);
});
test("every packing item explains what counts, how much and a common mistake", () => {
  for (const item of [
    ...library.ESSENTIALS,
    ...library.ADD_ONS.overnight.items,
    ...library.ADD_ONS.winter.items,
  ])
    for (const key of ["name", "short", "counts", "amount", "mistake"] as const)
      assert.ok(item[key].trim(), `${item.id}: ${key}`);
});
test("the Ten Essentials guide uses the checklist's names", () => {
  const list = library.ARTICLES["ten-essentials"].blocks.find(
    (b) => b.type === "list",
  );
  assert.deepEqual(
    list?.items?.map((text) => text.split(".")[0]),
    library.ESSENTIALS.map((e) => e.name),
  );
});
