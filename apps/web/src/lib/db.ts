import { Pool, type PoolClient } from "pg";
import { ConfigError, IS_BUILD_PHASE } from "@/lib/config";

const globalForDb = globalThis as unknown as {
  __vfPool?: Pool;
  __vfSchemaReady?: Promise<void> | null;
};

/** Shared Postgres pool. All VeriFeed tables are prefixed `vf_` so the database can be shared safely. */
export function getPool(): Pool {
  if (!globalForDb.__vfPool) {
    const connectionString = process.env.DATABASE_URL?.trim();
    if (!connectionString) {
      throw new ConfigError("DATABASE_URL is not set. Add it to apps/web/.env.local.");
    }
    const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(connectionString);
    globalForDb.__vfPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 15_000,
      connectionTimeoutMillis: 10_000,
      // Supabase presents a cert chain Node doesn't ship; set DATABASE_SSL_CA to pin it in production.
      ssl: isLocal
        ? false
        : process.env.DATABASE_SSL_CA
          ? { ca: process.env.DATABASE_SSL_CA }
          : { rejectUnauthorized: false },
    });
  }
  return globalForDb.__vfPool;
}

/** Pool for Better Auth, or undefined during `next build` when no database is configured. */
export function getPoolIfConfigured(): Pool | undefined {
  if (!process.env.DATABASE_URL?.trim() && IS_BUILD_PHASE) return undefined;
  return getPool();
}

const SCHEMA_SQL = `
create table if not exists public.vf_log_entries (
  seq                bigint primary key,           -- 0-based Merkle leaf index
  entry_id           text not null unique,
  timestamp_iso      text not null,
  action_type        text not null,
  actor_type         text not null,
  policy_reason      text,
  model_version      text,
  subject_ref        text,
  prev_hash          text not null,
  content_commitment text not null unique,
  submitted_by       text,                         -- internal user id, never exposed publicly
  created_at         timestamptz not null default now()
);

create table if not exists public.vf_checkpoints (
  tree_size  bigint primary key,
  origin     text not null,
  root_hash  text not null,
  key_id     text not null,
  public_key text not null,
  signature  text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.vf_sales_leads (
  id             bigserial primary key,
  lead_id        text not null unique,
  name           text not null,
  email          text not null,
  company        text not null,
  plan_tier      text not null,
  monthly_volume text not null,
  use_case       text,
  created_at     timestamptz not null default now()
);
`;

export async function ensureSchema(): Promise<void> {
  if (!globalForDb.__vfSchemaReady) {
    globalForDb.__vfSchemaReady = getPool()
      .query(SCHEMA_SQL)
      .then(() => undefined)
      .catch((err) => {
        globalForDb.__vfSchemaReady = null;
        throw err;
      });
  }
  await globalForDb.__vfSchemaReady;
}

/** Run fn inside a transaction. */
export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (err) {
    await client.query("rollback").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function query<T extends Record<string, unknown>>(sql: string, params: unknown[] = []) {
  await ensureSchema();
  return getPool().query<T>(sql, params);
}
