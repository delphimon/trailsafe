import { useEffect } from "react";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { isTripReminder } from "@/lib/reminder-reconciliation";

/** Opens the trip when its reminder is tapped, including when the tap launched the app. */
export function useReminderTaps() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (
      !response ||
      response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER
    )
      return;
    const data = response.notification.request.content.data;
    if (!isTripReminder(data) || typeof data?.planId !== "string") return;
    Notifications.clearLastNotificationResponse();
    router.push({ pathname: "/plans/[id]", params: { id: data.planId } });
  }, [response]);
}
