# TrailSafe application review — October 31, 2026

Reviewed commit: `e8c01c9`.

The domain layer is solid. Persistence fails safe, the DST handling is careful, reminders are reconciled cleanly, and emergency handoffs are kept separate from transports. The weak spots are where those pieces meet the user. The trip flow has too many separate steps, overdue status shows up only on the Plans list, and the features don't share information: Tools doesn't use your plan, and Prepare doesn't know which trip you're packing for. This is a review, not an implementation change.

## Evidence and limits

107/107 unit tests passed; TypeScript passed; ESLint returned 0 errors and 6 warnings (`require()` imports); a fresh web export built. The app was exercised in the browser at 390×844 with a simulated GPS fix and an intercepted SMS handoff, so nothing was sent. Test data used fictional names and 555 numbers and was cleared afterwards.

Native builds, device sensors, notifications, VoiceOver/TalkBack and native handoffs were not exercised. Findings marked "from code" were not reproduced.

## Bugs

### 1. Overdue time doesn't follow changes to the return time

[src/app/plans/[id].tsx:578–633](../src/app/plans/[id].tsx). Reproduced: tapping return 16:00 sets overdue to 18:00. Tapping 18:00 afterwards leaves overdue at 18:00, and saving fails with "Choose an overdue time after expected return." The return-time chips only fill overdue when it is empty (`!p.overdueTime`).

**Recommendation:** store overdue as an offset ("+2 h after return") that follows the return time until the user sets it by hand.

### 2. A brand-new plan goes out labeled "UPDATED TRAILSAFE TRIP PLAN · Revision 2 · CURRENT"

[src/lib/plans.ts:498, 584, 617, 643](../src/lib/plans.ts). Reproduced: every save and activation increments `revision`, and `buildPlanText` reads `revision > 1` as "updated". The contact's first copy therefore says it's an update, and the plan screen shows "Send the new copy" before anything has been sent.

**Recommendation:**

- Remove revision and status from the shared text and print "Plan as of Sat Oct 31, 9:12 PM PDT" instead.
- Record `lastSharedAt` when the share sheet opens, and show "Changed since you last shared" only when that's true.
- Keep `revision` only for building reminder IDs.

### 3. Overdue status is invisible where people look

Reproduced: after an overdue time has passed, Home still shows "Back 2026-10-31 at 18:00" and the plan screen shows no warning. Only the Plans list card shows "check-in time has passed." The app also lets you mark a plan Current when its overdue time has already passed, without a warning.

**Recommendation:** show overdue state on Home and the plan screen, and warn before marking a plan Current whose return or overdue time is already in the past.

### 4. False "Checklist may be from a previous trip" warning

[src/app/prepare.tsx:38](../src/app/prepare.tsx), [src/lib/checklist.ts](../src/lib/checklist.ts). Reproduced: the usual order is to pack, then mark the plan Current. Doing that leaves `planId` undefined, so the warning appears seconds after packing. Its **Start Fresh** button also renders mid-sentence: `Callout` wraps its children in `<T>` ([src/components/trailsafe/ui.tsx:93](../src/components/trailsafe/ui.tsx)), so the button ends up inside text.

**Recommendation:** keep a checklist per plan (see recommendation D) and let `Callout` accept non-text children outside its `<T>`.

### 5. The Tools selector breaks words at 390 pt

Reproduced: the labels render as "Daylig/ht" and "Compa/ss". Larger Dynamic Type sizes will make it worse.

**Recommendation:** remove the "More" tab (see recommendation F), which leaves room for three labels.

### 6. After dark, the Daylight answer shows a time that has already passed

Reproduced: at 11:30 PM the large figure reads "5:52 PM" while the small print says "Headlamp needed now."

**Recommendation:** after dusk the main answer should be "Now — until 6:49 AM." Separately, `formatTimeString` in [src/lib/solar.ts:180](../src/lib/solar.ts) uses the device time zone while the Tools figure uses the preset's zone. That matters once presets cover other zones.

### 7. The one-tap Text 911 message is weak

[src/lib/emergency.ts](../src/lib/emergency.ts), [src/state/app.tsx](../src/state/app.tsx). Reproduced draft:

```
Emergency at my location:
Location (DD, WGS84): 47.39720° N, 121.40870° W
Device elevation: ~4101 ft (±26 ft)
Accuracy: ±39 ft
Fix recorded: 2026-11-01T06:29:46.234Z (6 seconds old)
Emergency: Describe what happened
Party size: [enter number]
Callback number: [enter number]
Need search / rescue assistance.
```

- The timestamp is in UTC ISO format.
- The placeholders get sent as-is if a stressed user taps Send.
- "Search / rescue" assumes the kind of emergency.
- At about 330 characters it spans several SMS segments.
- If you tap within a second or two of opening Help, there's usually no fix yet, so it sends "Location: unknown". Only the compact article version warns about this.

**Recommendation:** keep the first 160 characters self-contained, e.g. `911 EMERGENCY. My location: 47.39720, -121.40870 (±39 ft, 11:29 PM). What happened: `. Use signed decimals for dispatch software and end at the point where the user needs to type. If there's no fix, wait up to about 5 s while showing a "Send without location" escape.

### 8. Reminder delivery (from code; check on device)

- iOS: `interruptionLevel: "timeSensitive"` ([src/lib/notifications.ts:53](../src/lib/notifications.ts)) needs the `com.apple.developer.usernotifications.time-sensitive` entitlement, which isn't configured. Without it, Focus modes can silence the overdue reminder.
- Android: `delivery: "alarmClock"` silently falls back to inexact alarms without `SCHEDULE_EXACT_ALARM` (see `ExpoSchedulingDelegate.setupAlarm` in expo-notifications).

### 9. The store write queue waits for the notification permission prompt (from code)

[src/state/store.tsx:111](../src/state/store.tsx). Reminder reconciliation, including the permission request, runs inside the write queue. A Save doesn't resolve until the user answers the OS dialog. If reconciliation hangs, every later write stalls.

**Recommendation:** reconcile after the write finishes, outside the queue.

### 10. The voice "start" action picks the most recently created draft (from code)

[src/app/plan/current/[action].tsx:24](../src/app/plan/current/[action].tsx). It picks the newest draft rather than the one starting soonest, so a duplicated old trip would win. The README says this is "hands-free," but it requires a confirmation tap.

### 11. The web export shows a stale theme before hydration

Reproduced on the static web export: in dark mode the tab bar stays light, and the header briefly shows white text on white before hydration. This only affects the Surge preview.

## Product and UI recommendations

### A. Navigation

Home isn't a tab, so on launch no tab is selected, and the always-orange Help icon looks like it's the selected one. Home also duplicates the tabs.

**Recommendation:** make the first tab **Trip** and use it as the home screen. It would show the current trip, its overdue state, and the next action. Remove the separate Home button and show the Help icon in orange only when that tab is selected.

### B. Reduce the trip lifecycle to two actions

The plan screen has Share, Copy, PDF, Edit, Mark as Current, Complete and Open Safe-Return Text, and it uses internal status names ("draft · Revision 1").

**Recommendation:** replace the main actions with two:

- **Start trip & share:** marks the plan Current, schedules reminders and opens the share sheet.
- **I'm back safe:** opens the safe-return text to the contact, then marks the plan done.

Rename the statuses to Planned, Active and Done. Turn reminders on by default, since they're what prevent a false SAR callout.

### C. Plan editor

[src/app/plans/[id].tsx](../src/app/plans/[id].tsx), 920 lines.

- Errors appear only at the bottom. Show them next to each field and scroll to the first one.
- Placeholders like "2" and "Granite Mountain" look like filled-in values. Prefix them with "e.g." or lighten them.
- Most users don't need the free-text IANA time zone field. Replace it with "Pacific Time · change".
- US users expect 12-hour times, and the shared plan should use readable dates ("Sat Oct 31, 7:00 AM PDT"), not "2026-10-31 07:00".
- Remove the "Suggest +2 hours" button, which does the same thing as the "+2 hours" chip.
- The sticky header takes about 18% of the screen in the editor. Use a compact header on sub-screens.

### D. Make the features work together

This is the highest-value change, and it reuses modules that already exist.

- Add an optional trailhead location (preset, GPS, or pasted coordinates). The shared plan gains coordinates and a map link for SAR.
- The plan can then warn: "Expected return 6:00 PM is 40 min after headlamp time."
- Hiking estimate gets a "Use as expected return" button.
- Prepare reads the trip type from the plan (Overnight if the return date is after the start date) and keeps a checklist per plan. That removes the global `tripDuration`/`winterConditions` settings and the guesswork behind bug 4.

### E. Help screen

Move the coordinates directly under Call and Text, and put the explanatory notes below the location card. The "Help for someone elsewhere / edit message" button combines two ideas. Label it "Report someone else" and add a separate "Edit before sending".

### F. Tools

Remove the "More" tab, which repeats Guide content. That leaves three tools and also fixes the label wrapping in bug 5. Use different icons for the three Home rows, which all use the compass icon now.

### G. Smaller items

- Plans cards have five buttons each. Make the whole card open the plan and move Duplicate and Delete into a menu. Delete has no undo.
- `Note` text is 12.5 pt but carries safety information. Use at least 14 pt and check the largest Dynamic Type sizes.
- The emoji in Guide group headings ([src/content/index.ts](../src/content/index.ts)) don't match the icon set, and screen readers read them aloud ("police car light").
- The status wording changes from screen to screen: "check-in time", "overdue", "If no contact by". Pick one set of terms.

## Architecture and code

- **Emergency routing is brittle.** It's decided with a regex on the article title (`/missing|overdue|elsewhere/` in [src/state/app.tsx:146](../src/state/app.tsx) and again in `buildEmergencyDraft`). Pass an explicit `"here" | "elsewhere"` instead.
- **Duplicate code:**
  - The safe-return SMS logic exists in both [src/app/plans/index.tsx:185](../src/app/plans/index.tsx) and [src/app/plans/[id].tsx:141](../src/app/plans/[id].tsx). Extract one helper.
  - Seven nearly identical chip handlers in the editor could be a data-driven `TimingSection`.
- **`AppProvider` does too much.** It handles dialogs, toasts, the navigation guard, handoffs and location, and its context value isn't memoized, so every toast re-renders every consumer. Split it into smaller providers, or at least memoize the value.
- **Docs and code disagree.** The README promises "hands-free" trip completion, which needs a confirmation tap. Wherever docs and code differ, align the docs with what the code does.

## Suggested order

1. Bugs 1, 2, 3 and 7. These affect what the trusted contact and 911 actually receive.
2. B (two lifecycle actions) together with the first-tab change in A.
3. D (trailhead location tied to daylight, hiking and Prepare).
4. Bugs 4–6 and 9 together with C, E and F.
5. Device check of bug 8's entitlement and exact-alarm behavior.
