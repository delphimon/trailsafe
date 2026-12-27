import { useCallback, useState } from "react";
import { Platform, View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileDown,
  MessageSquare,
  Share2,
} from "@/components/trailsafe/icons";
import { DateTimeField } from "@/components/trailsafe/date-time-field";
import { PlanDetails } from "@/components/trailsafe/plan-details";
import { useNow } from "@/hooks/use-now";
import { useTripActions } from "@/hooks/use-trip-actions";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { useApp } from "@/state/app";
import { useStore } from "@/state/store";
import {
  addDays,
  buildPlanText,
  contactName,
  dateTimeInZone,
  duplicateTrip,
  formatClock,
  formatWhen,
  isUpdatedPlan,
  isValidTimeZone,
  markShared,
  newPlan,
  planName,
  rememberDetails,
  saveTrip,
  tripPhase,
  validateForSharing,
  validatePlan,
  withReturn,
  withReturnDay,
  type PlanStatus,
  type TripPlan,
} from "@/lib/plans";
import { exportPlan } from "@/lib/export-plan";
import {
  Button,
  Callout,
  Card,
  Chip,
  Field,
  Heading,
  Note,
  Screen,
  T,
  useThemeStyles,
} from "@/components/trailsafe/ui";

export default function PlanScreen() {
  const { id, edit } = useLocalSearchParams<{ id: string; edit?: string }>();
  const { data, ready, error } = useStore();
  const [editing, setEditing] = useState(edit === "1");
  if (!ready)
    return (
      <Screen title="Trip Plan" back>
        <T>Loading saved details…</T>
      </Screen>
    );
  if (error)
    return (
      <Screen title="Trip Plan" back>
        <Callout critical>{error}</Callout>
      </Screen>
    );
  if (id === "new") return <NewPlan />;
  const plan = data.plans.find((p) => p.id === id);
  if (!plan)
    return (
      <Screen title="Plan not found" back>
        <Button
          label="Back to Trip Plans"
          onPress={() => router.replace("/plans")}
        />
      </Screen>
    );
  return editing ? (
    <PlanEditor
      key={id}
      initial={plan}
      isNew={false}
      onDone={() => setEditing(false)}
    />
  ) : (
    <PlanView plan={plan} onEdit={() => setEditing(true)} />
  );
}

function NewPlan() {
  const { data } = useStore();
  const [initial] = useState(() => newPlan(data.profile));
  return (
    <PlanEditor
      initial={initial}
      isNew
      onDone={(id) =>
        router.replace({ pathname: "/plans/[id]", params: { id } })
      }
    />
  );
}

/** Three questions and one button. Everything else is optional and stays closed. */
function PlanEditor({
  initial,
  isNew,
  onDone,
}: {
  initial: TripPlan;
  isNew: boolean;
  onDone: (id: string) => void;
}) {
  const { s } = useThemeStyles();
  const { data, changeTrip, update, allowReminders } = useStore();
  const { run, notify } = useApp();
  const { textPlan } = useTripActions();
  const [plan, setPlan] = useState(initial),
    [startChosen, setStartChosen] = useState(false),
    [more, setMore] = useState(false),
    [errors, setErrors] = useState<string[]>([]),
    [busy, setBusy] = useState(false);
  const saved = data.plans.find((p) => p.id === plan.id) ?? initial;
  const dirty = JSON.stringify(plan) !== JSON.stringify(saved);
  const allowNavigation = useUnsavedChanges(
    dirty,
    useCallback(() => setPlan(saved), [saved]),
    "Save your plan before leaving to keep these changes.",
  );
  const change = (next: (p: TripPlan) => TripPlan) => {
    setPlan(next);
    setErrors([]);
  };
  const current = dateTimeInZone(plan.timeZone);
  const today = current?.date ?? plan.date;
  // Leaving now is only obvious for a trip that's back today. Otherwise show it.
  const askStart = plan.returnDate !== today || plan.date !== today;
  const setReturnDay = (returnDate: string) =>
    change((p) =>
      startChosen
        ? withReturn(p, { returnDate })
        : withReturnDay(p, returnDate, isNew),
    );
  const finished = plan.status === "completed";

  const save = async (status: PlanStatus) => {
    const result = await changeTrip((plans) => saveTrip(plan, plans, status));
    await update((d) => ({ ...d, profile: rememberDetails(d.profile, plan) }));
    setPlan(result);
    allowNavigation();
    return result;
  };
  const act = (issues: string[], fn: () => Promise<void>) => {
    setErrors(issues);
    if (issues.length) return;
    void run(async () => {
      setBusy(true);
      try {
        await fn();
      } finally {
        setBusy(false);
      }
    });
  };
  const zoneIssue = isValidTimeZone(plan.timeZone)
    ? []
    : ["Choose a valid time zone (for example, America/Los_Angeles)."];
  const saveOnly = () =>
    act(plan.status === "draft" ? zoneIssue : validatePlan(plan), async () => {
      const result = await save(plan.status);
      notify("Saved on this phone.");
      onDone(result.id);
      if (result.status === "current") allowReminders();
    });

  return (
    <Screen title={isNew ? "New Trip Plan" : "Edit Trip Plan"} back>
      <Stack.Screen options={{ gestureEnabled: !dirty }} />
      <Heading>Where are you going?</Heading>
      <Field
        label="Trail or place"
        placeholder="Rattlesnake Ledge"
        value={plan.title}
        onChangeText={(title) => change((p) => ({ ...p, title }))}
      />

      <Heading>When will you be back?</Heading>
      <View style={[s.flexRow, { marginTop: 4 }]}>
        <View style={{ flex: 1 }}>
          <DateTimeField
            label="Day"
            value={plan.returnDate}
            mode="date"
            timeZone={plan.timeZone}
            onChange={setReturnDay}
          />
        </View>
        <View style={{ flex: 1 }}>
          <DateTimeField
            label="Time"
            value={plan.returnTime}
            mode="time"
            timeZone={plan.timeZone}
            referenceDate={plan.returnDate}
            onChange={(returnTime) =>
              change((p) => withReturn(p, { returnTime }))
            }
          />
        </View>
      </View>
      <View style={[s.wrap, { marginBottom: 12 }]}>
        {[
          { label: "Today", date: today },
          { label: "Tomorrow", date: addDays(today, 1) },
        ].map(({ label, date }) => (
          <Chip
            tight
            key={label}
            label={label}
            selected={plan.returnDate === date}
            onPress={() => setReturnDay(date)}
          />
        ))}
        {["16:00", "18:00", "20:00"]
          .filter(
            (time) => plan.returnDate !== today || time > (current?.time ?? ""),
          )
          .map((time) => (
            <Chip
              tight
              key={time}
              label={formatClock(time).replace(":00", "")}
              selected={plan.returnTime === time}
              onPress={() => change((p) => withReturn(p, { returnTime: time }))}
            />
          ))}
      </View>
      {askStart && (
        <View style={s.flexRow}>
          <View style={{ flex: 1 }}>
            <DateTimeField
              label="Leaving day"
              value={plan.date}
              mode="date"
              timeZone={plan.timeZone}
              onChange={(date) => {
                setStartChosen(true);
                // Changing only the start is how a day hike becomes an overnight.
                change((p) => ({ ...p, date }));
              }}
            />
          </View>
          <View style={{ flex: 1 }}>
            <DateTimeField
              label="Leaving time"
              value={plan.startTime}
              mode="time"
              timeZone={plan.timeZone}
              referenceDate={plan.date}
              onChange={(startTime) => change((p) => ({ ...p, startTime }))}
            />
          </View>
        </View>
      )}

      <Heading>Who should we text?</Heading>
      <Field
        label="Name"
        placeholder="Someone at home"
        value={plan.trustedContactName}
        autoCapitalize="words"
        onChangeText={(trustedContactName) =>
          change((p) => ({ ...p, trustedContactName }))
        }
      />
      <Field
        label="Phone"
        placeholder="Or choose them in Messages"
        value={plan.trustedContactPhone}
        keyboardType="phone-pad"
        onChangeText={(trustedContactPhone) =>
          change((p) => ({ ...p, trustedContactPhone }))
        }
      />
      {!!formatClock(plan.overdueTime) && !!plan.returnTime && (
        <View style={{ marginBottom: 14 }}>
          <T testID="check-in-summary">
            {`If they haven’t heard from you by ${formatWhen(plan.overdueDate, plan.overdueTime)}, your text tells them how to get help.`}
          </T>
        </View>
      )}

      {errors.length > 0 && (
        <Callout critical title="Almost there">
          {errors.join("\n")}
        </Callout>
      )}
      {!finished && (
        <Button
          label={
            busy
              ? "Opening…"
              : `Text ${plan.sharedRevision ? "new plan" : "plan"} to ${contactName(plan)}`
          }
          icon={MessageSquare}
          disabled={busy}
          onPress={() =>
            act(validateForSharing(plan), async () => {
              const result = await save("current");
              onDone(result.id);
              await textPlan(result);
            })
          }
        />
      )}
      <View style={{ marginTop: 10, gap: 10 }}>
        <Button
          label={
            plan.status === "draft" ? "Save for later" : "Save without texting"
          }
          variant="outline"
          disabled={busy}
          onPress={saveOnly}
        />
        <Button
          label={more ? "Hide extra detail" : "Add more detail (optional)"}
          icon={more ? ChevronUp : ChevronDown}
          variant="ghost"
          onPress={() => setMore(!more)}
        />
      </View>
      {more && (
        <>
          <PlanDetails
            plan={plan}
            profile={data.profile}
            showStart={!askStart}
            onChange={change}
          />
          <View style={{ marginTop: 20 }}>
            <Button
              label="Done adding detail"
              variant="outline"
              onPress={() => setMore(false)}
            />
          </View>
        </>
      )}
      <View style={{ marginTop: 14 }}>
        <Note>
          TrailSafe opens the text and you tap Send. It doesn’t track you or
          alert anyone.
        </Note>
      </View>
    </Screen>
  );
}

function PlanView({ plan, onEdit }: { plan: TripPlan; onEdit: () => void }) {
  const { s } = useThemeStyles();
  const { changeTrip, reminderStatus } = useStore();
  const { run, copy, share } = useApp();
  const { textPlan, textBackSafe, backSafe } = useTripActions();
  const now = useNow();
  const [busy, setBusy] = useState(false);
  const phase = tripPhase(plan, now);
  const live = plan.status === "current";
  const finished = plan.status === "completed";
  const unsent = plan.sharedRevision === undefined || isUpdatedPlan(plan);
  const text = buildPlanText(plan);
  const name = contactName(plan);
  const act = (fn: () => Promise<unknown>) =>
    void run(async () => {
      setBusy(true);
      try {
        await fn();
      } finally {
        setBusy(false);
      }
    });
  const shareAnother = (fn: () => Promise<unknown>) =>
    act(async () => {
      await fn();
      if (live) await changeTrip((plans) => markShared(plan.id, plans));
    });
  const sendPlan = () => {
    if (live) return act(() => textPlan(plan));
    if (validateForSharing(plan).length) return onEdit();
    act(async () =>
      textPlan(await changeTrip((plans) => saveTrip(plan, plans, "current"))),
    );
  };
  return (
    <Screen title={planName(plan)} back>
      {phase === "overdue" ? (
        <Callout critical title="Your check-in time has passed">
          {`If you’re safe, tell ${name} now. They may be about to call 911.`}
        </Callout>
      ) : live && unsent ? (
        <Callout
          title={isUpdatedPlan(plan) ? "You changed this plan" : "Not sent yet"}
        >
          {isUpdatedPlan(plan)
            ? `${name} still has the old one. Text them the new plan.`
            : `${name} doesn’t have this plan yet.`}
        </Callout>
      ) : null}
      {live && plan.remind && reminderStatus === "denied" && (
        <Callout title="Reminders are off">
          Turn on notifications for TrailSafe in Settings if you want a reminder
          to check in. Your plan is saved either way.
        </Callout>
      )}
      {live && plan.remind && reminderStatus === "failed" && (
        <Callout title="Couldn’t set your reminder">
          Your plan is saved. Set an alarm yourself, or reopen TrailSafe to try
          again.
        </Callout>
      )}
      <View style={{ gap: 10, marginBottom: 14 }}>
        {(phase === "active" || phase === "overdue") && (
          <Button
            label="I’m back safe"
            icon={Check}
            disabled={busy}
            onPress={() => act(() => backSafe(plan))}
          />
        )}
        {finished ? (
          <Button
            label={`Text ${name} that I’m back safe`}
            icon={MessageSquare}
            disabled={busy}
            onPress={() => act(() => textBackSafe(plan))}
          />
        ) : (
          <Button
            label={
              unsent ? `Text plan to ${name}` : `Text plan to ${name} again`
            }
            icon={MessageSquare}
            variant={unsent && phase !== "overdue" ? "primary" : "outline"}
            disabled={busy}
            onPress={sendPlan}
          />
        )}
        {finished ? (
          <Button
            label="Use this plan again"
            variant="outline"
            disabled={busy}
            onPress={() =>
              act(async () => {
                const copied = await changeTrip((plans) =>
                  duplicateTrip(plan.id, plans),
                );
                router.push({
                  pathname: "/plans/[id]",
                  params: { id: copied.id, edit: "1" },
                });
              })
            }
          />
        ) : (
          <Button
            label="Change plan"
            variant="outline"
            disabled={busy}
            onPress={onEdit}
          />
        )}
      </View>
      <Card>
        <T
          selectable
          testID="plan-preview"
          style={{ fontSize: 15, lineHeight: 23 }}
        >
          {text}
        </T>
      </Card>
      <Note>Or send it another way:</Note>
      <View style={[s.flexRow, { marginTop: 8 }]}>
        {(
          [
            {
              label: "Copy",
              icon: Copy,
              go: () => shareAnother(() => copy(text)),
            },
            {
              label: "Share",
              icon: Share2,
              go: () => shareAnother(() => share(text, planName(plan))),
            },
            {
              label: Platform.OS === "web" ? "Print" : "PDF",
              icon: FileDown,
              go: () => shareAnother(() => exportPlan(plan)),
            },
          ] as const
        ).map(({ label, icon, go }) => (
          <View key={label} style={{ flex: 1 }}>
            <Button
              label={label}
              icon={icon}
              small
              variant="ghost"
              disabled={busy}
              onPress={go}
            />
          </View>
        ))}
      </View>
    </Screen>
  );
}
