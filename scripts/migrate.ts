import "./env";

async function main() {
  if (process.env.VERCEL && !process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is not set. In the Vercel project open Storage → Create Database → Neon, connect it, then redeploy.",
    );
  }
  // Import after env is loaded so the DB module sees DATABASE_URL.
  const { getDbHolder } = await import("../src/db");
  const holder = getDbHolder();
  const migrationsFolder = "./drizzle";

  if (holder.kind === "neon") {
    const { migrate } = await import("drizzle-orm/neon-http/migrator");
    await migrate(holder.db, { migrationsFolder });
  } else {
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await migrate(holder.db as any, { migrationsFolder });
  }
  console.log(`✓ migrations applied (${holder.kind})`);
  await holder.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
