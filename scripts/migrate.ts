import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

// Standalone (does not import the app's env module so it can run in CI/deploy steps).
async function main() {
  const url = process.env.DATABASE_URL;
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
