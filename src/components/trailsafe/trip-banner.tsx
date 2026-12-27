import { View } from "react-native";
import { router } from "expo-router";
import { Check } from "./icons";
import { useApp } from "@/state/app";
import { useStore } from "@/state/store";
import { useNow } from "@/hooks/use-now";
import { useTripActions } from "@/hooks/use-trip-actions";
import {
  contactName,
  formatWhen,
  nextLiveTrip,
  planName,
  tripPhase,
} from "@/lib/plans";
import { Button, Callout, Card, Heading, Note } from "./ui";

/** The trip that is under way or overdue, at the top of the first screen. Otherwise nothing. */
export function TripBanner() {
  const { data } = useStore();
  const { run } = useApp();
  const { backSafe } = useTripActions();
  const now = useNow();
  const trip = nextLiveTrip(data.plans, now);
  const phase = trip && tripPhase(trip, now);
  if (!trip || (phase !== "active" && phase !== "overdue")) return null;
  return (
    <Card>
      {phase === "overdue" && (
        <Callout critical title="Your check-in time has passed">
          {`If you’re safe, tell ${contactName(trip)} now. They may be about to call 911.`}
        </Callout>
      )}
      <Heading>{planName(trip)}</Heading>
      <Note>{`Back by ${formatWhen(trip.returnDate, trip.returnTime)}`}</Note>
      <View style={{ marginTop: 12, gap: 8 }}>
        <Button
          label="I’m back safe"
          icon={Check}
          onPress={() => void run(() => backSafe(trip))}
        />
        <Button
          label="View trip plan"
          variant="outline"
          onPress={() =>
            router.push({ pathname: "/plans/[id]", params: { id: trip.id } })
          }
        />
      </View>
    </Card>
  );
}
