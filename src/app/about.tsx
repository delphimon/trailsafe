import { WASHINGTON_REGION } from "@/content/regions";
import {
  Button,
  Callout,
  Card,
  Heading,
  Kicker,
  Note,
  Row,
  Screen,
  T,
} from "@/components/trailsafe/ui";
import { useApp } from "@/state/app";
import { useStore } from "@/state/store";
import { tripPhase } from "@/lib/plans";
import Constants from "expo-constants";
import { router } from "expo-router";
import * as Updates from "expo-updates";
import {
  ExternalLink,
  MessageSquare,
  RefreshCw,
  Trash2,
  UserRound,
} from "@/components/trailsafe/icons";
import { useState } from "react";
import { Linking, Platform, View } from "react-native";
import { shouldInitializeCrashDiagnostics } from "@/lib/diagnostics";

export default function About() {
  const { reset, error, reminderStatus, data } = useStore(),
    { run, notify, setDialog } = useApp();
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const appVersion = Constants.expoConfig?.version || "0.1.0";
  const buildNumber =
    Platform.OS === "ios"
      ? // The installed build's own number; app.json's copy goes stale when EAS counts builds.
        Constants.platform?.ios?.buildNumber || "1"
      : Platform.OS === "android"
        ? String(Constants.platform?.android?.versionCode || 1)
        : "web";
  const isOtaEnabled = Platform.OS !== "web" && Updates.isEnabled;
  const liveTrip = data.plans.some((p) =>
    ["active", "overdue"].includes(tripPhase(p)),
  );
  const checkForUpdates = async () => {
    if (liveTrip) {
      notify("Finish your trip before updating the app.");
      return;
    }
    setCheckingUpdate(true);
    try {
      const check = await Updates.checkForUpdateAsync();
      if (check.isAvailable) {
        setDialog({
          title: "Update Available",
          message:
            "A new update was found for this app. Download and apply the update now?",
          confirmLabel: "Download & Restart",
          onConfirm: async () => {
            notify("Downloading update…");
            await Updates.fetchUpdateAsync();
            await Updates.reloadAsync();
          },
        });
      } else {
        notify("You have the latest version.");
      }
    } catch (err) {
      notify(`Check failed: ${(err as Error).message}`);
    } finally {
      setCheckingUpdate(false);
    }
  };
  return (
    <Screen
      back={true}
      title="About"
      subtitle="Center for Adventure Leadership and this app"
    >
      <Kicker>Organization</Kicker>
      <Card>
        <Heading>About TrailSafe</Heading>
        <T>
          TrailSafe is an offline wilderness-safety companion released by the
          Center for Adventure Leadership, whose mission is to train adults to
          be safe and effective adventure leaders for youth.
        </T>
        <Row
          title="adventureleader.org"
          subtitle="Training, Wilderness First Aid classes, and contact"
          icon={ExternalLink}
          onPress={() =>
            void run(() => Linking.openURL("https://adventureleader.org/"))
          }
        />
      </Card>
      <Note>
        External links require Internet. The Center for Adventure Leadership is
        not an emergency service — in an emergency, call or text 911.
      </Note>
      <Kicker>Important</Kicker>
      <Callout critical title="This app is not monitored">
        Nobody is watching your location or trip plans. TrailSafe doesn’t alert
        anyone automatically. In an emergency, call or text 911.
      </Callout>
      <Callout title="Search and rescue is free">
        Don’t delay calling 911 because of cost. {WASHINGTON_REGION.sarCostNote}
      </Callout>
      <Kicker>Privacy</Kicker>
      <Card>
        <T>
          Your trip plans, profile, and checklists are stored locally. No
          accounts, advertising, or behavioral analytics.{" "}
          {shouldInitializeCrashDiagnostics()
            ? "This pre-release build enables Bugsnag crash diagnostics to help fix bugs."
            : "Crash diagnostics are disabled in this build."}{" "}
          No cloud database or background location tracking. The Center for
          Adventure Leadership does not receive your location or trip
          information.
          {isOtaEnabled &&
            " When you’re online, the app checks Expo’s update service for a newer version."}
        </T>
        <T style={{ marginTop: 12 }}>
          Information is handed to other apps only when you copy, share, open
          Maps, or start a call or text. Your device’s backup settings may
          include local app data. Location fixes are kept in memory and are not
          saved with your plans.
        </T>
        <Row
          title="My details"
          subtitle="Name, phone, car and who to text"
          icon={UserRound}
          onPress={() => router.push("/profile")}
        />
        <Row
          title="Privacy policy"
          subtitle="Offline policy & adventureleader.org/privacy link"
          icon={ExternalLink}
          onPress={() => router.push("/privacy")}
        />
      </Card>
      {error && (
        <Callout critical title="Saved data unavailable">
          {error} Emergency tools and offline guides are still available.
          Deleting all local data below also clears the preserved unreadable
          data.
        </Callout>
      )}
      <Button
        label="Delete all local data"
        variant="outline"
        icon={Trash2}
        onPress={() =>
          setDialog({
            title: "Delete all local data?",
            message:
              "This removes all saved plans, profile details, checklist progress, and coordinate preferences from this app. Copies you previously shared remain with their recipients.",
            confirmLabel: "Delete all data",
            onConfirm: reset,
          })
        }
      />
      {reminderStatus === "failed" && (
        <Callout title="Reminder cleanup needs attention">
          Could not reconcile local reminders. Reopen TrailSafe to retry and
          check your device’s notification settings.
        </Callout>
      )}
      <Kicker>Content & sources</Kicker>
      <Card>
        <Heading>TrailSafe</Heading>
        <T>Safety guidance is built into the app and works offline.</T>
        <T style={{ marginTop: 12 }}>
          Guidance draws on and cites public material from authoritative
          sources, including King County Search & Rescue, King County 911, the
          Northwest Avalanche Center, the CDC, and the National Weather Service.
          Cited organizations did not create, sponsor, or endorse TrailSafe.
        </T>
        <T style={{ marginTop: 12 }}>
          This app is an educational aid, not a substitute for training or
          instructions from 911 and rescuers.
        </T>
        <Row
          title="Source directory"
          subtitle="Local SAR, 911, conditions, and specialist resources"
          icon={ExternalLink}
          onPress={() => router.push("/resources")}
        />
      </Card>
      <Kicker>Version & feedback</Kicker>
      <Card>
        <T selectable testID="build-version">
          {`TrailSafe ${appVersion} (${buildNumber})`}
        </T>
        <Row
          title="Send feedback"
          subtitle="Opens our contact page. Mention the version above."
          icon={MessageSquare}
          onPress={() =>
            void run(() =>
              Linking.openURL("https://adventureleader.org/contact"),
            )
          }
        />
        {isOtaEnabled && (
          <View style={{ marginTop: 10 }}>
            <Button
              label={checkingUpdate ? "Checking…" : "Check for Updates"}
              icon={RefreshCw}
              variant="outline"
              small
              disabled={checkingUpdate}
              onPress={() => void run(checkForUpdates)}
            />
          </View>
        )}
      </Card>
    </Screen>
  );
}
