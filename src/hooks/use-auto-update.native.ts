import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import * as Updates from "expo-updates";
import { createAutoUpdater, holdUpdates } from "@/lib/auto-update";
import { useStore } from "@/state/store";

const autoUpdate = createAutoUpdater({
  check: async () => (await Updates.checkForUpdateAsync()).isAvailable,
  download: () => Updates.fetchUpdateAsync(),
});

/**
 * Looks for an update in the background when the app opens or comes back to the front. A
 * downloaded update is used the next time the app starts; this never restarts the app.
 */
export function useAutoUpdate() {
  const { ready, data } = useStore();
  const plans = useRef(data.plans);
  useEffect(() => {
    plans.current = data.plans;
  }, [data.plans]);
  useEffect(() => {
    if (!ready || __DEV__ || !Updates.isEnabled) return;
    const run = () => void autoUpdate(holdUpdates(plans.current));
    run();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") run();
    });
    return () => sub.remove();
  }, [ready]);
}
