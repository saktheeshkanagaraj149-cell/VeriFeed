import { Pool, type QueryResultRow } from "pg";

const globalForDb = globalThis as unknown as {
  __verifeedPool?: Pool | null;
  __verifeedSchemaReady?: Promise<void> | null;
};

function getPool(): Pool | null {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    return null;
  }

  if (!globalForDb.__verifeedPool) {
    const isLocal =
      connectionString.includes("localhost") ||
      connectionString.includes("127.0.0.1");

    globalForDb.__verifeedPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 15_000,
      connectionTimeoutMillis: 7_000,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
  }

  return globalForDb.__verifeedPool;
}

async function ensureSchema(pool: Pool): Promise<void> {
  if (!globalForDb.__verifeedSchemaReady) {
    globalForDb.__verifeedSchemaReady = (async () => {
      await pool.query(`
        create table if not exists public.modreceipt_entries (
          id bigserial primary key,
          entry_id text not null unique,
          merkle_index integer not null,
          tree_size integer not null,
          timestamp_iso text not null,
          action_type text not null,
          actor_type text not null,
          policy_reason text,
          model_version text,
          content_commitment text not null,
          prev_hash text not null,
          merkle_root text not null,
          admin_signatures jsonb not null default '[]'::jsonb,
          checkpoint_sig jsonb not null default '{}'::jsonb,
          user_email text,
          created_at timestamptz not null default now()
        );
      `);

      await pool.query(`
        create index if not exists idx_modreceipt_entries_merkle_index
        on public.modreceipt_entries (merkle_index asc);
      `);

      await pool.query(`
        create table if not exists public.sales_leads (
          id bigserial primary key,
          lead_id text not null unique,
          name text not null,
          email text not null,
          company text not null,
          plan_tier text not null,
          monthly_volume text not null,
          use_case text,
          created_at timestamptz not null default now()
        );
      `);
    })().catch((err) => {
      globalForDb.__verifeedSchemaReady = null;
      throw err;
    });
  }

  await globalForDb.__verifeedSchemaReady;
}

export async function withDb<T>(
  fn: (pool: Pool) => Promise<T>
): Promise<{ ok: true; data: T } | { ok: false; reason: string }> {
  const pool = getPool();
  if (!pool) {
    return { ok: false, reason: "DATABASE_URL not configured" };
  }

  try {
    await ensureSchema(pool);
    const data = await fn(pool);
    return { ok: true, data };
  } catch (err) {
    console.error("Database operation failed:", err);
    return {
      ok: false,
      reason: err instanceof Error ? err.message : "Database error",
    };
  }
}

export type DbRow = QueryResultRow;
