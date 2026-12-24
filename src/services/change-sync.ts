import type { ChangeEntity } from "../../shared/contracts";

// Prefixes rather than individual records: list membership and counts can change.
export function invalidationKeys(entities: Iterable<ChangeEntity>): string[][] {
  const seen = new Set<string>();
  const keys: string[][] = [];
  const add = (...key: string[]) => {
    const id = key.join("/");
    if (!seen.has(id)) {
      seen.add(id);
      keys.push(key);
    }
  };
  for (const entity of entities) {
    add(entity);
    if (entity === "users") {
      add("session");
    }
    if (entity === "settings") {
      add("access");
    }
    if (entity === "sales_orders") {
      add("fulfillment", "dispatch-queue");
      add("designer_queue");
      add("notifications");
    }
    if (entity === "production_orders") {
      add("reports");
      add("notifications");
    }
    if (entity === "fulfillment") {
      add("production_orders");
      add("notifications");
    }
  }
  // A whole-entity invalidation already covers an individual query prefix.
  return keys.filter((key) => key.length === 1 || !seen.has(key[0]));
}

export const INITIAL_SYNC_KEYS = invalidationKeys([
  "users",
  "settings",
  "notifications",
  "customers",
  "sales_orders",
  "saved_designs",
  "production_orders",
  "fulfillment",
]);

// Respect the owner's explicit setting. In the default 4s mode, three quiet
// polls permit a modest 8s delay; activity/focus/reconnect returns to 4s.
export function nextPollDelay(
  base: number,
  quietPolls: number,
  failed = false,
) {
  if (failed) return Math.max(base, 10000);
  return quietPolls >= 3 ? Math.max(base, Math.min(base * 2, 10000)) : base;
}
