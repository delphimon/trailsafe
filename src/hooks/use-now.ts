import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";

/** The time, refreshed every half minute while this screen is in front. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
      const timer = setInterval(() => setNow(new Date()), 30000);
      return () => clearInterval(timer);
    }, []),
  );
  return now;
}
