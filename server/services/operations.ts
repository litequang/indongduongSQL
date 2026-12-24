import type { RequestHandler } from "express";
import type { Pool } from "mysql2/promise";
import type { Config } from "../config";
import { rows } from "../database/pool";
import type { OperationalSnapshot } from "../../shared/operations";

const MINUTE = 60_000;
const WINDOW_MINUTES = 15;
type Bucket = {
  minute: number;
  completed: number;
  errors5xx: number;
  aborted: number;
  sumMs: number;
  maxMs: number;
};

/**
 * Fixed-size ring. No route string, request metadata, payload or per-user
 * records are retained. Only finished responses contribute to latency.
 */
export function createApiMetrics(
  wallTime = Date.now,
  clock = () => performance.now(),
) {
  const buckets: (Bucket | undefined)[] = Array(WINDOW_MINUTES);
  let inFlight = 0;
  function currentBucket() {
    const minute = Math.floor(wallTime() / MINUTE);
    const index = ((minute % WINDOW_MINUTES) + WINDOW_MINUTES) % WINDOW_MINUTES;
    const existing = buckets[index];
    if (existing?.minute === minute) return existing;
    const bucket: Bucket = {
      minute,
      completed: 0,
      errors5xx: 0,
      aborted: 0,
      sumMs: 0,
      maxMs: 0,
    };
    buckets[index] = bucket;
    return bucket;
  }
  const middleware: RequestHandler = (_req, res, next) => {
    const start = clock();
    inFlight++;
    let recorded = false;
    function complete(aborted: boolean) {
      if (recorded) return;
      recorded = true;
      inFlight--;
      const bucket = currentBucket();
      if (aborted) {
        bucket.aborted++;
        return;
      }
      const duration = Math.max(0, clock() - start);
      bucket.completed++;
      if (res.statusCode >= 500 && res.statusCode <= 599) bucket.errors5xx++;
      bucket.sumMs += duration;
      bucket.maxMs = Math.max(bucket.maxMs, duration);
    }
    res.once("finish", () => complete(false));
    res.once("close", () => complete(!res.writableFinished));
    next();
  };
  function snapshot(): OperationalSnapshot["api"] {
    const minute = Math.floor(wallTime() / MINUTE);
    let completed = 0,
      errors5xx = 0,
      aborted = 0,
      sumMs = 0,
      maxMs = 0;
    for (const b of buckets) {
      if (!b || b.minute > minute || b.minute <= minute - WINDOW_MINUTES)
        continue;
      completed += b.completed;
      errors5xx += b.errors5xx;
      aborted += b.aborted;
      sumMs += b.sumMs;
      maxMs = Math.max(maxMs, b.maxMs);
    }
    return {
      windowMinutes: WINDOW_MINUTES,
      completed,
      errors5xx,
      aborted,
      inFlight,
      meanMs: completed ? Math.round(sumMs / completed) : null,
      maxMs: completed ? Math.round(maxMs) : null,
    };
  }
  return { middleware, snapshot };
}

/** mysql2 exposes connection/queue limits, but queue lengths are internal.
 * Read numeric lengths only from the locked driver version; report null
 * if another driver/version doesn't expose them. Never enumerate connections.
 */
export function readPoolMetrics(
  pool: Pool,
  config: Pick<Config, "DB_POOL_LIMIT" | "DB_POOL_QUEUE_LIMIT">,
): OperationalSnapshot["database"] {
  const internal = pool.pool as unknown as
    | {
        _allConnections?: { length?: unknown };
        _freeConnections?: { length?: unknown };
        _connectionQueue?: { length?: unknown };
      }
    | undefined;
  function count(value: unknown): number | null {
    return typeof value === "number" &&
      Number.isSafeInteger(value) &&
      value >= 0
      ? value
      : null;
  }
  let open = count(internal?._allConnections?.length);
  let idle = count(internal?._freeConnections?.length);
  let waiting = count(internal?._connectionQueue?.length);
  if (open !== null && open > config.DB_POOL_LIMIT) open = null;
  if (idle !== null && (open === null || idle > open)) idle = null;
  if (waiting !== null && waiting > config.DB_POOL_QUEUE_LIMIT) waiting = null;
  return {
    connectionLimit: config.DB_POOL_LIMIT,
    queueLimit: config.DB_POOL_QUEUE_LIMIT,
    open,
    idle,
    inUse: open === null || idle === null ? null : open - idle,
    waiting,
  };
}

export async function operationalSnapshot(
  pool: Pool,
  config: Config,
  metrics: ReturnType<typeof createApiMetrics>,
): Promise<OperationalSnapshot> {
  // Two read-only aggregates; enforce MariaDB statement-time ceilings so an
  // operator's snapshot cannot become a long-running analytics job. Latest
  // verification is one batch of at most 500 items, not the entire catalogue.
  const [images] = await rows(
    pool,
    `SET STATEMENT max_statement_time=2 FOR
     SELECT COUNT(CASE WHEN status='ACTIVE' THEN 1 END) active_count,
            COALESCE(SUM(CASE WHEN status='ACTIVE' THEN byte_size END),0) active_bytes,
            COUNT(CASE WHEN status='ACTIVE' AND object_key LIKE 'local/%' THEN 1 END) local_count,
            COALESCE(SUM(CASE WHEN status='ACTIVE' AND object_key LIKE 'local/%' THEN byte_size END),0) local_bytes,
            COUNT(CASE WHEN status='STAGED' THEN 1 END) staged_count,
            COALESCE(SUM(CASE WHEN status='STAGED' THEN byte_size END),0) staged_bytes,
            COUNT(CASE WHEN status='DELETED' THEN 1 END) deleted_count
     FROM image_registry`,
  );
  const [verify] = await rows(
    pool,
    `SET STATEMENT max_statement_time=2 FOR
     SELECT j.created_at,COUNT(i.image_id) total,
            COALESCE(SUM(i.status='OK'),0) ok,
            COALESCE(SUM(i.status='FAILED'),0) failed,
            COALESCE(SUM(i.status='PENDING'),0) pending
     FROM (SELECT id,created_at FROM image_backup_jobs WHERE mode='VERIFY'
           ORDER BY created_at DESC,id DESC LIMIT 1) j
     LEFT JOIN image_backup_items i ON i.job_id=j.id
     GROUP BY j.id,j.created_at`,
  );
  const memory = process.memoryUsage();
  return {
    sampledAt: new Date().toISOString(),
    process: {
      uptimeSeconds: Math.floor(process.uptime()),
      residentBytes: memory.rss,
      heapUsedBytes: memory.heapUsed,
    },
    api: metrics.snapshot(),
    database: readPoolMetrics(pool, config),
    storage: {
      activeCount: Number(images.active_count),
      activeBytes: Number(images.active_bytes),
      localCount: Number(images.local_count),
      localBytes: Number(images.local_bytes),
      stagedCount: Number(images.staged_count),
      stagedBytes: Number(images.staged_bytes),
      deletedCount: Number(images.deleted_count),
    },
    lastImageVerify: verify
      ? {
          startedAt: new Date(verify.created_at).toISOString(),
          total: Number(verify.total),
          ok: Number(verify.ok),
          failed: Number(verify.failed),
          pending: Number(verify.pending),
        }
      : null,
  };
}
