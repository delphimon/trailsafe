const { chromium } = require("@playwright/test");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.TRAILSAFE_BROWSER,
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      geolocation: { latitude: 47.42537, longitude: -121.41382, accuracy: 8 },
      permissions: ["geolocation"],
    });
    const page = await context.newPage();
    const shot = (name) =>
      page.screenshot({
        path: `docs/screenshots/${name}.png`,
        animations: "disabled",
      });
    const button = (name) => page.getByRole("button", { name, exact: true });
    await page.goto(process.env.TRAILSAFE_TEST_URL || "http://127.0.0.1:8082");
    await page.getByRole("checkbox", { name: "Water", exact: true }).waitFor();
    await page.evaluate(() =>
      Promise.all(
        [
          "BarlowCondensed_600SemiBold",
          "PublicSans_400Regular",
          "PublicSans_700Bold",
        ].map((f) => document.fonts.load(`16px ${f}`)),
      ),
    );
    await shot("home");
    await page.getByRole("tab", { name: "Help", exact: true }).click();
    await page.getByTestId("coordinates").waitFor();
    await shot("emergency-dd");
    await button("Change coordinate format").click();
    await shot("coordinate-formats");
    await button("DDM").click();
    await shot("emergency-ddm");
    await button("UTM").click();
    await shot("emergency-utm");
    await page.getByRole("tab", { name: "Plan", exact: true }).click();
    await button("New Trip Plan").click();
    await shot("plan-new");
    console.log(
      "Captured the checklist, Help formats and new plan using simulated GPS.",
    );
  } finally {
    await browser.close();
  }
})();
