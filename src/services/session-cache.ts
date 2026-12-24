import type { QueryClient } from "@tanstack/react-query";
import type { User } from "../../shared/contracts";
import { setCsrfToken } from "./api";

export function replaceSession(client: QueryClient, user: User | null) {
  // Keep the exact Query observed by AuthProvider so login/logout is visible
  // immediately, independent of refetch timers. Cancel reads and remove the
  // old account's other cached data before publishing the new identity.
  void client.cancelQueries();
  client.removeQueries({ predicate: (q) => q.queryKey[0] !== "session" });
  client.getMutationCache().clear();
  client.setQueryData(["session"], user);
}

/** A server-confirmed session revocation must immediately clear local identity. */
export function endSession(client: QueryClient) {
  setCsrfToken("");
  replaceSession(client, null);
}
