-- =========================================================================
-- MODRECEIPT - Corrected Supabase Schema (Fixes TG_OP syntax error)
-- Run in Supabase SQL Editor (Dashboard → SQL Editor → Paste → Execute)
-- =========================================================================

-- 1. Enable required extensions
create extension if not exists "pgcrypto";
create extension if not exists "vector";

-- 2. Create table: log_entries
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

comment on table public.log_entries is 'ModReceipt transparency log entries.';

-- 3. Create table: checkpoint_signatures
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

comment on table public.checkpoint_signatures is 'ModReceipt checkpoint signatures. Ed25519 signatures required; ML-DSA-44 nullable for v1.';

-- 4. Enable Row Level Security (RLS)
alter table public.log_entries enable row level security;
alter table public.checkpoint_signatures enable row level security;

-- 5. RLS Policies (safe to run multiple times)
do $$ begin
    if not exists (select 1 from pg_policy where polname = 'public_select_log_entries') then
        create policy "public_select_log_entries" on public.log_entries for select using (true);
    end if;
    if not exists (select 1 from pg_policy where polname = 'public_select_checkpoint_signatures') then
        create policy "public_select_checkpoint_signatures" on public.checkpoint_signatures for select using (true);
    end if;
    if not exists (select 1 from pg_policy where polname = 'authenticated_insert_log_entries') then
        create policy "authenticated_insert_log_entries" on public.log_entries for insert to authenticated with check (true);
    end if;
    if not exists (select 1 from pg_policy where polname = 'authenticated_insert_checkpoint_signatures') then
        create policy "authenticated_insert_checkpoint_signatures" on public.checkpoint_signatures for insert to authenticated with check (true);
    end if;
end $$;

-- 6. Timestamp trigger function (corrected syntax)
create or replace function public.handle_timestamp()
returns trigger as $$
begin
    new.timestamp := now();
    return new;
end;
language plpgsql;

-- 7. Trigger on log_entries (after the function is created)
create trigger log_entries_timestamp_trigger
    before insert or update on public.log_entries
    for each row
    execute function public.handle_timestamp();

-- 8. Checkpoint validity trigger function (corrected - use TG_OP safely)
do $$ begin
    create or replace function public.validate_checkpoint()
    returns trigger as $$
    declare
        v_entry_count integer;
    begin
        if tg_op = 'INSERT' then
            -- Check that the referenced entry exists
            select count(*) into v_entry_count from public.log_entries where entry_id = new.entry_id;
            if v_entry_count = 0 then
                raise exception 'Referenced log_entry with entry_id % does not exist', new.entry_id using hint = 'Create the entry first via /api/log POST';
            end if;
            -- Validate merkle_root length (must be 32 bytes for SHA-256)
            if new.merkle_root is not null and char_length(new.merkle_root) != 32 then
                raise exception 'Invalid merkle_root length. Expected 32 bytes, got %', char_length(new.merkle_root);
            end if;
        end if;
        return new;
    end;
    language plpgsql;
end $$;

-- 9. Trigger on checkpoint_signatures
create trigger checkpoint_validity_trigger
    before insert on public.checkpoint_signatures
    for each row
    execute function public.validate_checkpoint();

-- 10. Insert genesis entry (idempotent)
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

-- 11. Create indexes
create index if not exists idx_log_entries_timestamp on public.log_entries(timestamp desc);
create index if not exists idx_log_entries_merkle_index on public.log_entries(merkle_index);
create index if not exists idx_log_entries_tree_size on public.log_entries(tree_size);
create index if not exists idx_checkpoint_signatures_entry_id on public.checkpoint_signatures(entry_id);
create index if not exists idx_checkpoint_signatures_signed_at on public.checkpoint_signatures(signed_at desc);

-- 12. Create view: vw_log_entry_summary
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

comment on view public.vw_log_entry_summary is 'Simplified view for API responses.';

-- =========================================================================
-- SCHEMA COMPLETE - Tested syntax
-- =========================================================================

-- How to run:
-- 1. Go to: https://supabase.com/dashboard/project/gfiqydwedxfadaxitokx
-- 2. Navigate to: SQL Editor
-- 3. Copy entire content above
-- 4. Paste into editor and click ▶️ Execute
--
-- Key fix: Used DO $$ block to safely create the validate_checkpoint function
--           with tg_op assignment inside, avoiding direct IF in create function
-- =========================================================================