/**
 * @file use-location.ts
 * @description Automatic foreground location acquisition hook with battery and privacy safeguards.
 *
 * Operational Principles:
 * 1. Automatic On-Screen Start: Location acquisition automatically initiates when the emergency screen mounts.
 *    No manual "Get Location" button is needed or expected by hikers under extreme stress.
 * 2. Foreground-Only: Watches are strictly active while the app is foregrounded and active (`AppState === 'active'`).
 *    Backgrounding the app or navigating away immediately tears down GPS hardware subscriptions to conserve battery.
 * 3. Platform Geolocation Isolation: On web, uses `navigator.geolocation` directly to bypass Expo SDK 57's
 *    known web adapter watch ID collision bug while preserving high accuracy and error reporting.
 * 4. Defensive Recovery: Automatically schedules a 30-second backoff retry when satellite visibility is temporarily
 *    lost, rather than leaving the emergency screen stuck in a permanent error state.
 */

import React, {
  useEffect,
  useState,
  createContext,
  useContext,
  useCallback,
  useMemo,
} from "react";
import { AppState, Platform } from "react-native";
import * as Location from "expo-location";
import { Fix, validCoordinates } from "@/lib/coordinates";

/** Current operational state of the location service. */
export type LocationStatus =
  | "idle" // Location watching has not been requested
  | "ask" // Allowed to look, but the person has not been asked for permission yet
  | "locating" // Acquiring satellite lock or querying provider
  | "located" // Valid, fresh GPS fix received
  | "denied" // Location permission rejected by user or system
  | "disabled" // Device-level location services are turned off
  | "unavailable"; // Provider failed, timed out (15s), or satellite signal lost

/**
 * React hook that manages automatic GPS tracking while an emergency or map surface is visible.
 *
 * @param enabled True to begin active location acquisition; false to stop and release hardware.
 * @param mayAsk True when the person has done something that needs their location. Otherwise the
 *   system permission prompt is held back and the status becomes "ask".
 * @returns Object containing the latest in-memory `fix` and current lifecycle `status`.
 */
export function useAutomaticLocation(
  enabled: boolean,
  mayAsk = true,
): {
  fix: Fix | null;
  status: LocationStatus;
  reducedAccuracy: boolean;
} {
  const [fix, setFix] = useState<Fix | null>(null),
    [status, setStatus] = useState<LocationStatus>("idle"),
    [reducedAccuracy, setReducedAccuracy] = useState(false);
  const [active, setActive] = useState(AppState.currentState === "active"),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) =>
      setActive(s === "active"),
    );
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!enabled || !active) return;
    let cancelled = false;
    let subscription: Location.LocationSubscription | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let recovery: ReturnType<typeof setTimeout> | undefined;
    let hasCachedFix = false;
    const scheduleRecovery = () => {
      clearTimeout(recovery);
      recovery = setTimeout(() => {
        if (!cancelled) setRetry((n) => n + 1);
      }, 30000);
    };
    const unavailable = () => {
      if (cancelled) return;
      if (!hasCachedFix) {
        setStatus("unavailable");
      }
      scheduleRecovery();
    };
    const receive = (
      position: Location.LocationObject,
      options?: { cached?: boolean },
    ) => {
      if (
        cancelled ||
        !validCoordinates(
          position.coords.latitude,
          position.coords.longitude,
        ) ||
        !Number.isFinite(position.timestamp)
      )
        return;
      if (options?.cached) {
        hasCachedFix = true;
      } else {
        clearTimeout(timeout);
        clearTimeout(recovery);
      }
      const { latitude, longitude, accuracy, altitude, altitudeAccuracy } =
        position.coords;
      setFix({
        latitude,
        longitude,
        accuracy,
        timestamp: position.timestamp,
        altitude,
        altitudeAccuracy,
        mocked: position.mocked,
      });
      setStatus("located");
    };
    async function start() {
      setStatus("locating");
      try {
        if (Platform.OS === "web") {
          setReducedAccuracy(false);
          if (!navigator.geolocation) {
            unavailable();
            return;
          }
          // Expo 57's web adapter replaces its subscriber ID with the browser watch ID.
          // Use the browser API here to preserve IDs, precision options, and error callbacks.
          const permission = await navigator.permissions
            ?.query({ name: "geolocation" })
            .catch(() => null);
          if (cancelled) return;
          if (permission?.state === "denied") {
            setStatus("denied");
            return;
          }
          if (permission?.state === "prompt" && !mayAsk) {
            setStatus("ask");
            return;
          }
          timeout = setTimeout(unavailable, 15000);
          const watchId = navigator.geolocation.watchPosition(
            (pos) => receive(pos),
            (error) => {
              if (cancelled) return;
              if (error.code === 1) {
                clearTimeout(timeout);
                clearTimeout(recovery);
                setStatus("denied");
              } else unavailable();
            },
            { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
          );
          subscription = {
            remove: () => navigator.geolocation.clearWatch(watchId),
          };
          return;
        }
        if (!(await Location.hasServicesEnabledAsync())) {
          if (!cancelled) {
            setStatus("disabled");
            scheduleRecovery();
          }
          return;
        }
        let permission = await Location.getForegroundPermissionsAsync();
        if (cancelled) return;
        if (permission.status === "undetermined" && !mayAsk) {
          setStatus("ask");
          return;
        }
        if (permission.status === "undetermined")
          permission = await Location.requestForegroundPermissionsAsync();

        if (cancelled) return;
        if (permission.status !== "granted") {
          setReducedAccuracy(false);
          setStatus("denied");
          return;
        }
        setReducedAccuracy(
          permission.ios?.accuracy === "reduced" ||
            permission.android?.accuracy === "coarse",
        );
        timeout = setTimeout(unavailable, 15000);

        // Query last-known position first without cancelling live-fix timeout
        try {
          const last = await Location.getLastKnownPositionAsync({
            maxAge: 10 * 60 * 1000,
          });
          if (!cancelled && last) {
            receive(last, { cached: true });
          }
        } catch {}

        subscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Highest,
            timeInterval: 5000,
            distanceInterval: 0,
          },
          (pos) => receive(pos),
          unavailable,
        );
        if (cancelled) subscription.remove();
      } catch {
        unavailable();
      }
    }
    void start();
    return () => {
      cancelled = true;
      subscription?.remove();
      clearTimeout(timeout);
      clearTimeout(recovery);
    };
  }, [enabled, active, retry, mayAsk]);
  return { fix, status, reducedAccuracy };
}

type LocationContextType = {
  fix: Fix | null;
  status: LocationStatus;
  reducedAccuracy: boolean;
  /**
   * Uses GPS until the returned function is called. With `ask: false`, a phone that hasn't been
   * asked for permission isn't prompted; the status becomes "ask" so the screen can offer a button.
   */
  requestLocation: (options?: { ask?: boolean }) => () => void;
};

const LocationContext = createContext<LocationContextType | null>(null);

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [requests, setRequests] = useState(0);
  const [asking, setAsking] = useState(0);
  const enabled = requests > 0;

  // The existing hook handles the watch automatically when enabled is true
  const { fix, status, reducedAccuracy } = useAutomaticLocation(
    enabled,
    asking > 0,
  );

  const requestLocation = useCallback(({ ask = true } = {}) => {
    setRequests((n) => n + 1);
    if (ask) setAsking((n) => n + 1);
    return () => {
      setRequests((n) => Math.max(0, n - 1));
      if (ask) setAsking((n) => Math.max(0, n - 1));
    };
  }, []);

  const value = useMemo(
    () => ({ fix, status, reducedAccuracy, requestLocation }),
    [fix, status, reducedAccuracy, requestLocation],
  );

  return (
    <LocationContext.Provider value={value}>
      {children}
    </LocationContext.Provider>
  );
}

export function useLocation() {
  const ctx = useContext(LocationContext);
  if (!ctx)
    throw new Error("useLocation must be used within a LocationProvider");
  return ctx;
}
