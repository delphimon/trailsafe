# TrailSafe release review, December 26, 2026

Goals for this review: get TrailSafe ready for TestFlight with selected testers, then public release; make it as easy as possible for new hikers; add better planning for experienced ones.

It builds on [the October 31 application review](APPLICATION-REVIEW-2026-10-31.md) and a second, independent review supplied by Andrew. App code reviewed: 0.5.2, commit `68a97ed`.

## Verdict

**TrailSafe isn't ready for outside testers yet, but it's close.** Fix the 12 items below, then start TestFlight. The main work before public release is a much shorter way to create a plan, with the advanced detail layered on top.

Don't hand out the 0.5.2 (5) TestFlight-profile build already on EAS from October 28 (commit `e35a275`). Its app code is the same as the code reviewed here, so it has every problem below.

## Two new findings

### 1. Apple restricts location apps built for emergencies

- [Apple's developer agreement](https://developer.apple.com/support/terms/apple-developer-program-license-agreement/) says apps using its location APIs may not be "designed or marketed for… emergency or life-saving purposes."
- [Review guideline 5.1.5](https://developer.apple.com/app-store/review/guidelines/) also says location APIs shouldn't be used to provide emergency services.
- TrailSafe's location permission text in [app.json](../app.json) currently says the location is for emergency responders and 911.

Recommendation: present TrailSafe as a hike planning and preparation app that includes safety information.

- Reword the permission text, store listing and Home screen to match.
- Tell App Review that the app only opens the phone's own call and text screens.
- Submit to external TestFlight early, because that goes through App Review too. Passing wouldn't guarantee App Store approval.

### 2. Saved plans can lock up behind iOS notifications

On two freshly started simulators (iOS 27.2 and 27.1), Plans stayed on "Loading saved trips…". In [store.tsx](../src/state/store.tsx), `ready` is set only after `await reconcile(...)`, which calls `getAllScheduledNotificationsAsync`. iOS's notification service wasn't answering that call.

A minimal native app making the same call also got no answer within 10 seconds on the 27.1 simulator. On the 27.2 simulator the service later answered in 0.17 seconds, and TrailSafe's plans then loaded normally.

This hasn't been seen on a real phone, but plans should never depend on it. Saving has the same dependency: the write queue waits for reminder reconciliation, including the permission prompt.

## Fix before outside testers

1. Show saved data without waiting for notifications.
2. Move the overdue time when the return time changes.
3. Stop labelling a first share "UPDATED… Revision 2".
4. Schedule reminders without needing "Mark as Current". Show overdue on Home and in the plan, and open the plan when a reminder is tapped.
5. Shorten the Text 911 draft and put location and type of help first, as [Minnesota's 911 guidance](https://dps.mn.gov/blog/Pages/20201203-how-why-you-should-use-text-to-911-properly.aspx) advises. Handle the case where there's no GPS fix yet.
6. Let the Help tab open immediately, even with unsaved edits.
7. Request the best GPS accuracy. The app uses `Accuracy.High`, which on iOS asks for about 10 m.
8. Fix the tool names, which break as "Dayligh/t" and "Compa/ss" on an iPhone 18 Pro.
9. After dark, stop showing a headlamp time that has already passed.
10. Remove the false "previous trip" checklist warning.
11. Darken the CALL 911 button. White on `#E4572E` is 3.68:1, and text that size needs 4.5:1. `#C8441C` gives 4.88:1. The theme test should then require 4.5.
12. Add a "Send feedback" row, and hide the runtime, update ID and channel details in About.

**Protect testers from accidental 911 texts.** Text 911 opens a real message to 911. Say so in the test instructions, and show a reminder on Help in beta builds only.

## Make it easy for new hikers

The plan form is the biggest barrier. At 390 × 844 it runs about five screens, with 18 inputs and 37 buttons, before the optional section. It asks for a time zone, repeats "America/Los_Angeles" under each date and time, and shows "2026-12-26" and 24-hour times.

- **Ask five things first:** where you're going, who's going, when you'll be back, who to tell, and which car. Fill in the time zone and overdue time automatically.
- **Make "Text plan to [contact]" the main button.** Today you can finish a plan without naming a contact.
- **Use one ending:** "I'm back safe" closes the trip and opens the text to the contact.
- **Write times the way people say them:** "Sat, Dec 26, 4:00 PM", especially in the shared plan. Put "If you haven't heard from me by…" at the top.
- **Merge Home into the first tab.** A new user now sees "NEED HELP?" and "0 saved"; show "Plan your first hike" instead.
- **Ask for location when it's needed.** Tapping Tools currently triggers the prompt straight away.
- **Add a "Before your first hike" article** on choosing a trail, checking conditions and when to turn around. None of the 23 articles is dedicated to this.
- **Explain satellite SOS on Help.** [iPhone 14 and later](https://support.apple.com/en-mk/101573) can text emergency services without cell coverage, and Help doesn't mention it.

## Add depth for experienced hikers

Put this under "Add more detail" in the same plan, not in a separate mode. In order of value:

1. **Connect the calculators to the plan.** Enter distance and elevation gain, and get estimated time, a turnaround time and daylight margin, such as "Back 5:30 PM, 70 minutes after sunset." The time and daylight calculations already exist in Tools. Beginners benefit too.
2. **Trailhead coordinates**, from GPS or pasted in, with a map link in the shared plan.
3. **Turnaround time and decision points** as real fields.
4. **Multi-day itinerary** with a camp for each night.
5. **Party members** with phone numbers, plus custom gear lists that carry over when a plan is duplicated.
6. **Conditions links** for weather, avalanche and trail reports, with a "last checked" note.

Leave GPX import, maps and pace learning until after 1.0.

## Differences from the second review

- **Trip status: its approach is better than October's.** Working out Upcoming, Active and Overdue from the times is safer than relying on people to tap "Mark as Current".
- **GPS accuracy: it overstates the problem.** The current setting is about 10 m, not city-block accuracy, though it's still worth changing.
- **Code restructuring can wait.** Splitting the app's shared state won't help testers.

## Before public release

- **Test on a real phone:** airplane-mode launch after a restart, reminder delivery, VoiceOver, large text and sunlight. In the simulator's accessibility tree, the bottom tabs aren't identified as tabs or buttons.
- **Fix time-sensitive reminders.** The app requests them, but the generated iOS project lacks the entitlement, so a Focus mode may silence them.
- **Update dependencies.** `npm audit --omit=dev` lists 1 critical, 6 high and 12 moderate issues, and [the Dependabot PR](https://github.com/delphimon/trailsafe/pull/24) has been open since November 1. Most look like build tools, but whether any affect the app itself hasn't been checked.
- **State the region in the listing.** The content and rescue-cost note are specific to Washington and the Pacific Northwest.
- **Release on iPhone first.** Android has no store submission setup, and its reminders need separate work.

## Suggested order

1. Fix the 12 items and settle the Apple wording.
2. Run a small internal TestFlight on real phones.
3. Build the five-question plan and connect the calculators.
4. Invite 8–12 outside testers, about half of whom have never written a trip plan. Watch whether they can send one without help.
5. Fix what they stumble on, then submit 1.0.

## What was checked

| Check | Result |
| --- | --- |
| Unit tests | 107 of 107 passed |
| TypeScript | No errors |
| iOS Release build, preview channel | Built and run on iPhone 18 Pro (iOS 27.2) and iPhone Duo (iOS 27.1) simulators |
| Browser walkthrough | First-run screens and an empty plan save at 390 × 844 |
| Hosted privacy policy | Live, and covers TrailSafe |

Items 2, 3, 9 and 10 were reproduced in the October 31 browser walkthrough and not repeated; the app code hasn't changed since. The missing reminder-tap handling and the Help tab block come from reading the code.

Not checked: a real phone, reminder delivery, VoiceOver, the Playwright browser suite, Android, and App Store Connect. No 911 call or text was opened.
