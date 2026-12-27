import { useState, useCallback } from "react";
import { Stack } from "expo-router";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { View } from "react-native";
import { useStore } from "@/state/store";
import { useApp } from "@/state/app";
import { emptyProfile, type Profile as ProfileData } from "@/lib/plans";
import {
  Button,
  Card,
  Chip,
  Field,
  Kicker,
  Note,
  Screen,
  T,
  fonts,
  useThemeStyles,
} from "@/components/trailsafe/ui";
export default function Profile() {
  const { data, ready, error } = useStore();
  if (!ready || error)
    return (
      <Screen title="My Details" back>
        <Note>{error || "Loading saved profile…"}</Note>
      </Screen>
    );
  return <ProfileEditor initial={data.profile} />;
}
function ProfileEditor({ initial }: { initial: ProfileData }) {
  const { C, s } = useThemeStyles();
  const { data, update, ready, error } = useStore();
  const { run, notify, setDialog } = useApp();
  const [profile, setProfile] = useState(initial);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(profile) !== JSON.stringify(data.profile);
  const discard = useCallback(() => setProfile(data.profile), [data.profile]);
  useUnsavedChanges(
    dirty,
    discard,
    "Save your details before leaving to keep these changes.",
  );
  return (
    <Screen
      title="My Details"
      subtitle="Filled in for you on every new plan"
      back
    >
      <Stack.Screen options={{ gestureEnabled: !dirty }} />
      <Note>
        Saved only on this phone. Everything here is optional, and plans you’ve
        already made don’t change.
      </Note>
      <View style={{ marginTop: 20 }}>
        <Field
          label="Your name"
          value={profile.travelerName}
          onChangeText={(v) => setProfile((p) => ({ ...p, travelerName: v }))}
        />
        <Field
          label="Your phone"
          value={profile.travelerPhone}
          onChangeText={(v) => setProfile((p) => ({ ...p, travelerPhone: v }))}
          keyboardType="phone-pad"
        />
        <View style={{ marginTop: 24 }}>
          <Kicker>Who should we text?</Kicker>
          <Field
            label="Contact name"
            value={profile.defaultTrustedContactName}
            onChangeText={(v) =>
              setProfile((p) => ({ ...p, defaultTrustedContactName: v }))
            }
          />
          <Field
            label="Contact phone"
            value={profile.defaultTrustedContactPhone}
            onChangeText={(v) =>
              setProfile((p) => ({ ...p, defaultTrustedContactPhone: v }))
            }
            keyboardType="phone-pad"
          />
        </View>
      </View>

      <Kicker>Your cars</Kicker>
      <View style={{ marginBottom: 12 }}>
        <Note>
          Rescuers look for your car at the trailhead first. Save two and you
          can pick one for each trip.
        </Note>
      </View>

      <Card>
        <T
          style={{
            fontFamily: fonts.bold,
            fontSize: 16,
            color: C.heading,
            marginBottom: 12,
          }}
        >
          Car 1
        </T>
        <Field
          label="Car 1: Color, make, model"
          placeholder="e.g. Silver Subaru Outback"
          value={profile.vehicle}
          onChangeText={(v) => setProfile((p) => ({ ...p, vehicle: v }))}
        />
        <Field
          label="Car 1: License plate and state"
          placeholder="e.g. WA ABC123"
          value={profile.plate}
          onChangeText={(v) => setProfile((p) => ({ ...p, plate: v }))}
        />
      </Card>

      <Card>
        <T
          style={{
            fontFamily: fonts.bold,
            fontSize: 16,
            color: C.heading,
            marginBottom: 12,
          }}
        >
          Car 2
        </T>
        <Field
          label="Car 2: Color, make, model"
          placeholder="e.g. Blue Rivian R1S"
          value={profile.vehicle2}
          onChangeText={(v) => setProfile((p) => ({ ...p, vehicle2: v }))}
        />
        <Field
          label="Car 2: License plate and state"
          placeholder="e.g. WA XYZ789"
          value={profile.plate2}
          onChangeText={(v) => setProfile((p) => ({ ...p, plate2: v }))}
        />
      </Card>

      <Kicker>Medical</Kicker>
      <View style={{ marginTop: 8 }}>
        <Field
          label="Medical conditions"
          value={profile.medical}
          multiline
          onChangeText={(v) => setProfile((p) => ({ ...p, medical: v }))}
        />
      </View>
      <Kicker>What you usually carry</Kicker>
      <View style={s.wrap}>
        {["Phone", "Satellite messenger", "PLB", "Radio", "Other"].map((c) => (
          <Chip
            key={c}
            label={c}
            selected={profile.comms.includes(c)}
            onPress={() =>
              setProfile((p) => ({
                ...p,
                comms: p.comms.includes(c)
                  ? p.comms.filter((x) => x !== c)
                  : [...p.comms, c],
              }))
            }
          />
        ))}
      </View>
      <View style={{ marginTop: 22, gap: 12 }}>
        <Button
          label={busy ? "Saving…" : "Save my details"}
          disabled={!ready || !!error || busy}
          onPress={() =>
            void run(async () => {
              setBusy(true);
              try {
                await update((d) => ({ ...d, profile }));
                notify("Saved on this phone");
              } finally {
                setBusy(false);
              }
            })
          }
        />
        <Button
          label="Delete my details"
          variant="outline"
          onPress={() =>
            setDialog({
              title: "Delete my details?",
              message:
                "This clears your name, phone, cars and contact. Saved trip plans keep what’s already in them.",
              confirmLabel: "Delete details",
              onConfirm: async () => {
                await update((d) => ({ ...d, profile: emptyProfile }));
                setProfile(emptyProfile);
              },
            })
          }
        />
      </View>
    </Screen>
  );
}
