import { View } from "react-native";
import { router } from "expo-router";
import { Backpack, Check, Plus, UserRound } from "@/components/trailsafe/icons";
import { useNow } from "@/hooks/use-now";
import { useTripActions } from "@/hooks/use-trip-actions";
import { useStore } from "@/state/store";
import { useApp } from "@/state/app";
import {
  contactName,
  duplicateTrip,
  formatWhen,
  planName,
  tripPhase,
  type TripPhase,
  type TripPlan,
} from "@/lib/plans";
import {
  Button,
  useThemeStyles,
  Callout,
  Card,
  Heading,
  Note,
  Row,
  Screen,
  T,
} from "@/components/trailsafe/ui";

const groups: { title: string; phases: TripPhase[] }[] = [
  { title: "On the trail now", phases: ["overdue", "active"] },
  { title: "Upcoming", phases: ["upcoming"] },
  { title: "Not sent yet", phases: ["draft"] },
  { title: "Past", phases: ["past"] },
];

export default function Plans() {
  const { C, s } = useThemeStyles();
  const { data, update, ready, error, changeTrip } = useStore(),
    { run, setDialog } = useApp();
  const { backSafe } = useTripActions();
  const now = useNow();
  const open = (id: string, edit?: "1") =>
    router.push({
      pathname: "/plans/[id]",
      params: edit ? { id, edit } : { id },
    });
  const remove = (p: TripPlan) =>
    setDialog({
      title: "Delete this trip plan?",
      message: `This removes “${planName(p)}” from this phone.${
        p.status === "current" && p.sharedRevision
          ? ` ${contactName(p)} still has the copy you sent, so tell them if you’re not going.`
          : ""
      }`,
      confirmLabel: "Delete plan",
      onConfirm: () =>
        update((d) => ({ ...d, plans: d.plans.filter((x) => x.id !== p.id) })),
    });
  return (
    <Screen
      title="Trip Plans"
      subtitle="Tell someone where you’re going and when you’ll be back"
    >
      <Button
        label="New Trip Plan"
        icon={Plus}
        disabled={!ready || !!error}
        onPress={() => open("new")}
      />
      {!ready && <T style={{ marginTop: 18 }}>Loading saved plans…</T>}
      {error && (
        <View style={{ marginTop: 18 }}>
          <Callout critical title="Could not load plans">
            {error}
          </Callout>
        </View>
      )}
      {ready && !error && !data.plans.length && (
        <View style={{ alignItems: "center", paddingVertical: 32, gap: 12 }}>
          <Backpack size={44} color={C.muted} />
          <Heading>Three questions, then one text</Heading>
          <T style={{ textAlign: "center", color: C.muted }}>
            Where you’re going, when you’ll be back, and who to tell. If you
            don’t come home on time, they’ll know what to do.
          </T>
        </View>
      )}
      <View style={{ marginTop: 18 }}>
        {groups.map(({ title, phases }) => {
          const plans = data.plans
            .filter((p) => phases.includes(tripPhase(p, now)))
            .sort((a, b) =>
              title === "Past"
                ? b.returnDate.localeCompare(a.returnDate)
                : a.date.localeCompare(b.date),
            );
          if (!plans.length) return null;
          return (
            <View key={title} style={{ marginBottom: 18 }}>
              <Heading>{title}</Heading>
              {plans.map((p) => {
                const phase = tripPhase(p, now);
                const back = formatWhen(p.returnDate, p.returnTime);
                return (
                  <Card key={p.id}>
                    {phase === "overdue" && (
                      <Callout critical title="Your check-in time has passed">
                        {`If you’re safe, tell ${contactName(p)} now. They may be about to call 911.`}
                      </Callout>
                    )}
                    <Heading>{planName(p)}</Heading>
                    <Note>
                      {p.returnTime ? `Back by ${back}` : "No return time yet"}
                    </Note>
                    {(phase === "active" || phase === "overdue") && (
                      <View style={{ marginTop: 14 }}>
                        <Button
                          label="I’m back safe"
                          icon={Check}
                          onPress={() => void run(() => backSafe(p))}
                        />
                      </View>
                    )}
                    <View style={[s.flexRow, { marginTop: 14 }]}>
                      {phase === "draft" ? (
                        <View style={{ flex: 1 }}>
                          <Button
                            label="Finish"
                            small
                            onPress={() => open(p.id, "1")}
                          />
                        </View>
                      ) : (
                        <View style={{ flex: 1 }}>
                          <Button
                            label="View"
                            small
                            variant="outline"
                            onPress={() => open(p.id)}
                          />
                        </View>
                      )}
                      {phase === "past" && (
                        <View style={{ flex: 1 }}>
                          <Button
                            label="Use again"
                            small
                            variant="outline"
                            onPress={() =>
                              void run(async () => {
                                const copied = await changeTrip((all) =>
                                  duplicateTrip(p.id, all),
                                );
                                open(copied.id, "1");
                              })
                            }
                          />
                        </View>
                      )}
                      <View style={{ flex: 1 }}>
                        <Button
                          label="Delete"
                          small
                          variant="ghost"
                          onPress={() => remove(p)}
                        />
                      </View>
                    </View>
                  </Card>
                );
              })}
            </View>
          );
        })}
      </View>
      <Row
        title="My details"
        subtitle="Name, phone, car and who to text, filled in for you"
        icon={UserRound}
        onPress={() => router.push("/profile")}
      />
    </Screen>
  );
}
