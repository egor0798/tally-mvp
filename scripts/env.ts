import { existsSync } from "node:fs";

// Scripts run outside Next.js, so load .env.local / .env ourselves (Node >= 21.7).
for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}
