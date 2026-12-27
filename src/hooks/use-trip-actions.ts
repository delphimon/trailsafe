import { Platform } from "react-native";
import * as SMS from "expo-sms";
import { useApp } from "@/state/app";
import { useStore } from "@/state/store";
import {
  buildPlanText,
  buildSafeReturnDraft,
  completeTrip,
  contactName,
  markShared,
  type TripPlan,
} from "@/lib/plans";

/** The two messages people send: "here's my plan" and "I'm back safe". The person always taps Send. */
export function useTripActions() {
  const { share, notify, setDialog } = useApp();
  const { changeTrip, allowReminders } = useStore();

  /** Returns false only when the person clearly backed out of sending. */
  const compose = async (plan: TripPlan, text: string, title: string) => {
    if (Platform.OS !== "web" && (await SMS.isAvailableAsync())) {
      const phone = plan.trustedContactPhone.trim();
      const { result } = await SMS.sendSMSAsync(phone ? [phone] : [], text);
      return result !== "cancelled";
    }
    await share(text, title);
    return true;
  };

  /** Opens the plan as a text to the contact. The plan must already be saved. */
  const textPlan = async (plan: TripPlan) => {
    const sent = await compose(plan, buildPlanText(plan), "My trip plan");
    if (sent) await changeTrip((plans) => markShared(plan.id, plans));
    else
      setDialog({
        title: "Your plan wasn’t sent",
        message: `It’s saved on this phone, but ${contactName(plan)} doesn’t have it yet.`,
        confirmLabel: "Try again",
        cancelLabel: "Not now",
        onConfirm: () => textPlan(plan),
      });
    // Asked after the message, so the permission prompt never covers it.
    allowReminders();
  };

  const textBackSafe = async (plan: TripPlan) => {
    const sent = await compose(
      plan,
      buildSafeReturnDraft(plan),
      "I’m back safe",
    );
    if (!sent)
      setDialog({
        title: "Your text wasn’t sent",
        message: `${contactName(plan)} may still think you’re out there. Let them know you’re safe.`,
        confirmLabel: "Try again",
        cancelLabel: "I’ll tell them myself",
        onConfirm: () => textBackSafe(plan),
      });
  };

  /** The one way a trip ends: close it here, then open the text that tells the contact. */
  const backSafe = async (plan: TripPlan) => {
    const saved = await changeTrip((plans) => completeTrip(plan.id, plans));
    notify("Trip finished. Now send the text.");
    await textBackSafe(saved);
  };

  return { textPlan, textBackSafe, backSafe };
}
