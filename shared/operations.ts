/** Operational aggregates only: no identities, payloads, file paths or credentials. */
export interface OperationalSnapshot {
  sampledAt: string;
  process: {
    uptimeSeconds: number;
    residentBytes: number;
    heapUsedBytes: number;
  };
  api: {
    windowMinutes: number;
    completed: number;
    errors5xx: number;
    aborted: number;
    inFlight: number;
    meanMs: number | null;
    maxMs: number | null;
  };
  database: {
    connectionLimit: number;
    queueLimit: number;
    open: number | null;
    idle: number | null;
    inUse: number | null;
    waiting: number | null;
  };
  storage: {
    activeCount: number;
    activeBytes: number;
    localCount: number;
    localBytes: number;
    stagedCount: number;
    stagedBytes: number;
    deletedCount: number;
  };
  lastImageVerify: {
    startedAt: string;
    total: number;
    ok: number;
    failed: number;
    pending: number;
  } | null;
}
