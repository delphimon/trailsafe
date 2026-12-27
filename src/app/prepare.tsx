import { View, Linking } from "react-native";
import { ExternalLink } from "@/components/trailsafe/icons";
import library from "@/content/library.json";
import { WASHINGTON_REGION } from "@/content/regions";
import { useStore } from "@/state/store";
import { useApp } from "@/state/app";
import { useNow } from "@/hooks/use-now";
import {
  checklistIsFromEarlierTrip,
  freshChecklist,
  toggleChecklist,
} from "@/lib/checklist";
import { TripBanner } from "@/components/trailsafe/trip-banner";
import {
  Button,
  Callout,
  Card,
  CheckItem,
  type CheckItemDetails,
  Chip,
  Kicker,
  Note,
  Row,
  Screen,
  useThemeStyles,
} from "@/components/trailsafe/ui";
export default function Prepare() {
  const { s } = useThemeStyles();
  const now = useNow();
  const { data, update, ready, error } = useStore(),
    { run, setDialog } = useApp();
  const startFresh = () =>
    update((d) => ({ ...d, checklist: freshChecklist(d) }));
  const section = (
    title: string,
    prefix: string,
    items: CheckItemDetails[],
  ) => {
    const keyed = items.map((item) => ({ item, key: `${prefix}:${item.id}` }));
    const done = keyed.filter(({ key }) =>
      data.checklist.checks.includes(key),
    ).length;
    return (
      <View key={prefix}>
        <Kicker>{`${title} · ${done} of ${items.length}`}</Kicker>
        <Card style={{ paddingVertical: 0 }}>
          {keyed.map(({ item, key }) => (
            <CheckItem
              key={key}
              item={item}
              checked={data.checklist.checks.includes(key)}
              onToggle={() =>
                void run(() =>
                  update((d) => ({ ...d, checklist: toggleChecklist(d, key) })),
                )
              }
            />
          ))}
        </Card>
      </View>
    );
  };

  return (
    <Screen title="Prepare" subtitle="Check off what’s in your pack">
      <TripBanner />
      {checklistIsFromEarlierTrip(data, now.getTime()) && (
        <Card>
          <Callout title="Packing for a new trip?">
            These ticks are from an earlier one.
          </Callout>
          <Button
            label="Start a fresh list"
            onPress={() => void run(startFresh)}
          />
        </Card>
      )}
      <View style={s.wrap}>
        <Chip
          tight
          label="Day hike"
          selected={data.tripDuration === "day"}
          onPress={() =>
            void run(() => update((d) => ({ ...d, tripDuration: "day" })))
          }
        />
        <Chip
          tight
          label="Overnight"
          selected={data.tripDuration === "overnight"}
          onPress={() =>
            void run(() => update((d) => ({ ...d, tripDuration: "overnight" })))
          }
        />
        <Chip
          tight
          label="+ Snow or winter"
          selected={data.winterConditions}
          onPress={() =>
            void run(() =>
              update((d) => ({ ...d, winterConditions: !d.winterConditions })),
            )
          }
        />
      </View>
      {(!ready || error) && <Note>{error || "Loading saved checklist…"}</Note>}
      {section("Ten Essentials", "essential", library.ESSENTIALS)}
      {data.tripDuration === "overnight" &&
        section(
          library.ADD_ONS.overnight.title,
          "addon:overnight",
          library.ADD_ONS.overnight.items,
        )}
      {data.winterConditions &&
        section(
          library.ADD_ONS.winter.title,
          "addon:winter",
          library.ADD_ONS.winter.items,
        )}
      {section("Your phone", "phone", library.PHONE_CHECKLIST)}
      <Button
        label="Start a fresh list"
        variant="ghost"
        onPress={() =>
          setDialog({
            title: "Start a fresh list?",
            message: "This clears every tick. Your saved trip plans stay.",
            confirmLabel: "Clear the ticks",
            onConfirm: startFresh,
          })
        }
      />
      <Kicker>Know before you go</Kicker>
      <Card>
        {WASHINGTON_REGION.resources
          .filter((r) => r.cat === "conditions" || r.cat === "wildlife")
          .map((r) => (
            <Row
              key={r.url}
              title={r.name}
              subtitle={r.note}
              icon={ExternalLink}
              onPress={() => void run(() => Linking.openURL(r.url))}
            />
          ))}
      </Card>
      <Note>
        These links need Internet and open your browser. TrailSafe doesn’t fetch
        or store live conditions.
      </Note>
    </Screen>
  );
}
