import { WASHINGTON_REGION } from "@/content/regions";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  Clock,
  Compass,
  HeartPulse,
  Info,
  Mountain,
  Users,
} from "@/components/trailsafe/icons";
import {
  useThemeStyles,
  Button,
  Callout,
  fonts,
  Kicker,
  Note,
  Row,
  Screen,
  T,
} from "@/components/trailsafe/ui";
import { EmergencyActions } from "@/components/trailsafe/emergency-actions";
import { getReleaseChannel } from "@/lib/diagnostics";
import { LocationCard } from "@/components/trailsafe/location-card";
const choices = [
  { id: "g-lost", title: "Lost / off route", icon: Compass },
  { id: "g-injured", title: "Injured or sick", icon: HeartPulse },
  { id: "g-stranded", title: "Can’t continue / stranded", icon: Mountain },
  { id: "g-missing-split", title: "Someone missing / overdue", icon: Users },
  { id: "g-other", title: "Other emergency", icon: Info },
];
const testing = getReleaseChannel() !== "production";
export default function Emergency() {
  const { C } = useThemeStyles();
  const { back } = useLocalSearchParams<{ back?: string }>();
  return (
    <Screen
      title="Need Help?"
      subtitle="Call if you can, text if you can’t"
      back={back === "1"}
    >
      <EmergencyActions />
      {testing && (
        <T
          style={{
            fontFamily: fonts.bold,
            fontSize: 13,
            lineHeight: 19,
            color: C.orangeDark,
            marginTop: 10,
          }}
        >
          Test version: these buttons reach the real 911. Please don’t try them
          out.
        </T>
      )}
      <LocationCard />
      <Callout title="No signal?">
        Try 911 anyway: your phone can use any carrier’s network. If nothing
        connects, iPhone 14 and later can text 911 by satellite. Go outside with
        a clear view of the sky, call 911, then tap Emergency Text via
        Satellite.
      </Callout>
      <Button
        label="Help for someone who isn’t with me"
        variant="outline"
        onPress={() =>
          router.push({
            pathname: "/emergency-message",
            params: { kind: "elsewhere" },
          })
        }
      />
      <Kicker>What happened?</Kicker>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {choices.map((c, i) => (
          <Pressable
            accessibilityRole="button"
            key={c.id}
            onPress={() =>
              router.push({ pathname: "/article/[id]", params: { id: c.id } })
            }
            style={({ pressed }) => ({
              width: i === 4 ? "100%" : "48%",
              flexGrow: 1,
              minHeight: i === 4 ? 54 : 106,
              padding: 14,
              borderWidth: 1.5,
              borderColor: C.line,
              borderRadius: 10,
              backgroundColor: C.cardBg,
              gap: 10,
              flexDirection: i === 4 ? "row" : "column",
              alignItems: i === 4 ? "center" : "flex-start",
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <c.icon size={22} color={C.green} />
            <T
              style={{
                fontFamily: fonts.bold,
                fontSize: 13,
                lineHeight: 19,
                flexShrink: 1,
              }}
            >
              {c.title}
            </T>
          </Pressable>
        ))}
      </View>
      <Kicker>While you wait</Kicker>
      <Row
        title="Waiting for rescue"
        subtitle="What to do after you’ve called for help"
        icon={Clock}
        onPress={() =>
          router.push({
            pathname: "/article/[id]",
            params: { id: "g-waiting" },
          })
        }
      />
      <View style={{ marginTop: 20, gap: 8 }}>
        <Note>
          Text 911 opens Messages with your location filled in, and you tap
          Send. If the text bounces back, it did not reach 911: call, or try
          again from another spot.
        </Note>
        <Note>Don’t wait because of cost. {WASHINGTON_REGION.sarCostNote}</Note>
      </View>
    </Screen>
  );
}
