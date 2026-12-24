import type { Express } from "express";
import type { Pool } from "mysql2/promise";
import type { Config } from "../config";
import { routeContext } from "../auth/context";
import { allowed, wrap } from "../middleware/http";
import { z } from "zod";
import { ApiError } from "../errors";
import { createApiMetrics, operationalSnapshot } from "../services/operations";

export function registerOperationsRoutes(
  app: Express,
  pool: Pool,
  config: Config,
  metrics: ReturnType<typeof createApiMetrics>,
) {
  const { readSession } = routeContext(pool, config);
  // At most one DB aggregate operation at a time per process. No persistent
  // cache or background polling. Authorization always precedes the work.
  let reading = false;
  app.get(
    "/api/operations/metrics",
    wrap(async (req, res) => {
      allowed((await readSession(req)).user.role === "DEVELOPER");
      z.object({}).strict().parse(req.query);
      if (reading)
        throw new ApiError(
          503,
          "METRICS_BUSY",
          "Đang đọc chỉ số vận hành, thử lại sau.",
        );
      reading = true;
      try {
        res.json(await operationalSnapshot(pool, config, metrics));
      } finally {
        reading = false;
      }
    }),
  );
}
