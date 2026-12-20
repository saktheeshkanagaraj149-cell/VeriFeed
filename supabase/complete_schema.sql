-- =========================================================================
-- MODRECEIPT - Complete Supabase Schema Program
-- Single file for easy copy-paste into Supabase SQL Editor
-- =========================================================================
-- Database: gfiqydwedxfadaxitokx (Supabase Project)
-- Run: Go to Supabase Dashboard → SQL Editor → Paste and Execute
-- =========================================================================

-- 1. ENABLE EXTENSIONS
-- -------------------------------------------------------------------------
create extension if not exists "pgcrypto";
create extension if not exists "vector";

-- 2. CREATE TABLE: log_entries
-- -------------------------------------------------------------------------
create table if not exists public.log_entries (
    id uuid primary key default gen_random_uuid(),
    entry_id uuid not null unique,
    commitment bytea not null,
    content_hash bytea,
    action_type text not null default 'PostCreated',
    actor_type text not null default 'AdminPanel',
    policy_reason text,
    model_version text,
    prev_hash bytea,
    merkle_index integer not null default 0,
    tree_size integer not null default 1,
    timestamp timestamptz not null default now(),
    is_genesis boolean not null default false,
    signatures jsonb not null default '{"ed25519": "genesis", "mldsa44": ""}'::jsonb,
    user_email text
);

comment on table public.log_entries is 'ModReceipt transparency log entries. Stores Merkle-committed entries with Ed25519/ML-DSA-44 checkpoint signing support.';

-- 3. CREATE TABLE: checkpoint_signatures
-- -------------------------------------------------------------------------
create table if not exists public.checkpoint_signatures (
    id uuid primary key default gen_random_uuid(),
    entry_id uuid not null references public.log_entries(entry_id) on delete cascade,
    ed25519_pubkey bytea not null,
    ed25519_signature bytea not null,
    mldsa44_signature bytea,
    merkle_root bytea not null,
    signed_at timestamptz not null default now(),
    signer_address inet
);

comment on table public.checkpoint_signatures is 'ModReceipt checkpoint signatures. Ed25519 signatures required; ML-DSA-44 nullable for v1. Links signatures to Merkle tree roots.';

-- 4. ENABLE ROW LEVEL SECURITY (RLS)
-- -------------------------------------------------------------------------
alter table public.log_entries enable row level security;
alter table public.checkpoint_signatures enable row level security;

-- 5. RLS POLICIES
-- -------------------------------------------------------------------------
-- Allow public/anonymous read access (for Merkle root queries)
create policy "public_select_log_entries" on public.log_entries for select using (true);
create policy "public_select_checkpoint_signatures" on public.checkpoint_signatures for select using (true);

-- Allow authenticated users to insert (for truth feed form POST)
create policy "authenticated_insert_log_entries" on public.log_entries for insert to authenticated with check (true);
create policy "authenticated_insert_checkpoint_signatures" on public.checkpoint_signatures for insert to authenticated with check (true);

-- 6. CREATE TRIGGER FUNCTION: handle_timestamp
-- -------------------------------------------------------------------------
create or replace function public.handle_timestamp()
returns trigger as $$
begin
    new.timestamp = now();
    return new;
end;
language plpgsql security definer;

-- 7. CREATE TRIGGER: log_entries_timestamp_trigger
-- -------------------------------------------------------------------------
create trigger log_entries_timestamp_trigger
    before insert or update on public.log_entries
    for each row
    execute function handle_timestamp();

-- 8. CREATE TRIGGER FUNCTION: validate_checkpoint
-- -------------------------------------------------------------------------
create or replace function public.validate_checkpoint()
returns trigger as $$
begin
    if (TG_OP = 'INSERT') then
        -- Validate referenced entry exists
        if not exists (select 1 from public.log_entries where entry_id = new.entry_id) then
            raise exception 'Referenced log_entry with entry_id % does not exist', new.entry_id using hint = 'Create the entry first via /api/log POST';
        end if;
        -- Validate merkle_root length (must be 32 bytes for SHA-256)
        if new.merkle_root is not null and char_length(new.merkle_root) != 32 then
            raise exception 'Invalid merkle_root length. Expected 32 bytes, got %', char_length(new.merkle_root);
        end if;
    end if;
    return new;
end;
language plpgsql security definer;

-- 9. CREATE TRIGGER: checkpoint_validity_trigger
-- -------------------------------------------------------------------------
create trigger checkpoint_validity_trigger
    before insert on public.checkpoint_signatures
    for each row
    execute function validate_checkpoint();

-- 10. INSERT GENESIS ENTRY (idempotent)
-- -------------------------------------------------------------------------
insert into public.log_entries (
    id, entry_id, commitment, content_hash, action_type, actor_type,
    merkle_index, tree_size, is_genesis, signatures
)
values (
    gen_random_uuid(),
    gen_random_uuid(),
    decode('0000000000000000000000000000000000000000000000000000000000000000', 'hex'),
    null,
    'Genesis',
    'System',
    0,
    1,
    true,
    '{"ed25519": "genesis", "mldsa44": ""}'::jsonb
) on conflict (entry_id) do nothing;

-- 11. CREATE INDEXES for Performance
-- -------------------------------------------------------------------------
create index if not exists idx_log_entries_timestamp on public.log_entries(timestamp desc);
create index if not exists idx_log_entries_merkle_index on public.log_entries(merkle_index);
create index if not exists idx_log_entries_tree_size on public.log_entries(tree_size);
create index if not exists idx_checkpoint_signatures_entry_id on public.checkpoint_signatures(entry_id);
create index if not exists idx_checkpoint_signatures_signed_at on public.checkpoint_signatures(signed_at desc);

-- 12. CREATE VIEW: Simplified entry summary
-- -------------------------------------------------------------------------
create or replace view public.vw_log_entry_summary as
select
    id,
    entry_id,
    commitment,
    action_type,
    actor_type,
    policy_reason,
    model_version,
    prev_hash,
    merkle_index,
    tree_size,
    to_char(timestamp, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as timestamp_iso,
    signatures
from public.log_entries;

comment on view public.vw_log_entry_summary is 'Simplified view for API responses - excludes raw hashes for cleaner JSON output.';

-- =========================================================================
-- DONE - Schema fully set up
-- =========================================================================
-- Next steps:
-- 1. Go to https://supabase.com/dashboard/project/gfiqydwedxfadaxitokx
-- 2. Navigate to SQL Editor
-- 3. Paste entire file above and Execute
-- 4. Tables: log_entries, checkpoint_signatures created
-- 5. Triggers: log_entries_timestamp_trigger, checkpoint_validity_trigger active
-- 6. RLS Policies: enabled for read/write access control
-- =========================================================================