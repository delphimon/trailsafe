/**
 * @file store.tsx
 * @description Centralized React state store backed by serialized AsyncStorage persistence.
 *
 * Architecture & Concurrency:
 * 1. Serialized Promise Queue: All mutations run sequentially through an internal `queue` promise ref.
 *    This prevents race conditions, partial writes, and read-modify-write corruption across rapid updates.
 * 2. Write Guard (`writable`): If AsyncStorage read fails on startup (e.g. damaged JSON), `writable`
 *    remains false and mutations reject immediately, guaranteeing user data is never accidentally wiped.
 * 3. Durable State Propagation: State updates only update React state after `AsyncStorage.setItem()` succeeds.
 * 4. Reminders never hold up data: loading and saving finish without waiting for the notification system,
 *    which can take seconds to answer or not answer at all. Its result is reported separately.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  initialData,
  parseStoredData,
  STORAGE_KEY,
  type StoredData,
} from "@/lib/persistence";

import { reconcileTripReminders } from "@/lib/notifications";
import { type ReminderStatus } from "@/lib/reminder-reconciliation";
import { commitTripCommand, type TripCommand } from "@/lib/trip-commands";
import { type TripPlan } from "@/lib/plans";

/** Store context value contract. */
type Store = {
  /** In-memory snapshot of local app data. */
  data: StoredData;
  reminderStatus: ReminderStatus;
  changeTrip: (command: TripCommand) => Promise<TripPlan>;
  /** True when initial load from AsyncStorage has finished. */
  ready: boolean;
  /** Error message if loading or parsing failed, or null if healthy. */
  error: string | null;
  /** Queues a state updater function and persists the result to AsyncStorage. */
  update: (fn: (s: StoredData) => StoredData) => Promise<void>;
  /** Asks for notification permission if a saved trip wants reminders. Call after the person acts. */
  allowReminders: () => void;
  /** Clears AsyncStorage and resets in-memory data to initial blank state. */
  reset: () => Promise<void>;
};

const Context = createContext<Store | null>(null);

/**
 * Root context provider for TrailSafe persistent state.
 */
export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState(initialData),
    [ready, setReady] = useState(false),
    [error, setError] = useState<string | null>(null);
  const [reminderStatus, setReminderStatus] = useState<ReminderStatus>("idle");
  const reminderQueue = useRef<Promise<void>>(Promise.resolve());
  const reminderRun = useRef(0);
  const reconcile = (plans: TripPlan[], request = false) => {
    const run = ++reminderRun.current;
    const isCurrent = () => run === reminderRun.current;
    reminderQueue.current = reminderQueue.current.then(async () => {
      if (!isCurrent() && !request) return;
      const work = reconcileTripReminders(plans, request, isCurrent).then(
        (status) => {
          if (isCurrent()) setReminderStatus(status);
        },
        () => {
          if (isCurrent()) setReminderStatus("failed");
        },
      );
      // A silent notification system must not block later changes. A permission prompt may wait.
      if (request) return work;
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        work,
        new Promise<void>((resolve) => {
          timer = setTimeout(resolve, 10000);
        }),
      ]);
      clearTimeout(timer);
    });
  };
  const current = useRef(initialData),
    queue = useRef<Promise<void>>(Promise.resolve()),
    writable = useRef(false);
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!alive) return;
        const next = raw ? parseStoredData(raw) : initialData;
        current.current = next;
        setData(next);
        writable.current = true;
        reconcile(next.plans);
      })
      .catch((e) => {
        if (alive) setError(e.message || "Could not load saved data.");
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);
  const update = (fn: (s: StoredData) => StoredData) => {
    const op = queue.current.then(async () => {
      if (!writable.current)
        throw new Error(
          "Saved data is unavailable. Existing data has not been overwritten.",
        );
      const before = current.current;
      const next = fn(before);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      current.current = next;
      setData(next);
      if (next.plans !== before.plans) reconcile(next.plans);
    });
    queue.current = op.catch(() => {});
    return op;
  };
  const reset = () => {
    const op = queue.current.then(async () => {
      await AsyncStorage.removeItem(STORAGE_KEY);
      current.current = initialData;
      setData(initialData);
      setError(null);
      writable.current = true;
      reconcile([]);
    });
    queue.current = op.catch(() => {});
    return op;
  };
  return (
    <Context.Provider
      value={{
        data,
        ready,
        error,
        update,
        reset,
        reminderStatus,
        allowReminders: () => {
          const plans = current.current.plans;
          if (plans.some((p) => p.status === "current" && p.remind))
            reconcile(plans, true);
        },
        changeTrip: (command) => commitTripCommand(update, command),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useStore() {
  const value = useContext(Context);
  if (!value) throw new Error("Store missing");
  return value;
}
