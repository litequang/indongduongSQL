import { probeHost, imageDirectory } from "../storage/host";
import { access } from "node:fs/promises";
import { loadConfig } from "../config";
import { createPool, assertDatabase } from "./pool";
import { isReady } from "./migrate";
import { readR2Config } from "../storage/config";
import { ZodError } from "zod";

let step = "Kiểm tra thư mục ứng dụng";
try {
  console.log("Node", process.version);
  for (const path of [
    "dist/index.html",
    "build/server.cjs",
    "server/migrations/009_workshop.sql",
    "app.cjs",
  ]) {
    step = "Thiếu " + path + " hoặc sai thư mục ứng dụng";
    await access(path);
  }
  step = "Kiểm tra thư viện sharp trên Linux. Cài lại với --include=optional";
  await import("sharp");
  step =
    "Kiểm tra NODE_ENV=production, APP_ORIGIN HTTPS không có dấu / cuối, DB_NAME trùng DB_EXPECTED_NAME và SETUP_SECRET trống hoặc ít nhất 32 ký tự";
  const config = loadConfig();
  if (config.NODE_ENV !== "production") throw Error();
  step = "Kiểm tra cấu hình R2 hoặc để trống toàn bộ nhóm R2 khi chưa dùng";
  if (!readR2Config()) {
    step = "Kiểm tra IMAGE_STORAGE_DIR, quyền 700 và dung lượng hosting";
    await probeHost(imageDirectory(config.DB_NAME));
    console.log("OK: đọc, ghi và xóa thử ảnh riêng trên hosting.");
  }
  step = "Kiểm tra máy chủ, cổng, quyền và tên database";
  const pool = createPool(config);
  try {
    await assertDatabase(pool, config.DB_NAME);
    step =
      "Kiểm tra schema_migrations. Nếu thiếu bản cập nhật, sao lưu rồi chạy npm run db:migrate. Nếu có migration failed, kiểm tra DDL trước khi tiếp tục";
    if (!(await isReady(pool))) throw Error();
    console.log(
      "OK: cấu hình Terminal, sharp và cấu trúc MariaDB. Kiểm tra cùng cấu hình trong Passenger và restart app.cjs.",
    );
  } finally {
    await pool.end();
  }
} catch (error) {
  console.error(step);
  if (error instanceof ZodError)
    console.error(
      "Biến cần kiểm tra:",
      error.issues.map((i) => i.path.join(".")).join(", "),
    );
  if (
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string" &&
    /^[A-Z_]+$/.test(error.code)
  )
    console.error(error.code);
  process.exitCode = 1;
}
