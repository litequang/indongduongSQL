import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import type { Request, Response } from "express";
import type { Pool } from "mysql2/promise";
import {
  createApiMetrics,
  readPoolMetrics,
} from "../../server/services/operations";

test("API metrics count completed responses once, measure actual durations, and expire old buckets", () => {
  let wall = 6_000_000;
  let monotonic = 100;
  const metrics = createApiMetrics(
    () => wall,
    () => monotonic,
  );
  function response(statusCode: number) {
    const emitter = Object.assign(new EventEmitter(), {
      statusCode,
      writableFinished: false,
    });
    metrics.middleware(
      {} as Request,
      emitter as unknown as Response,
      () => undefined,
    );
    return emitter;
  }
  const success = response(200);
  monotonic += 40;
  const serverError = response(503);
  monotonic += 30;
  success.writableFinished = true;
  success.emit("finish");
  success.emit("close");
  assert.equal(metrics.snapshot().inFlight, 1);
  monotonic += 20;
  serverError.writableFinished = true;
  serverError.emit("finish");
  serverError.emit("close");
  const aborted = response(200);
  monotonic += 15;
  aborted.emit("close");
  assert.deepEqual(metrics.snapshot(), {
    windowMinutes: 15,
    completed: 2,
    errors5xx: 1,
    aborted: 1,
    inFlight: 0,
    meanMs: 60,
    maxMs: 70,
  });
  wall += 15 * 60_000;
  assert.deepEqual(metrics.snapshot(), {
    windowMinutes: 15,
    completed: 0,
    errors5xx: 0,
    aborted: 0,
    inFlight: 0,
    meanMs: null,
    maxMs: null,
  });
});

test("pool metrics expose only bounded aggregate counts, gracefully handle incompatible driver", () => {
  const config = { DB_POOL_LIMIT: 4, DB_POOL_QUEUE_LIMIT: 20 };
  const pool = {
    pool: {
      _allConnections: { length: 4 },
      _freeConnections: { length: 1 },
      _connectionQueue: { length: 9 },
      config: { secret: "never returned" },
    },
  } as unknown as Pool;
  assert.deepEqual(readPoolMetrics(pool, config), {
    connectionLimit: 4,
    queueLimit: 20,
    open: 4,
    idle: 1,
    inUse: 3,
    waiting: 9,
  });
  assert.deepEqual(readPoolMetrics({} as Pool, config), {
    connectionLimit: 4,
    queueLimit: 20,
    open: null,
    idle: null,
    inUse: null,
    waiting: null,
  });
});
