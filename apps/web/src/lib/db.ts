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
      max: 10,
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
create table if not exists public.vf_tenants (
  id            text primary key,
  slug          text not null unique,
  name          text not null,
  owner_user_id text,
  is_public     boolean not null default false,  -- public logs can be browsed without a key
  created_at    timestamptz not null default now()
);
insert into public.vf_tenants (id, slug, name, is_public)
values ('demo', 'demo', 'Public demo log', true)
on conflict (id) do nothing;

create table if not exists public.vf_api_keys (
  id           text primary key,
  tenant_id    text not null references public.vf_tenants(id),
  name         text not null,
  prefix       text not null,                  -- first characters, for display only
  key_hash     text not null unique,           -- sha256 of the full key; the key itself is never stored
  scopes       text[] not null,
  created_by   text,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at   timestamptz
);

create table if not exists public.vf_log_entries (
  tenant_id          text not null default 'demo',
  seq                bigint not null,              -- 0-based Merkle leaf index within the tenant's log
  entry_id           text not null,
  timestamp_iso      text not null,
  action_type        text not null,
  actor_type         text not null,
  policy_reason      text,
  model_version      text,
  subject_ref        text,
  prev_hash          text not null,
  content_commitment text not null,
  submitted_by       text,                         -- internal user id or api key id, never exposed publicly
  created_at         timestamptz not null default now(),
  primary key (tenant_id, seq),
  unique (tenant_id, entry_id)
);

create table if not exists public.vf_checkpoints (
  tenant_id  text not null default 'demo',
  tree_size  bigint not null,
  origin     text not null,
  root_hash  text not null,
  key_id     text not null,
  public_key text not null,
  signature  text not null,
  created_at timestamptz not null default now(),
  primary key (tenant_id, tree_size)
);

-- Migrate single-log tables (pre multi-tenant) in place.
alter table public.vf_log_entries add column if not exists tenant_id text not null default 'demo';
alter table public.vf_checkpoints add column if not exists tenant_id text not null default 'demo';
do $$
begin
  if not exists (select 1 from information_schema.key_column_usage
                 where table_schema = 'public' and table_name = 'vf_log_entries'
                   and constraint_name = 'vf_log_entries_pkey' and column_name = 'tenant_id') then
    alter table public.vf_log_entries drop constraint vf_log_entries_pkey;
    alter table public.vf_log_entries add primary key (tenant_id, seq);
    alter table public.vf_log_entries drop constraint if exists vf_log_entries_entry_id_key;
    alter table public.vf_log_entries drop constraint if exists vf_log_entries_content_commitment_key;
    alter table public.vf_log_entries add constraint vf_log_entries_tenant_id_entry_id_key unique (tenant_id, entry_id);
  end if;
  if not exists (select 1 from information_schema.key_column_usage
                 where table_schema = 'public' and table_name = 'vf_checkpoints'
                   and constraint_name = 'vf_checkpoints_pkey' and column_name = 'tenant_id') then
    alter table public.vf_checkpoints drop constraint vf_checkpoints_pkey;
    alter table public.vf_checkpoints add primary key (tenant_id, tree_size);
  end if;
end $$;

-- Compact Merkle state per log, so appends are O(log n).
create table if not exists public.vf_log_state (
  tenant_id       text primary key references public.vf_tenants(id),
  tree_size       bigint not null,
  last_commitment text not null,
  frontier        jsonb not null,
  updated_at      timestamptz not null default now()
);

-- Plans, metering and rate limiting.
alter table public.vf_tenants add column if not exists plan text not null default 'free';
update public.vf_tenants set plan = 'demo' where id = 'demo' and plan <> 'demo';

create table if not exists public.vf_usage (
  tenant_id text not null references public.vf_tenants(id),
  day       date not null,                -- UTC day
  metric    text not null,                -- entries | api_calls
  count     bigint not null default 0,
  primary key (tenant_id, day, metric)
);

create table if not exists public.vf_rate_limits (
  bucket       text not null,
  window_start timestamptz not null,
  count        integer not null default 0,
  primary key (bucket, window_start)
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
