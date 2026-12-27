import { newPlan } from "../../src/lib/plans";
import { initialData } from "../../src/lib/persistence";
import { test, expect, type Page } from "@playwright/test";

declare global {
  interface Window {
    locationWatches: number;
    locationClears: number;
    sharedText: string;
    copiedText: string;
    externalCalls: string[];
  }
}
async function setupLocation(
  page: Page,
  options: {
    denied?: boolean;
    prompt?: boolean;
    slow?: number;
    stale?: boolean;
    accuracy?: number;
    lat?: number;
    lon?: number;
  } = {},
) {
  await page.addInitScript((opts) => {
    window.locationWatches = 0;
    window.locationClears = 0;
    window.sharedText = "";
    window.copiedText = "";
    window.externalCalls = [];
    const position = {
      coords: {
        latitude: opts.lat ?? 47.42537,
        longitude: opts.lon ?? -121.41382,
        accuracy: opts.accuracy ?? 8,
        altitude: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now() - (opts.stale ? 180000 : 0),
    };
    Object.defineProperty(navigator, "permissions", {
      configurable: true,
      value: {
        query: async () => ({
          state: opts.denied
            ? "denied"
            : opts.prompt && !window.locationWatches
              ? "prompt"
              : "granted",
          addEventListener() {},
          removeEventListener() {},
        }),
      },
    });
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (success: (p: unknown) => void) =>
          success(position),
        watchPosition: (success: (p: unknown) => void) => {
          window.locationWatches++;
          setTimeout(() => success(position), opts.slow ?? 20);
          return 17;
        },
        clearWatch: () => {
          window.locationClears++;
        },
      },
    });
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async (data: { text?: string }) => {
        window.sharedText = data.text || "";
      },
    });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          window.copiedText = text;
        },
      },
    });
    window.open = ((url: string) => {
      window.externalCalls.push(String(url));
      return null;
    }) as typeof window.open;
  }, options);
}
async function ready(page: Page) {
  await page.getByRole("tab", { name: "Prepare", exact: true }).waitFor();
  await expect
    .poll(() =>
      page.evaluate(() => document.fonts.check("16px PublicSans_400Regular")),
    )
    .toBe(true);
}

// Plans use the device time zone, so pin it for machines elsewhere.
test.use({ timezoneId: "America/Los_Angeles" });

test("browser preview blocks background telemetry requests while bundled fonts load", async ({
  page,
}) => {
  await setupLocation(page);
  let sent = 0;
  await page.route("**/telemetry-probe", async (route) => {
    sent++;
    await route.fulfill({ status: 204 });
  });
  await page.goto("/");
  await ready(page);
  const result = await page.evaluate(async () => {
    const violation = new Promise<string>((resolve) => {
      document.addEventListener(
        "securitypolicyviolation",
        (event) => resolve(event.effectiveDirective),
        { once: true },
      );
    });
    const rejected = await fetch("/telemetry-probe").then(
      () => false,
      () => true,
    );
    return { rejected, directive: await violation };
  });
  expect(result).toEqual({ rejected: true, directive: "connect-src" });
  expect(sent).toBe(0);
});

test("the app opens on the checklist and Help shows coordinates on its own", async ({
  page,
}) => {
  await setupLocation(page);
  await page.goto("/");
  await ready(page);
  await expect(
    page.getByRole("heading", { name: "Prepare", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("tab", { name: "Prepare", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await page.screenshot({ path: "test-results/screenshots/home.png" });
  expect(await page.evaluate(() => window.locationWatches)).toBe(0);
  await page.getByRole("tab", { name: "Help", exact: true }).click();
  await expect(page.getByTestId("coordinates")).toContainText("47.42537° N");
  await expect(page.getByText(/Accurate to about 30 ft/)).toBeVisible();
  // One format until someone asks for another.
  await expect(
    page.getByRole("button", { name: "UTM", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Change coordinate format", exact: true })
    .click();
  await page.getByRole("button", { name: "DDM", exact: true }).click();
  await expect(page.getByTestId("coordinates")).toContainText("47° 25.522′ N");
  await page.getByRole("button", { name: "UTM", exact: true }).click();
  await expect(page.getByTestId("coordinates")).toContainText("10T");
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.copiedText))
    .toContain("UTM, WGS84");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.sharedText))
    .toContain("Accuracy: ±26 ft");
  await page.screenshot({ path: "test-results/screenshots/emergency-utm.png" });
  await page.reload();
  await expect(page.getByTestId("coordinates")).toContainText("10T");
  await page.getByRole("tab", { name: "Prepare", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.locationClears))
    .toBeGreaterThan(0);
});

test("denied location never blocks emergency actions", async ({ page }) => {
  await setupLocation(page, { denied: true });
  await page.goto("/emergency");
  await ready(page);
  await expect(
    page.getByText("Location permission denied", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "CALL 911", exact: true }),
  ).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Copy", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Share", exact: true }),
  ).toBeDisabled();
  expect(await page.evaluate(() => window.locationWatches)).toBe(0);
});

test("stale and poor accuracy are visible and retained when sharing", async ({
  page,
}) => {
  await setupLocation(page, { stale: true, accuracy: 350 });
  await page.goto("/emergency");
  await ready(page);
  await expect(page.getByText(/STALE LOCATION/)).toBeVisible();
  await expect(page.getByText(/LOW ACCURACY/)).toBeVisible();
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.sharedText))
    .toContain("STALE LOCATION");
});

test("editable emergency drafts distinguish subject location without opening a handoff", async ({
  page,
}) => {
  await setupLocation(page);
  await page.goto("/emergency");
  await ready(page);
  await expect(page.getByRole("button", { name: /Practice/ })).toHaveCount(0);
  await page
    .getByRole("button", {
      name: "Help for someone who isn’t with me",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Emergency message" }),
  ).not.toContainText("47.42537");
  await page
    .getByRole("button", { name: "At my location", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Emergency message" }),
  ).toContainText("47.42537");
  await page
    .getByRole("button", { name: "Someone elsewhere", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Emergency message" }),
  ).not.toContainText("47.42537");
  await expect(
    page.getByRole("textbox", { name: "Emergency message" }),
  ).toContainText("Last known location");
  expect(await page.evaluate(() => window.externalCalls)).toEqual([]);
  // Deliberately never click native handoff controls. Inert transports are exercised in unit tests.
});

test("checklist, search, and articles work offline after launch", async ({
  page,
  context,
}) => {
  await setupLocation(page);
  await page.goto("/");
  await ready(page);
  await context.setOffline(true);
  // The opening screen is Prepare, so its tab must not stack a second copy.
  await page.getByRole("tab", { name: "Prepare", exact: true }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.locator('[aria-label="Water"]')).toHaveCount(1);
  await page.getByRole("checkbox", { name: "Water", exact: true }).click();
  await expect(
    page.getByRole("checkbox", { name: "Water", exact: true }),
  ).toBeChecked();
  await page.getByRole("tab", { name: "Guide", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Search safety topics", exact: true })
    .fill("water boil");
  await expect(
    page.getByRole("button", { name: /Water treatment/ }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Search safety topics", exact: true })
    .fill("hypothermia");
  await page.getByRole("button", { name: /Cold & hypothermia/ }).click();
  await expect(
    page.getByText("Watch for changes", { exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Guide", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Search safety topics", exact: true })
    .fill("calling");
  await page.getByRole("button", { name: /Calling for help/ }).click();
  await expect(
    page.getByText("Regional SAR policy (Washington and nearby PNW)", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "In Washington State, search-and-rescue response does not bill rescued persons.",
      { exact: true },
    ),
  ).toBeVisible();
  await context.setOffline(false);
  await page.goto("/prepare");
  await expect(
    page.getByRole("checkbox", { name: "Water", exact: true }),
  ).toBeChecked();
  await page.screenshot({ path: "test-results/screenshots/prepare.png" });
});

const box = (page: Page, name: string) =>
  page.getByRole("textbox", { name, exact: true });
const button = (page: Page, name: string | RegExp) =>
  page.getByRole(
    "button",
    typeof name === "string" ? { name, exact: true } : { name },
  );
const stored = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("trailsafe.local.v1")!));

test("three answers and one button text a plan, then 'I'm back safe' ends it", async ({
  page,
}) => {
  await setupLocation(page);
  await page.clock.setFixedTime(new Date("2026-12-26T18:00:00Z"));
  await page.goto("/plans/new");
  await ready(page);
  // A new hiker sees four boxes, not eighteen.
  await expect(page.locator("input, textarea")).toHaveCount(5);
  await box(page, "Trail or place").fill("Rattlesnake Ledge");
  await page.getByLabel("Day", { exact: true }).fill("2026-12-26");
  await button(page, "8 PM").click();
  await box(page, "Name").fill("Sam");
  await expect(page.getByTestId("check-in-summary")).toContainText(
    "Sat, Dec 26, 10:00 PM",
  );
  await page.screenshot({ path: "test-results/screenshots/plan-new.png" });
  await button(page, "Text plan to Sam").click();
  await expect
    .poll(() => page.evaluate(() => window.sharedText))
    .toMatch(
      /^MY TRIP PLAN\n\nIf you haven't heard from me by Sat, Dec 26, 10:00 PM/,
    );
  await expect(page.getByTestId("plan-preview")).toContainText(
    "Back by: Sat, Dec 26, 8:00 PM",
  );
  await page.screenshot({ path: "test-results/screenshots/plan-sent.png" });
  // Changing the return time moves the check-in time, and only now is it "updated".
  await button(page, "Change plan").click();
  await page.getByLabel("Time", { exact: true }).fill("23:00");
  await expect(page.getByTestId("check-in-summary")).toContainText(
    "Sun, Dec 27, 1:00 AM",
  );
  await button(page, "Text new plan to Sam").click();
  await expect
    .poll(() => page.evaluate(() => window.sharedText))
    .toMatch(/^UPDATED TRIP PLAN/);
  // The trip leads the first screen until it's finished there.
  await page.goto("/");
  await ready(page);
  await expect(
    page.getByText("Rattlesnake Ledge", { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/screenshots/prepare-active.png",
  });
  await button(page, "I’m back safe").click();
  await expect
    .poll(() => page.evaluate(() => window.sharedText))
    .toContain("I'm back safe from Rattlesnake Ledge");
  await expect(button(page, "I’m back safe")).toHaveCount(0);
  const data = await stored(page);
  expect(data.plans[0].status).toBe("completed");
  expect(data.profile.defaultTrustedContactName).toBe("Sam");
  // The next plan already knows Sam.
  await page.goto("/plans/new");
  await expect(box(page, "Name")).toHaveValue("Sam");
});

test("planning for another day shows when you're leaving, and past times aren't offered", async ({
  page,
}) => {
  await setupLocation(page);
  await page.clock.setFixedTime(new Date("2026-12-27T01:00:00Z")); // 5 PM in Washington
  await page.goto("/plans/new");
  await ready(page);
  await expect(button(page, "4 PM")).toHaveCount(0);
  await expect(button(page, "6 PM")).toBeVisible();
  const leaving = page.getByLabel("Leaving day", { exact: true });
  await expect(leaving).toHaveCount(0);
  await button(page, "Tomorrow").click();
  await expect(leaving).toHaveValue("2026-12-27");
  await expect(page.getByLabel("Leaving time", { exact: true })).toHaveValue(
    "08:00",
  );
  await expect(button(page, "4 PM")).toBeVisible();
  // Leaving today instead makes it an overnight, and the choice sticks.
  await leaving.fill("2026-12-26");
  await page.getByLabel("Day", { exact: true }).fill("2026-12-28");
  await expect(leaving).toHaveValue("2026-12-26");
});

test("an incomplete plan explains what's missing in plain words", async ({
  page,
}) => {
  await setupLocation(page);
  await page.goto("/plans/new");
  await ready(page);
  await button(page, "Text plan to your contact").click();
  await expect(page.getByText(/Add where you’re going/)).toBeVisible();
  await expect(page.getByText(/Choose when you’ll be back/)).toBeVisible();
  await expect(page.getByText(/Add who we should text/)).toBeVisible();
  expect(await page.evaluate(() => window.sharedText)).toBe("");
});

test("plans can be saved for later, finished, reused and deleted", async ({
  page,
}) => {
  await setupLocation(page);
  await page.goto("/plans/new");
  await ready(page);
  await box(page, "Trail or place").fill("Mount Si");
  await button(page, "Save for later").click();
  await expect(page.getByTestId("plan-preview")).toContainText("Mount Si");
  await page.goto("/plans");
  await expect(
    page.getByRole("heading", { name: "Not sent yet", exact: true }),
  ).toBeVisible();
  await button(page, "Finish").click();
  await expect(box(page, "Trail or place")).toHaveValue("Mount Si");
  await page.goto("/plans");
  await button(page, "Delete").click();
  await button(page, "Delete plan").click();
  await expect(page.getByText("Mount Si", { exact: true })).toHaveCount(0);
});

test("saved profile survives reload and prefills a new plan with dual vehicle selection", async ({
  page,
}) => {
  await page.goto("/profile");
  await ready(page);
  await page
    .getByRole("textbox", { name: "Your name", exact: true })
    .fill("Test Profile");
  await page
    .getByRole("textbox", { name: "Car 1: Color, make, model", exact: true })
    .fill("Silver Subaru Outback");
  await page
    .getByRole("textbox", {
      name: "Car 1: License plate and state",
      exact: true,
    })
    .fill("WA SUB123");
  await page
    .getByRole("textbox", { name: "Car 2: Color, make, model", exact: true })
    .fill("Blue Rivian R1S");
  await page
    .getByRole("textbox", {
      name: "Car 2: License plate and state",
      exact: true,
    })
    .fill("WA RIV789");

  await page
    .getByRole("button", { name: "Save my details", exact: true })
    .click();
  await expect(
    page.getByText("Saved on this phone", { exact: true }),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Your name", exact: true }),
  ).toHaveValue("Test Profile");
  await expect(
    page.getByRole("textbox", {
      name: "Car 1: Color, make, model",
      exact: true,
    }),
  ).toHaveValue("Silver Subaru Outback");
  await expect(
    page.getByRole("textbox", {
      name: "Car 2: Color, make, model",
      exact: true,
    }),
  ).toHaveValue("Blue Rivian R1S");

  await page.goto("/plans/new");
  await ready(page);
  await button(page, "Add more detail (optional)").click();
  await expect(box(page, "Your name")).toHaveValue("Test Profile");
  const car = box(page, "Car color, make and model");
  const plate = box(page, "License plate and state");
  await expect(car).toHaveValue("Silver Subaru Outback");
  await expect(plate).toHaveValue("WA SUB123");
  await button(page, "Blue Rivian R1S").click();
  await expect(car).toHaveValue("Blue Rivian R1S");
  await expect(plate).toHaveValue("WA RIV789");
  await button(page, "Silver Subaru Outback").click();
  await expect(plate).toHaveValue("WA SUB123");
});

test("small screen has no horizontal overflow and retains all tabs", async ({
  page,
}) => {
  await setupLocation(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/emergency");
  await ready(page);
  await expect(page.getByTestId("coordinates")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await expect(
    page.getByRole("tab", { name: "Help", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/screenshots/emergency-small.png",
  });
});

test("About shows a plain version and a way to send feedback", async ({
  page,
}) => {
  await page.goto("/about");
  await ready(page);
  await expect(page.getByTestId("build-version")).toContainText(
    /TrailSafe \d+\.\d+\.\d+/,
  );
  await expect(button(page, /Send feedback/)).toBeVisible();
  await expect(page.getByText(/OTA|Runtime|Channel|Update ID/)).toHaveCount(0);
});

test("tools put answers above settings and estimates use quick controls", async ({
  page,
}) => {
  await setupLocation(page);
  await page.setViewportSize({ width: 440, height: 956 });
  await page.goto("/tools");
  await ready(page);
  await expect(page.getByTestId("headlamp-result")).not.toContainText(
    "Waiting",
  );
  const box = await page.getByTestId("headlamp-result").boundingBox();
  expect(box!.y + box!.height).toBeLessThan(650);
  await expect(
    page.getByRole("button", { name: "Snoqualmie Pass", exact: true }),
  ).toHaveCount(0);
  await page.screenshot({
    path: "test-results/screenshots/tools-daylight.png",
  });
  await page.getByRole("button", { name: "Compass", exact: true }).click();
  await expect(page.getByTestId("declination-result")).toContainText("E");
  await expect(
    page.getByText(/Magnetic North is .* East of True North/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Hiking", exact: true }).click();
  const first = await page.getByTestId("hiking-result").textContent();
  await page.getByRole("button", { name: "10 mi", exact: true }).click();
  await expect(page.getByTestId("hiking-result")).not.toHaveText(first!);
  const slider = page.getByRole("slider", {
    name: "Total distance",
    exact: true,
  });
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByText("Total distance: 10.5 miles", { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/screenshots/tools-hiking.png" });
  await page.getByRole("button", { name: "More", exact: true }).click();
  await expect(page.getByText(/Use your phone’s Clock timer/)).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: /Start Timer|Whistle Cadence|Strobe|Hazards/,
    }),
  ).toHaveCount(0);
});
test("denied tools location never substitutes a preset", async ({ page }) => {
  await setupLocation(page, { denied: true });
  await page.goto("/tools");
  await ready(page);
  await expect(page.getByText(/Location unavailable/)).toBeVisible();
  await expect(page.getByTestId("headlamp-result")).toContainText("Waiting");
  await page.getByRole("button", { name: /Location: GPS.*Change/ }).click();
  await page
    .getByRole("button", { name: "Snoqualmie Pass", exact: true })
    .click();
  await expect(page.getByTestId("headlamp-result")).not.toContainText(
    "Waiting",
  );
  await expect(page.getByText(/Today · Snoqualmie Pass/)).toBeVisible();
});
test("Text 911 reaches the intercepted system handoff in one click", async ({
  page,
}) => {
  await setupLocation(page);
  await page.goto("/emergency");
  await ready(page);
  await expect(page.getByTestId("coordinates")).toContainText("47.42537");
  await page.getByRole("button", { name: "TEXT 911", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.externalCalls.length))
    .toBe(1);
  const url = await page.evaluate(() => window.externalCalls[0]);
  expect(url).toMatch(/^sms:911/);
  expect(decodeURIComponent(url)).toContain("47.42537");
  expect(decodeURIComponent(url)).toMatch(
    /body=Emergency at 47\.42537, -121\.41382/,
  );
  await expect(
    page.getByRole("textbox", { name: "Emergency message" }),
  ).toHaveCount(0);
});
test("Text 911 waits briefly for a first fix instead of leaving the location out", async ({
  page,
}) => {
  await setupLocation(page, { slow: 1500 });
  await page.goto("/emergency");
  await ready(page);
  await button(page, "TEXT 911").click();
  await expect
    .poll(() => page.evaluate(() => window.externalCalls.length))
    .toBe(1);
  expect(
    decodeURIComponent(await page.evaluate(() => window.externalCalls[0])),
  ).toContain("47.42537");
});
test("Help opens at once over unsaved edits, and Back returns to them", async ({
  page,
}) => {
  await setupLocation(page);
  await page.goto("/plans/new");
  await ready(page);
  await box(page, "Trail or place").fill("Unsaved trip");
  await page.getByRole("tab", { name: "Help", exact: true }).click();
  await expect(button(page, "CALL 911")).toBeVisible();
  await expect(page.getByText("Discard unsaved changes?")).toHaveCount(0);
  await button(page, "Back").click();
  await expect(box(page, "Trail or place")).toHaveValue("Unsaved trip");
});
test("Tools asks before using location", async ({ page }) => {
  await setupLocation(page, { prompt: true });
  await page.goto("/tools");
  await ready(page);
  await expect(button(page, "Use my location")).toBeVisible();
  expect(await page.evaluate(() => window.locationWatches)).toBe(0);
  await button(page, "Use my location").click();
  await expect(page.getByTestId("headlamp-result")).toContainText(/\d|Now/);
});
test("after dark the headlamp answer is now, not a time that has passed", async ({
  page,
}) => {
  await setupLocation(page);
  await page.clock.setFixedTime(new Date("2026-12-27T04:00:00Z")); // 8 PM in Washington
  await page.goto("/tools");
  await ready(page);
  await expect(page.getByTestId("headlamp-result")).toHaveText("Now");
  await expect(page.getByText(/It’s dark. The sun comes up at/)).toBeVisible();
});
test("checklist items explain themselves, and winter and overnight lists are full", async ({
  page,
}) => {
  await setupLocation(page);
  await page.goto("/");
  await ready(page);
  const water = page.getByRole("checkbox", { name: "Water", exact: true });
  const position = await water.boundingBox();
  expect(position!.y).toBeLessThan(330); // the list, not an introduction, fills the first screen
  await button(page, /^About Water/).click();
  await expect(page.getByText("Common mistake", { exact: true })).toBeVisible();
  await expect(page.getByText(/half a liter/)).toBeVisible();
  await expect(water).not.toBeChecked(); // reading about it doesn't tick it
  await page.screenshot({
    path: "test-results/screenshots/checklist-open.png",
  });
  await button(page, "Overnight").click();
  await button(page, "+ Snow or winter").click();
  for (const name of [
    "Tent or shelter",
    "Bear-safe food storage",
    "Traction for your boots",
    "Avalanche forecast checked",
  ])
    await expect(
      page.getByRole("checkbox", { name, exact: true }),
    ).toBeVisible();
});

async function seedPlan(page: Page, status: "current" | "completed") {
  const plan = {
    ...newPlan(),
    id: "review-plan",
    status,
    title: "Original trip",
    travelerName: "Test hiker",
    travelerPhone: "2065550100",
    trustedContactName: "Test contact",
    trustedContactPhone: "2065550199",
    partySize: "1",
    trailhead: "Test trailhead",
    route: "Test route",
    date: "2027-01-01",
    startTime: "08:00",
    returnDate: "2027-01-01",
    returnTime: "16:00",
    overdueDate: "2027-01-01",
    overdueTime: "18:00",
    timeZone: "America/Los_Angeles",
  };
  await page.addInitScript(
    (data) => {
      if (!localStorage.getItem("trailsafe.local.v1"))
        localStorage.setItem("trailsafe.local.v1", JSON.stringify(data));
    },
    { ...initialData, plans: [plan] },
  );
}
test("a finished plan keeps its details and can be reused", async ({
  page,
}) => {
  await setupLocation(page);
  await seedPlan(page, "completed");
  await page.goto("/plans/review-plan");
  await ready(page);
  await button(page, "Use this plan again").click();
  await expect(box(page, "Trail or place")).toHaveValue("Original trip");
  const plans = (await stored(page)).plans;
  expect(plans.map((p: { status: string }) => p.status)).toEqual([
    "completed",
    "draft",
  ]);
});
test("voice-action cancellation returns to a usable plan", async ({ page }) => {
  await setupLocation(page);
  await seedPlan(page, "current");
  await page.goto("/plan/current/complete");
  await ready(page);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByTestId("plan-preview")).toContainText("Original trip");
  expect((await stored(page)).plans[0].status).toBe("current");
});
test("failed voice storage write never announces completion or changes saved status", async ({
  page,
}) => {
  await setupLocation(page);
  await seedPlan(page, "current");
  await page.goto("/plan/current/complete");
  await ready(page);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "trailsafe.local.v1")
        throw new Error("Simulated storage failure");
      return original.call(this, key, value);
    };
  });
  await page
    .getByRole("button", { name: "I’m back safe", exact: true })
    .click();
  await expect(
    page.getByText("Could not finish", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Simulated storage failure", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("trailsafe.local.v1")!).plans[0].status,
    ),
  ).toBe("current");
  await expect(page.getByText(/Trip finished/)).toHaveCount(0);
  expect(await page.evaluate(() => window.sharedText)).toBe("");
});
test("navigation protects unsaved edits", async ({ page }) => {
  await setupLocation(page);
  await page.goto("/plans/new");
  await ready(page);
  await page
    .getByRole("textbox", { name: "Trail or place" })
    .fill("Unsaved trip");
  await page.getByRole("button", { name: "About", exact: true }).click();
  await expect(
    page.getByText("Discard unsaved changes?", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Trail or place" }),
  ).toHaveValue("Unsaved trip");
  await page.getByRole("tab", { name: "Prepare", exact: true }).click();
  await page
    .getByRole("button", { name: "Discard changes", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Prepare", exact: true }),
  ).toBeVisible();
});

test("browser Back protects unsaved plans, and saving bypasses the warning", async ({
  page,
}) => {
  await setupLocation(page);
  await page.goto("/plans");
  await ready(page);
  await page
    .getByRole("button", { name: "New Trip Plan", exact: true })
    .click();
  const title = page.getByRole("textbox", {
    name: "Trail or place",
    exact: true,
  });
  await title.fill("Unsaved route");
  await page.goBack();
  await expect(
    page.getByText("Discard unsaved changes?", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(title).toHaveValue("Unsaved route");
  await page.goBack();
  await page
    .getByRole("button", { name: "Discard changes", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "New Trip Plan", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "New Trip Plan", exact: true })
    .click();
  await title.fill("Saved draft");
  await page
    .getByRole("button", { name: "Save for later", exact: true })
    .click();
  await expect(page.getByTestId("plan-preview")).toContainText("Saved draft");
  await expect(
    page.getByText("Discard unsaved changes?", { exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Change plan", exact: true }).click();
  await expect(title).toBeInViewport();
  await title.fill("New unsaved edit");
  await page.getByRole("tab", { name: "Prepare", exact: true }).click();
  await expect(
    page.getByText("Discard unsaved changes?", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(title).toHaveValue("New unsaved edit");
  await page
    .getByRole("button", { name: "Save for later", exact: true })
    .click();
  await expect(page.getByTestId("plan-preview")).toContainText(
    "New unsaved edit",
  );
});

test("profile edits are protected on tabs and browser Back, with no warning after save", async ({
  page,
}) => {
  await page.goto("/plans");
  await ready(page);
  await page.getByRole("button", { name: /My details/ }).click();
  const name = page.getByRole("textbox", { name: "Your name", exact: true });
  await name.fill("Unsaved profile");
  await page.getByRole("tab", { name: "Prepare", exact: true }).click();
  await page.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(name).toHaveValue("Unsaved profile");
  await page.goBack();
  await page.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(name).toHaveValue("Unsaved profile");
  await page
    .getByRole("button", { name: "Save my details", exact: true })
    .click();
  await expect(
    page.getByText("Saved on this phone", { exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Prepare", exact: true }).click();
  await expect(
    page.getByText("Discard unsaved changes?", { exact: true }),
  ).toHaveCount(0);
  await page.getByRole("tab", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: /My details/ }).click();
  await name.fill("Discard this profile edit");
  await page.getByRole("tab", { name: "Prepare", exact: true }).click();
  await page
    .getByRole("button", { name: "Discard changes", exact: true })
    .click();
  await page.getByRole("tab", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: /My details/ }).click();
  await expect(name).toHaveValue("Unsaved profile");
});

test("Hiking needs no location watcher; Compass starts one and releases it on return", async ({
  page,
}) => {
  await setupLocation(page);
  await page.goto("/tools?tool=hiking");
  await ready(page);
  await expect(page.getByTestId("hiking-result")).toBeVisible();
  expect(await page.evaluate(() => window.locationWatches)).toBe(0);
  await page.getByRole("button", { name: "Compass", exact: true }).click();
  await expect(page.getByTestId("declination-result")).toContainText("E");
  expect(await page.evaluate(() => window.locationWatches)).toBe(1);
  await page.getByRole("button", { name: "Hiking", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.locationClears)).toBe(1);
});

test("Today and Tomorrow follow the trip's own time zone", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-15T06:58:00Z"));
  await page.goto("/plans/new");
  await ready(page);
  const day = page.getByLabel("Day", { exact: true });
  await button(page, "Add more detail (optional)").click();
  await button(page, /^Time zone:/).click();
  await button(page, "Eastern").click();
  await button(page, "Today").click();
  await expect(day).toHaveValue("2026-10-15");
  await button(page, "Tomorrow").click();
  await expect(day).toHaveValue("2026-10-16");
  await button(page, "Pacific").click();
  await button(page, "Today").click();
  await expect(day).toHaveValue("2026-10-14");
  await box(page, "Trip time zone").fill("America/Invalid_Zone");
  await button(page, "Save for later").click();
  await expect(page.getByText(/Choose a valid time zone/)).toBeVisible();
});

test("first packing check for the current trip stays current after reload", async ({
  page,
}) => {
  await seedPlan(page, "current");
  await page.goto("/prepare");
  await ready(page);
  await page.getByRole("checkbox", { name: "Water", exact: true }).click();
  await expect(
    page.getByRole("checkbox", { name: "Water", exact: true }),
  ).toBeChecked();
  await expect(
    page.getByText("Packing for a new trip?", { exact: true }),
  ).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("trailsafe.local.v1")!).checklist
            .planId,
      ),
    )
    .toBe("review-plan");
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Water", exact: true }),
  ).toBeChecked();
  await expect(
    page.getByText("Packing for a new trip?", { exact: true }),
  ).toHaveCount(0);
});

test("five roomy tabs keep About beside every title", async ({ page }) => {
  await setupLocation(page);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  await ready(page);
  await expect(page.getByRole("tab")).toHaveText([
    "Prepare",
    "Plan",
    "Help",
    "Guide",
    "Tools",
  ]);
  for (const [name, title] of [
    ["Plan", "Trip Plans"],
    ["Prepare", "Prepare"],
    ["Help", "Need Help?"],
    ["Guide", "Safety Guide"],
    ["Tools", "Tools"],
  ]) {
    const tab = page.getByRole("tab", { name, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    const about = page.getByRole("button", { name: "About", exact: true });
    const heading = page.getByRole("heading", { name: title, exact: true });
    await expect(heading).toBeVisible();
    const [titleBox, infoBox, tabBox] = await Promise.all([
      heading.boundingBox(),
      about.boundingBox(),
      tab.boundingBox(),
    ]);
    expect(infoBox!.width).toBeGreaterThanOrEqual(44);
    expect(infoBox!.height).toBeGreaterThanOrEqual(44);
    expect(infoBox!.x).toBeGreaterThanOrEqual(titleBox!.x + titleBox!.width);
    expect(tabBox!.width).toBeGreaterThanOrEqual(63);
    expect(tabBox!.height).toBeGreaterThanOrEqual(56);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    await about.click();
    await expect(
      page.getByRole("heading", { name: "About", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(heading).toBeVisible();
  }
});
