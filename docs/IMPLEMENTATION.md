# TrailSafe implementation notes

## Simpler core flows — December 26, 2026

These changes follow the [December 26 release review](RELEASE-REVIEW-2026-12-26.md) and replace the matching October items below.

- The app opens on the packing checklist. The Home page and Home button are gone, and the tabs run Prepare, Plan, Help, Guide, Tools.
- Checklist items explain what counts, how much to bring and a common mistake. The overnight list has nine items and the winter list eight. Earlier ticks are kept.
- A plan needs three answers and one button. The message leads with what the contact should do and when. Only a plan changed after sending is called updated.
- The check-in time follows the return time. A day hike planned for another day shows its leaving time so nobody sends a wrong one.
- Help shows coordinates first. The 911 text fits one basic SMS and waits briefly for a first GPS fix. Help covers satellite texting and opens over unsaved edits.
- Saved plans load without waiting for the notification system.
- Tools asks before using location and answers "Now" after dark.

## October 14, 2026 checkpoint

The application review was implemented with the user's two overrides: remove the water timer entirely, and remove the content-governance capability. Content is reviewed directly in the app before release; citations remain available.

Implemented:

- Following the latest usability feedback, five larger bottom tabs expose Plan (backpack), Prepare (clipboard checklist), Help, Guide and Tools. Home and Info/About are shared title-bar buttons; the existing Home page still exposes current and all trip plans. Plan groups Current/Upcoming/Past; Prepare focuses on essentials and gear.
- Removed consumer Practice Mode. Help Text 911 directly opens the system composer for help at the caller location in one app tap. A separate someone-elsewhere/edit path keeps the subject location explicit and omits reporter GPS. Tests supply inert handlers; native smoke tests never tap transports.
- Replaced cold-risk scoring and exact cooling/temperature claims with concise cold/wet symptom/action guidance.
- Tools now has always-visible Daylight, Compass and Hiking selectors, with the headlamp time and compass answer ahead of expandable settings. Hiking has a prominent duration, native sliders and restored quick choices; water and signaling guidance remain under More. Removed slope classification, audio/beacon modes, roadmap copy and all water countdown code/product presets.
- Corrected the east/west compass wording and mean-obliquity conversion. Solar estimates match independent USNO solstice fixtures within 90 seconds; polar-day/night branches do not invent events. Tools requires explicit location and shows fix warnings.
- Shared durable trip commands: await storage, preserve concurrent changes, save completed edits, then reconcile reminders. Voice cancellation returns to the plan, with no idle spinner.
- Unified SMS outcome wording for cancelled, unknown and reported sent. No outcome implies delivery.
- Reconcile TrailSafe-owned local reminders on launch and saved-plan changes/deletion/reset; permission and failures are visible separately. Overdue status is independent of notification opt-in.
- Save and preview persists before displaying the preview. Active/completed edits preserve status. Native date/time controls and editable trip time zone; DST gaps/repeated hours are rejected. App navigation/back controls protect unsaved edits, with browser unload protection.
- Food is part of the named Ten Essentials, communications an additional item. Legacy checkmarks migrate to stable identifiers without changing meaning.
- Hash actual indexed text/keywords; failed indexing remains retryable. Android dynamic shortcuts are bounded after accounting for static shortcuts. Intent identifiers and phrases are preserved.
- Activated `.github/workflows/ci.yml`; explicit EAS diagnostics channels and matching privacy wording. Launch OTA checks are disabled; manual checks remain available.

Offline scope: local guides, stored plans, checklists and calculations are available without network. GPS availability depends on device/location conditions. Calls/texts need an available communication path. Live resources and maps require separate connectivity/downloads. The browser export is a preview, not an installed offline web app.

Sources used for content corrections:

- https://www.cdc.gov/winter-weather/prevention/index.html
- https://wms.org/magazine/1260/2020hypothermia-CPG/default.aspx
- https://www.cdc.gov/drinking-water/prevention/water-treatment-hiking-camping-traveling.html
- https://www.ncei.noaa.gov/products/magnetic-declination
- https://aa.usno.navy.mil/data/RS_OneDay
- https://www.nps.gov/articles/10essentials.htm

See `VALIDATION.md` for fresh evidence and device limits. The review document describes the original defects and is retained as the implementation rationale. Prototype extraction writes an archival file in `/private/tmp` and does not overwrite app-reviewed content.

Dependency update: Router 58 and the official SDK 58 release graph, with React 19.3 and Expo-pinned RN 0.88.0. Bugsnag’s unsupported Expo wrapper is replaced with its current React Native SDK and channel-gated native setup. See `DEPENDENCIES.md` for compatibility pins and outstanding upstream advisories.

Delivered version 0.5.0 (3) from main after PRs #15–#18. Surge's live receipt matched application commit `0e246e811d66488c2c8f25a4b7ddaf712431312d`; all 18 live browser checks passed. The signed standalone iPhone replacement retained the saved-data hash. Export preparation now includes bundled fonts and preserves Expo scripts/CSP through the custom-domain proxy; CI tests that prepared output. Merged branches were removed. See `VALIDATION.md` for the remaining physical-device checks and the development-profile expiry.
