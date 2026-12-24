import { test } from "node:test";
import assert from "node:assert/strict";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { endSession, replaceSession } from "../../src/services/session-cache";
import type { User } from "../../shared/contracts";

const user: User = {
  id: "worker",
  username: "worker",
  name: "Test",
  phone: "",
  role: "SALE",
  machineAssigned: "",
  avatarRegistryId: null,
  active: true,
  version: 1,
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
};

test("login and logout update the subscribed observer without waiting for polling", () => {
  const client = new QueryClient();
  const key = ["session"];
  client.setQueryData(key, null);
  const observer = new QueryObserver<User | null>(client, {
    queryKey: key,
    queryFn: async () => null,
    staleTime: Infinity,
  });
  const unsubscribe = observer.subscribe(() => {});
  try {
    const live = client.getQueryCache().find({ queryKey: key });
    client.setQueryData(["customers"], { value: "old" });
    replaceSession(client, user);
    assert.deepEqual(observer.getCurrentResult().data, user);
    assert.equal(client.getQueryCache().find({ queryKey: key }), live);
    assert.equal(client.getQueryData(["customers"]), undefined);
    client.setQueryData(["notifications"], { value: "old" });
    endSession(client);
    assert.equal(observer.getCurrentResult().data, null);
    assert.equal(client.getQueryCache().find({ queryKey: key }), live);
    assert.equal(client.getQueryData(["notifications"]), undefined);
  } finally {
    unsubscribe();
    client.clear();
  }
});
