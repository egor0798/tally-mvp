import "./env";

async function main() {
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
