import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { env } from "@/lib/env";
import * as schema from "./schema";

// Reuse one connection pool across hot reloads in dev so we don't leak connections.
// prepare: false keeps this compatible with poolers (Neon/Supabase pooled URLs, PgBouncer).
const globalForDb = globalThis as unknown as { __pg?: ReturnType<typeof postgres> };
const client = globalForDb.__pg ?? postgres(env.DATABASE_URL, { prepare: false, max: env.NODE_ENV === "production" ? 5 : 10 });
if (env.NODE_ENV !== "production") globalForDb.__pg = client;

export const db = drizzle(client, { schema });
export { schema };
