import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

// Standalone (does not import the app's env module so it can run in CI/deploy steps).
// Runs on every Vercel build (the `vercel-build` script), so new tables exist before the new code goes live.
async function main() {
  // Prefer a direct (unpooled) connection for migrations: poolers such as Neon's pooled URL or PgBouncer
  // don't support everything a migration needs. Neon sets DATABASE_URL_UNPOOLED for this.
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. See .env.example");
  const client = postgres(url, { max: 1, onnotice: () => {} });
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  console.log(`Migrations applied to ${new URL(url).host}${new URL(url).pathname}`);
  await client.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
