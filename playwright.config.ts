import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const TEST_DIR = ".data/e2e";

/**
 * End-to-end tests run against a production build (`next start`) on its own port, with a fresh
 * embedded database in .data/e2e, so they never touch your dev data or a running `next dev`.
 */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  // One local server with an embedded single-process DB and CPU-bound bcrypt: keep parallelism modest.
  workers: 4,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Wipe the previous run's database + outbox, migrate a fresh one, build, serve.
    command: `node -e "require('fs').rmSync('${TEST_DIR}',{recursive:true,force:true});require('fs').mkdirSync('${TEST_DIR}',{recursive:true})" && npx tsx scripts/migrate.ts && npx next build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 240_000,
    reuseExistingServer: false,
    env: {
      PGLITE_DIR: `${TEST_DIR}/db`,
      MAIL_OUTBOX_FILE: `${TEST_DIR}/outbox.jsonl`,
      // Force the embedded DB and console mailer even if .env has real values.
      DATABASE_URL: "",
      SMTP_USER: "",
      SMTP_PASS: "",
      APP_URL: `http://localhost:${PORT}`,
    },
  },
});
