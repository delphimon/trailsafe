import { useEffect, useRef, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Button, Note, Screen, T } from "@/components/trailsafe/ui";
import { useStore } from "@/state/store";
import { useApp } from "@/state/app";
import {
  activateTrip,
  completeTrip,
  contactName,
  nextLiveTrip,
  planName,
  validatePlan,
} from "@/lib/plans";
import { useTripActions } from "@/hooks/use-trip-actions";

export default function CurrentPlanActionScreen() {
  const { action } = useLocalSearchParams<{ action: string }>();
  const { data, ready, error, changeTrip } = useStore();
  const { notify, setDialog } = useApp();
  const processed = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { textBackSafe } = useTripActions();
  const text = useRef(textBackSafe);
  useEffect(() => {
    text.current = textBackSafe;
  });
  useEffect(() => {
    if (!ready || processed.current === action) return;
    processed.current = action;
    if (error) {
      router.replace("/plans");
      return;
    }
    const target =
      action === "complete"
        ? nextLiveTrip(data.plans)
        : action === "start"
          ? data.plans
              .filter((p) => p.status === "draft")
              .sort((a, b) => b.createdAt - a.createdAt)[0]
          : null;
    if (!target) {
      notify(
        action === "complete"
          ? "You don’t have a trip under way."
          : "You don’t have a saved trip to start.",
      );
      router.replace("/plans");
      return;
    }
    if (
      action === "start" &&
      validatePlan({ ...target, status: "current" }).length > 0
    ) {
      notify("Finish your plan before you start.");
      router.replace({
        pathname: "/plans/[id]",
        params: { id: target.id, edit: "1" },
      });
      return;
    }
    const returnToPlan = () =>
      router.replace({ pathname: "/plans/[id]", params: { id: target.id } });
    setDialog({
      title: action === "complete" ? "Are you back safe?" : "Start this trip?",
      message:
        action === "complete"
          ? `This finishes “${planName(target)}” and opens a text to ${contactName(target)}. You tap Send.`
          : `“${planName(target)}” will show as your trip. Nobody is told until you text them the plan.`,
      confirmLabel: action === "complete" ? "I’m back safe" : "Start trip",
      onCancel: returnToPlan,
      onConfirm: async () => {
        setBusy(true);
        try {
          const saved = await changeTrip((plans) =>
            action === "complete"
              ? completeTrip(target.id, plans)
              : activateTrip(target.id, plans),
          );
          notify(
            action === "complete"
              ? "Trip finished. Now send the text."
              : "Trip started. Text your plan to your contact.",
          );
          router.replace({ pathname: "/plans/[id]", params: { id: saved.id } });
          if (action === "complete") await text.current(saved);
        } finally {
          setBusy(false);
        }
      },
    });
  }, [action, ready, error, data.plans, changeTrip, notify, setDialog]);
  return (
    <Screen title="Trip action">
      <T>
        {busy ? "Saving your trip…" : "Confirm the trip action to continue."}
      </T>
      <Note>Nobody is told until you send them a text.</Note>
      <Button
        label="Return to trip plans"
        disabled={busy}
        onPress={() => {
          setDialog(null);
          router.replace("/plans");
        }}
      />
    </Screen>
  );
}

/** The web preview must also resolve direct voice-action URLs. */
export function generateStaticParams() {
  return [{ action: "start" }, { action: "complete" }];
}
