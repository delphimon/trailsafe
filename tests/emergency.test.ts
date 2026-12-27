import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildEmergencyDraft,
  performEmergencyAction,
  smsOutcomeMessage,
} from "../src/lib/emergency";
import library from "../src/content/library.json";
test("emergency actions invoke only the requested inert handler", async () => {
  const recorded: string[] = [];
  const handlers = {
    call: async () => {
      recorded.push("call");
    },
    text: async () => {
      recorded.push("text");
    },
  };
  await performEmergencyAction("call", handlers);
  assert.deepEqual(recorded, ["call"]);
  await performEmergencyAction("text", handlers);
  assert.deepEqual(recorded, ["call", "text"]);
});
const now = Date.parse("2026-12-26T20:00:00Z");
const fix = {
  latitude: 47.42537,
  longitude: -121.41382,
  accuracy: 8,
  timestamp: now - 5000,
};
test("the 911 text leads with location and need, and fits one basic SMS", () => {
  const text = buildEmergencyDraft(
    fix,
    "Can’t continue / stranded",
    "206 555 0100",
    "here",
    now,
  );
  assert.equal(
    text,
    "Emergency at 47.42537, -121.41382 (within 26 ft).\nCan't continue / stranded. Need search and rescue.\nCall back: 206 555 0100",
  );
  assert.ok(text.length <= 160, `${text.length} characters`);
  assert.doesNotMatch(text, /\[/); // nothing left to fill in
});
test("every situation the app offers stays plain ASCII so the text isn't split", () => {
  for (const [id, article] of Object.entries(library.ARTICLES)) {
    if (!id.startsWith("g-")) continue;
    const text = buildEmergencyDraft(fix, article.title, "", "here", now);
    assert.match(text, /^[\x20-\x7e\n]*$/, id);
    assert.ok(text.length <= 160, id);
  }
});
test("old, vague and simulated fixes say so", () => {
  assert.match(
    buildEmergencyDraft(
      { ...fix, timestamp: now - 600000 },
      "",
      "",
      "here",
      now,
    ),
    /within 26 ft, 10 min old/,
  );
  assert.match(
    buildEmergencyDraft({ ...fix, accuracy: null }, "", "", "here", now),
    /accuracy unknown/,
  );
  assert.match(
    buildEmergencyDraft({ ...fix, mocked: true }, "", "", "here", now),
    /SIMULATED/,
  );
});
test("missing GPS is explicit and never invents a position", () => {
  const text = buildEmergencyDraft(null, "Lost");
  assert.match(text, /GPS location is not available/);
  assert.match(text, /\[trail or trailhead\]/);
});
test("missing and overdue drafts never use the caller's GPS, even when asked to", () => {
  for (const situation of ["Overdue Person", "Party Member Missing"])
    for (const kind of ["here", "elsewhere"] as const) {
      const text = buildEmergencyDraft(fix, situation, "", kind, now);
      assert.match(text, /Missing or overdue hiker\. Last known location/);
      assert.ok(!text.includes("47.42537"));
    }
});
test("someone elsewhere omits caller GPS for any other situation", () => {
  assert.match(
    buildEmergencyDraft(fix, "Injured", "", "here", now),
    /47\.42537/,
  );
  const elsewhere = buildEmergencyDraft(fix, "Injured", "", "elsewhere", now);
  assert.doesNotMatch(elsewhere, /47\.42537/);
  assert.match(elsewhere, /Last known location/);
});
test("all bundled article targets resolve; no prototype placeholder topic exposed", () => {
  for (const topic of library.GUIDE_TOPICS) {
    assert.notEqual(topic.kind, "soon");
    assert.ok(
      topic.target === "g-missing-split" ||
        Object.hasOwn(library.ARTICLES, topic.target),
      topic.target,
    );
  }
  for (const article of Object.values(library.ARTICLES)) {
    assert.ok(article.blocks.length);
    for (const source of article.sources) assert.ok(source.trim());
    assert.ok(!Object.hasOwn(article, "reviewStatus"));
  }
});

test("bundled content cites sources without implying sponsorship or endorsement", () => {
  const text = JSON.stringify(library);
  // Cited organizations (e.g. KCSAR) are fine as sources; the app must not
  // claim to be their product, voice their volunteers, or carry their review.
  assert.doesNotMatch(text, /KCESAR volunteers|official (KCESAR|KCSAR)/i);
  assert.doesNotMatch(
    text,
    /review pending|reviewed by|endorsed by|sponsored by/i,
  );
});

test("unknown SMS outcome never claims success or failure", () => {
  assert.match(smsOutcomeMessage("unknown"), /cannot verify sending/);
  assert.doesNotMatch(smsOutcomeMessage("unknown"), /not sent/);
  assert.match(smsOutcomeMessage("cancelled"), /cancelled/);
  assert.match(smsOutcomeMessage("sent"), /cannot verify delivery/);
});
