export interface AppBuild {
  version: string;
  buildId: string;
  buildTime: string;
  timezone: "Asia/Ho_Chi_Minh";
  commit: string | null;
  sourceSha: string | null;
}
