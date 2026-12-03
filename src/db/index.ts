import { mkdirSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import * as schema from "./schema";

/**
 * Production: Neon serverless Postgres over HTTP (set DATABASE_URL).
 * Local dev: embedded PGlite (real Postgres compiled to WASM) stored in .data/ — zero setup.
 * Both speak the same Drizzle pg dialect, so app code doesn't care which one is active.
 */
export type DB = NeonHttpDatabase<typeof schema>;

type Holder = { db: DB; kind: "neon" | "pglite"; close: () => Promise<void> };

const globalForDb = globalThis as unknown as { __formletDb?: Holder };

function create(): Holder {
  const url = process.env.DATABASE_URL;
  if (url) {
    return { db: drizzleNeon(neon(url), { schema }), kind: "neon", close: async () => {} };
  }
  const dir = process.env.PGLITE_DIR ?? ".data/pglite";
  mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  return {
    db: drizzlePglite(client, { schema }) as unknown as DB,
    kind: "pglite",
    close: () => client.close(),
  };
}

// Created lazily (so importing this module at build time doesn't open a DB) and cached on
// globalThis so dev hot-reloads reuse one connection.
export function getDbHolder(): Holder {
  return (globalForDb.__formletDb ??= create());
}

export const db = new Proxy({} as DB, {
  get(_target, prop) {
    const real = getDbHolder().db;
    const value = Reflect.get(real, prop);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export * from "./schema";
