import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { settingsRepository } from "../repositories/settingsRepository";
import { useAuth } from "./AuthContext";
import type {
  ChangeEntity,
  ChangePage,
  Settings,
} from "../../shared/contracts";
import { api, ApiError } from "../services/api";
import {
  INITIAL_SYNC_KEYS,
  invalidationKeys,
  nextPollDelay,
} from "../services/change-sync";
const Context = createContext<{
  settings: Settings | undefined;
  loading: boolean;
  error: Error | null;
  refresh: () => Promise<unknown>;
  syncConnected: boolean | undefined;
} | null>(null);
export function ConfigProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const client = useQueryClient();
  const interval = useRef(4000);
  const [syncConnected, setSyncConnected] = useState<boolean>();
  const config = useQuery({
    queryKey: ["settings", user?.id],
    queryFn: settingsRepository.get,
    enabled: !!user,
    refetchInterval: 60000,
    refetchIntervalInBackground: false,
  });
  useEffect(() => {
    if (config.data)
      document.documentElement.style.setProperty(
        "--brand-primary",
        config.data.settings.primaryColor,
      );
  }, [config.data]);
  useEffect(() => {
    interval.current = config.data?.settings.pollIntervalMs ?? 4000;
  }, [config.data?.settings.pollIntervalMs]);
  useEffect(() => {
    if (!user) return;
    let cursor: string | undefined;
    let alive = true;
    let running = false;
    let quietPolls = 0;
    let temporaryFailure = false;
    let timer: number | undefined;
    const clearTimer = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = undefined;
    };
    const visibleAndOnline = () => !document.hidden && navigator.onLine;

    // Cancel only reads, never mutations. After the checkpoint (or after a
    // changed record), an already in-flight snapshot could predate the cursor.
    // Cancelling its query result before refetch ensures no event is skipped.
    const refresh = async (keys: string[][]) => {
      const predicate = (query: { queryKey: readonly unknown[] }) =>
        keys.some((key) =>
          key.every((part, index) => query.queryKey[index] === part),
        );
      await client.cancelQueries({ predicate });
      if (!alive) return;
      // Start the fresh read, but do not delay the next heartbeat while a
      // business list or an image-related query refreshes.
      void client.invalidateQueries({ predicate });
    };
    const schedule = () => {
      clearTimer();
      if (!alive || !visibleAndOnline()) return;
      timer = window.setTimeout(
        () => void poll(),
        nextPollDelay(interval.current, quietPolls, temporaryFailure),
      );
    };
    const poll = async () => {
      clearTimer();
      if (!alive || !visibleAndOnline() || running) return;
      running = true;
      const entities = new Set<ChangeEntity>();
      try {
        if (cursor === undefined) {
          try {
            const initial = await api<ChangePage>("/changes?cursor=latest");
            if (!alive) return;
            // Read new snapshots AFTER the committed checkpoint, then consume
            // any changes made during the refresh from the same cursor.
            cursor = initial.cursor;
            await refresh(INITIAL_SYNC_KEYS);
          } catch (error) {
            // Allows a frontend update to overlap an older backend release,
            // without discarding its change history.
            if (!(error instanceof ApiError) || error.status !== 400)
              throw error;
            cursor = "0";
          }
        }
        if (!alive) return;
        let next = cursor;
        let more = true;
        let pages = 0;
        while (alive && more && pages++ < 10) {
          const delta = await api<ChangePage>(`/changes?cursor=${next}`);
          if (!alive) return;
          next = delta.cursor;
          more = delta.hasMore;
          for (const event of delta.changes) entities.add(event.entity);
        }
        if (!alive) return;
        // Coalesce repeated notifications and other invalidations across pages.
        if (entities.size) await refresh(invalidationKeys(entities));
        if (!alive) return;
        cursor = next;
        quietPolls = entities.size || more ? 0 : quietPolls + 1;
        temporaryFailure = false;
        setSyncConnected(true);
      } catch {
        // Do not advance the saved cursor on a failed multi-page poll.
        if (alive) setSyncConnected(false);
        quietPolls = 0;
        temporaryFailure = true;
      } finally {
        running = false;
        schedule();
      }
    };
    const focus = () => {
      if (!visibleAndOnline()) {
        clearTimer();
        return;
      }
      quietPolls = 0;
      temporaryFailure = false;
      void poll();
    };
    window.addEventListener("focus", focus);
    window.addEventListener("online", focus);
    window.addEventListener("offline", focus);
    document.addEventListener("visibilitychange", focus);
    void poll();
    return () => {
      alive = false;
      clearTimer();
      window.removeEventListener("focus", focus);
      window.removeEventListener("online", focus);
      window.removeEventListener("offline", focus);
      document.removeEventListener("visibilitychange", focus);
    };
  }, [user?.id, client]);
  return (
    <Context.Provider
      value={{
        settings: config.data?.settings,
        loading: config.isPending,
        error: config.error,
        refresh: config.refetch,
        syncConnected,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useConfig() {
  const value = useContext(Context);
  if (!value) throw new Error("ConfigProvider missing");
  return value;
}
