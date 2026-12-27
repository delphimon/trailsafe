# Validation

## Automatic updates — December 26, 2026

Tested with a release build on an iPhone 18 Pro / iOS 27.2 simulator and a local stand-in for Expo's update server:

- Server never answers, or no server: the app opened normally (screenshots at 4–5 seconds).
- Server returns: bringing the app back to the front downloaded the update without a restart. The next start ran it with the server off.
- Trip under way: no checks. The same launch without a trip did check.

128 unit tests (also in UTC) and 31 browser tests pass. A real EAS update published to the `preview` channel then appeared on a physical iPhone running a directly installed preview build. Testers' `testflight` channel was not offered it.

Not covered: Android and recovery from a crashing update. Opening in airplane mode was part of the phone steps but was not separately confirmed.

To repeat the phone test, publish the update after building the app. An app built later counts as newer and ignores it.

## Simpler core flows — December 26, 2026

- 124 unit tests, TypeScript and the all-platform export pass. ESLint reports no errors.
- 31 browser tests pass in Chrome with mocked location and intercepted calls, texts and shares. They cover the three-question plan, the updated-plan label, "I'm back safe", the first-fix wait before Text 911, Help over unsaved edits, location consent in Tools, the headlamp answer after dark, checklist explanations and a 320-pixel layout.
- All 8 native smoke tests passed on an iPhone 18 Pro Max / iOS 27.2 simulator with simulated GPS and fictional trips. Two first failed because of the test script (dropped keystrokes and a picker spin that stopped short), and passed after the script was corrected. The app build was the same.
- No call or text control was tapped, and no message was sent.

Not covered: a real phone's GPS, Messages, reminder delivery, Siri, VoiceOver and airplane-mode launch.

## October 14, 2026

## Navigation update: 0.5.2 (native build 5)

Five bottom tabs replace the previous six: Plan (backpack), Prepare (clipboard checklist), Help, Guide and Tools. Icons are 24 points, labels 12 points, and each tab has a minimum 56-point height. Home sits to the left of the shared page title and Info/About sits on the right, each with a minimum 44-by-44 touch target. The existing Home page, trip groups and deep links remain available. Header navigation uses the same unsaved-edit guard as tabs and Back.

103 unit tests, TypeScript and all-platform export pass; lint has zero errors and nine existing warnings. All 24 local browser checks pass, including a 320-pixel layout check for five tabs, Home/Info placement and targets, active tab state, header navigation from every primary destination, and unsaved edits through the new header actions. All four targeted native checks passed on the 0.5.2 (5) iPhone 17 Pro Max / iOS 26.2 simulator: destination/header navigation, tool answers/sliders, and unsaved Plan/Profile navigation. The signed iPhone Release build also passed. Native logs and screenshots are retained in `/private/tmp/trailsafe-five-tabs-native-run.log`, `/private/tmp/trailsafe-five-tabs-native-2026-10-14.xcresult` and `/private/tmp/trailsafe-five-tabs-native-evidence/`. Final CI and delivery receipts are recorded on the navigation PR and in ignored `builds/delivery-0.5.2.json`.

The sections below preserve earlier release evidence and do not establish validation of this navigation update. Physical/store acceptance limits remain as previously listed.

## Review update: 0.5.1 (native build 4)

The October 14 follow-up fixes reused-project native diagnostic cleanup, unsaved Plan/Profile navigation, trip-zone date shortcuts, unnecessary Hiking GPS, and checklist association. Native testing also found a retained scroll offset when entering Edit; both editor and preview now open at the top. Six primary destinations and one-app-tap Text 911 remain intact.

| Check | Result | Scope |
| --- | --- | --- |
| Unit tests | 103 passed | New channel-transition/legacy-block tests on both platforms, zoned midnight/year/DST cases, checklist identity; previous domain coverage retained |
| TypeScript / ESLint | Passed / zero errors, nine existing warnings | Final app and regression source |
| All-platform Expo export | Passed | Final editor-scroll correction included; 17 static routes |
| Browser, final prepared export | 23 passed, 30.8 seconds | Browser Back, keep/discard/save/re-edit, profile persistence, trip-zone shortcuts, Hiking zero-watch/Compass cleanup, first-check reload, editor visible without scrolling; prior offline/transport checks retained |
| iOS simulator Release | Compiled 0.5.1 (4), preview | Existing SDK 58 / Router 58 / RN 0.88 RC graph |
| Native simulator UI | Eight passed, zero failures, 259.872 seconds | iPhone 17 Pro Max / iOS 26.2, final app: six destinations, guide, real sliders and quick choices, tool answers above fold, coordinates, date picker/water guidance, zoned shortcuts, checklist restart persistence, both editor guards and durable-save navigation, immediate top-of-form visibility |
| Signed iPhone Release | Compiled 0.5.1 (4), preview; signature verified | Same bundle identifier and signing team; replacement install preserves existing data |
| Native production transition | Passed | Actual Expo mods on both source fixtures plus production mod compilation on a private temporary generated iOS project; no retained preview initializer/stage |

[PR #21](https://github.com/delphimon/trailsafe/pull/21) records final CI, merge and deployment receipts. Surge publication and the signed iPhone replacement installation follow merge; exact main-commit receipt, live browser results, fresh private saved-data hash comparison and final cold-launch evidence are recorded there and in ignored `builds/delivery-0.5.1.json`. A production store artifact is not part of this personal preview delivery.

Logs: `/private/tmp/trailsafe-review-fixes-{tests-final,typecheck-final,lint-final,export-scroll,e2e-scroll,simulator-scroll-build,phone-final-build}.log`. Native result: `/private/tmp/trailsafe-review-fixes-native-final-2026-10-14.xcresult`; readable screenshots/hierarchies: `/private/tmp/trailsafe-review-fixes-native-final-evidence/`. The initial native run found the scroll defect; XCTest bulk text injection also dropped letters, so the runner waits for the keyboard and types individual events with strict exact-value assertions. Both focused form cases and the complete final eight-case run passed. No native transport control was tapped and all fixture data stayed on the disposable simulator.

Physical airplane-mode launch after restart, real permission/accuracy/staleness, notification delivery/cleanup, voice replay, large text/VoiceOver/TalkBack, sunlight readability and actual production-store diagnostic transmission remain separate hands-on acceptance checks. The previous delivery details below are historical; they do not substitute for the current receipts linked above.

## Previous 0.5.0 delivery

Delivered application: TrailSafe 0.5.0 (native build 3), SDK 58 next/beta, Router 58, React Native 0.88 RC. Application delivery commit: `0e246e811d66488c2c8f25a4b7ddaf712431312d`, after PRs #15–#18. Earlier SDK 57 evidence is historical and does not establish native acceptance for this update.

| Check | Result | Scope |
| --- | --- | --- |
| Unit/domain/contrast suite | 94 passed | Coordinates, solar references, durable trip commands, DST, checklist compatibility, reminder reconciliation, storage failure, SMS outcomes, JS/native diagnostic gates and search hashing |
| TypeScript | Passed | Application, tests, native sliders/date fields |
| ESLint | 0 errors, 9 warnings | Lazy native require boundaries, scratch file, generated route declaration |
| Dependency graph | Passed | `expo install --check`, `npm ls --depth=0`; SDK 58 map plus a documented RN RC peer override |
| Expo export, all platforms | Passed | iOS/Android JS assets and static web, 17 routes, SDK 58 server-document hydration nodes |
| Playwright in Chrome | 18 passed locally and on the live site | Home and separate Trips/Prepare access, visible headlamp result on a 440x956 viewport, immediate compass access, quick hiking controls and keyboard slider, one-app-tap intercepted SMS, here/elsewhere drafts, offline loaded-route navigation, plan/profile storage and failures; background fetch rejected before transmission while bundled fonts load |
| iOS simulator Release compilation | Passed | Version 0.5.0 (3), preview channel, embedded JS/assets, iPhone 17 Pro Max target |
| Signed iPhone Release compilation | Passed | Version 0.5.0 (3), preview channel, code signature verified, existing bundle identifier/team |
| Native simulator UI | 4 passed, 86.2 seconds | iPhone 17 Pro Max / iOS 26.2: six tabs, Home/current trip, all trip groups, Prepare/guide, synthetic coordinates, visible tool answers, real slider drags/quick choices, native date and water guidance |
| GitHub CI | Both jobs passed on deployed main | [Run 38600401164](https://github.com/delphimon/trailsafe/actions/runs/38600401164), commit `0e246e8`; CI tests the same prepared HTML that is uploaded |
| Surge delivery | Published 0.5.0; exact delivery commit verified | [Live receipt](https://trailsafe.kass.net/deploy-info.json) matched `0e246e8`; all 18 live browser checks passed in 32.1 seconds after font/proxy corrections |
| Physical-phone installation | Installed 0.5.0 (3); exact-install cold launch passed; saved data preserved | Signed replacement installation; private saved-data SHA-256 matches the fresh pre-install backup. iPhone 17 Pro Max / iOS 27 screenshots show Daylight, Compass and Hiking results above the fold with six tabs. Final installed app cold-launched into Hiking and survived a ten-second process readback |

Browser tests use fictional data, mocked location/share/clipboard and intercepted `window.open`; the one-tap SMS test captures the URL and sends nothing. Native smoke tests never tap call/SMS transports. No actual 911 call or text is made.

Solar fixtures are stored in `tests/fixtures/usno-seattle-{summer,winter}.json`, fetched from the US Naval Observatory one-day API on October 13, 2026. Seattle sunrise/sunset/civil dusk at both solstices agree within 90 seconds. This checks the model against an independent source; actual trail light still depends on terrain, canopy and weather.

The first browser attempt had no running preview server. After starting port 8082, 16/17 passed; the remaining test found the slider library's web control did not support keyboard arrows. A web-specific accessible range fixed it and the full run passed 17/17. Native compile checks caught and corrected the Bugsnag Swift initializer name and SDK 58 launch-options key signature. The SDK 58 simulator then built successfully. Its initial OS CoreLocation migration delay is simulator infrastructure, not an app launch assertion.

Logs: `/private/tmp/trailsafe-usability-tests.log`, `trailsafe-usability-typecheck.log`, `trailsafe-usability-lint.log`, `trailsafe-usability-export-final.log`, `trailsafe-usability-e2e-final.log`, `trailsafe-sdk58-simulator-build-final.log`, and `trailsafe-sdk58-phone-build.log`. Browser screenshots/traces stay in ignored `test-results/`. Native result: `/private/tmp/trailsafe-sdk58-native-drag-final-2026-10-13.xcresult`; export manifest: `/private/tmp/trailsafe-sdk58-native-drag-final-evidence/manifest.json`; readable screenshot/hierarchy names: `/private/tmp/trailsafe-sdk58-native-evidence-retained/`. See `DEPENDENCIES.md` for beta/RC pins and upstream audit advisories.

Deployment uses `npm run deploy:surge`: production channel, checks and web export, a Surge `200.html` fallback for direct plan links and `deploy-info.json` containing exported version/commit. The generated `.surgeignore` includes only Expo's exported `assets/node_modules` subtree, so bundled fonts survive Surge's default exclusion. A successful upload alone is insufficient: read back the receipt and run browser checks against the live site. Native runtime 0.5.0 prevents an older cached OTA from loading into the changed native graph. Phone replacement installation retains bundle identity and data; private backup/hash readback does not publish personal details.

Live checks also observed external Cloudflare/DoubleClick requests added by the custom-domain proxy, absent from the exported HTML. The production browser policy rejects fetch/XHR/beacon connections, external scripts and external images. Static local fonts/assets, route navigation, sharing and explicit external links remain available. The policy is omitted during development for tooling connections. The proxy misparsed React's entity-encoded CSP quotes and blocked the application despite passing local checks; the deployment preparation writes literal quotes in that attribute and excludes Expo scripts from Rocket Loader rewriting. This does not alter proxy access logs or disable its account-wide settings; inspect the final deployed page as well as the source bundle. Physical screenshots are private in `/private/tmp/trailsafe-phone-readonly-2026-10-14/`; no transport controls were tapped.

Final signed-main installation again retained the saved-data hash. The first physical Hiking captures showed the lock screen or another foreground app and were discarded. After the user unlocked the phone and left TrailSafe foreground, the exact installed app cold-launched into Hiking and its new process survived an explicit ten-second readback at 10:22 Pacific on October 14. The Hiking screenshot shows the 5h 27m estimate for 6 miles / 2,000 ft, native sliders, quick choices and all six tabs without scrolling or overlap. No deep-link mismatch was reproduced. Physical Daylight/Compass screenshots and simulator slider-drag evidence also remain applicable. Final delivery receipts and live browser results are recorded on the delivery PRs and in ignored `builds/delivery-0.5.0.json` after publication.

The final live browser log is `/private/tmp/trailsafe-delivered-live-e2e.log`; the final signed installation log is `/private/tmp/trailsafe-phone-delivery-final-main.log`. The development provisioning profile expires October 20, 2026 at 15:14 Pacific. Private physical follow-up evidence is `/private/tmp/trailsafe-phone-followup-2026-10-14/`: `installed-trailsafe.json`, `hiking-cold.png`, `hiking-cold-launch.json` and `processes-after-10s.json`. Verification made no touches, transport handoffs, fixture writes or device-setting changes.

Physical airplane-mode cold launch after restart, real GPS/permission/staleness, notification delivery/cleanup, voice replay, large text/VoiceOver/TalkBack, sunlight readability and actual production-store diagnostic transmission remain separate acceptance checks. This delivery is a personal preview install and browser preview, not a store submission. Content review is direct in-app review, with no governance registry or expiry subsystem.

The iOS 26.5 simulator rendered the app but its location service remained stuck after OS migration. The isolated iOS 26.2 Pro Max fallback supplied synthetic coordinates and passed all four tests. Native controls are labeled with live values and adjustable actions, although XCTest classifies the Fabric wrapper as Other. Drags changed 6 mi / 2,000 ft (5h 27m) to 11.5 mi / 4,250 ft (10h 46m); quick choices 3 mi / 1,000 ft produced 2h 43m. No keyboard appeared. VoiceOver increment/decrement remains a separate device check. Disposable simulators were removed after retaining evidence.
