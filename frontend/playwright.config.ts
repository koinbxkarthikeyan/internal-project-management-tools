import fs from "node:fs";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

// The tests run their own copy of the app on port 3100 (never the dev server on 3000), with its own build folder, and their own backend (NestJS, ../backend) on port 4100 with an
// empty, throw-away data folder. The page calls that backend directly (NEXT_PUBLIC_API_URL), as it does in the real app.
const PORT = 3100;
const BACKEND_PORT = 4100;
const dataDir = path.resolve(process.cwd(), "../backend/.e2e-data");
if (!process.env.TEST_WORKER_INDEX) fs.rmSync(dataDir, { recursive: true, force: true });

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", viewport: { width: 1366, height: 800 } },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 800 } } }],
  webServer: [
    {
      command: "npx nest start",
      cwd: "../backend",
      url: `http://127.0.0.1:${BACKEND_PORT}/api/rpc/rev`,
      // This address answers 401 (nobody is signed in); Playwright counts 400-403 as "up".
      timeout: 180_000,
      reuseExistingServer: false,
      env: { PORT: String(BACKEND_PORT), KOINBX_DATA_DIR: dataDir, KOINBX_BACKUP_DIR: path.join(dataDir, "backups"), KOINBX_TIMEZONE: "Asia/Kolkata" },
    },
    {
      command: `npx next dev -p ${PORT}`,
      url: `http://localhost:${PORT}/login`,
      timeout: 180_000,
      reuseExistingServer: false,
      env: { NEXT_DIST_DIR: ".next-e2e", NEXT_PUBLIC_API_URL: `http://localhost:${BACKEND_PORT}`, NEXT_TELEMETRY_DISABLED: "1" },
    },
  ],
});
