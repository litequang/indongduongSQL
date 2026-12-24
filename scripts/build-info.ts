import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import type { AppBuild } from "../shared/app-build";

export function createBuildInfo(
  root: string,
  now = new Date(),
  git = () =>
    execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      timeout: 1500,
      windowsHide: true,
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim(),
): AppBuild {
  const timezone = "Asia/Ho_Chi_Minh";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)!.value;
  const date = `${part("year")}-${part("month")}-${part("day")}`;
  const day = date.replaceAll("-", "");
  const clock = `${part("hour")}${part("minute")}${part("second")}`;
  let commit: string | null = null;
  let sourceSha: string | null = null;
  try {
    const value = git();
    if (/^[a-f0-9]{7,40}$/.test(value)) commit = value.slice(0, 7);
    if (/^[a-f0-9]{40}$/.test(value)) sourceSha = value;
  } catch {
    // Source archives can be built without Git.
  }
  const nonce = randomUUID().replaceAll("-", "");
  return {
    version: `${day}.${clock}`,
    buildId: `${day}-${clock}-${commit ?? "nogit"}-${nonce}`,
    buildTime: `${date}T${part("hour")}:${part("minute")}:${part("second")}+07:00`,
    timezone,
    commit,
    sourceSha,
  };
}
