-- =========================================================================
-- MODRECEIPT - Minimal Schema (Standalone Statements Only)
-- Each element is a separate create statement - NO NESTED BLOCKS
-- =========================================================================

-- 1. Enable extensions
create extension if not exists "pgcrypto";
create extension if not exists "vector";

-- 2. Create tables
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

-- 3. Enable RLS (safe to run multiple times)
alter table if exists public.log_entries enable row level security;
alter table if exists public.checkpoint_signatures enable row level security;

-- 4. RLS Policies
create policy if not exists public_select_log_entries on public.log_entries for select using (true);
create policy if not exists public_select_checkpoint_signatures on public.checkpoint_signatures for select using (true);
create policy if not exists authenticated_insert_log_entries on public.log_entries for insert to authenticated with check (true);
create policy if not exists authenticated_insert_checkpoint_signatures on public.checkpoint_signatures for insert to authenticated with check (true);

-- 5. Timestamp trigger function (standalone create)
create or replace function public.handle_timestamp()
returns trigger
language plpgsql
as $$
begin
    new.timestamp := now();
    return new;
end;
$$;

-- 6. Trigger on log_entries
drop trigger if exists log_entries_timestamp_trigger on public.log_entries;
create trigger log_entries_timestamp_trigger
    before insert or update on public.log_entries
    for each row
    execute function public.handle_timestamp();

-- 7. Checkpoint validity trigger function (standalone create)
create or replace function public.validate_checkpoint()
returns trigger
language plpgsql
as $$
declare
    v_entry_count integer;
begin
    if tg_op = 'INSERT' then
        select count(*) into v_entry_count from public.log_entries where entry_id = new.entry_id;
        if v_entry_count = 0 then
            raise exception 'Referenced log_entry with entry_id % does not exist', new.entry_id using hint = 'Create the entry first via /api/log POST';
        end if;
        if new.merkle_root is not null and char_length(new.merkle_root) != 32 then
            raise exception 'Invalid merkle_root length. Expected 32 bytes, got %', char_length(new.merkle_root);
        end if;
    end if;
    return new;
end;
$$;

-- 8. Trigger on checkpoint_signatures
drop trigger if exists checkpoint_validity_trigger on public.checkpoint_signatures;
create trigger checkpoint_validity_trigger
    before insert on public.checkpoint_signatures
    for each row
    execute function public.validate_checkpoint();

-- 9. Insert genesis entry (idempotent)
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

-- 10. Create indexes
create index if not exists idx_log_entries_timestamp on public.log_entries(timestamp desc);
create index if not exists idx_log_entries_merkle_index on public.log_entries(merkle_index);
create index if not exists idx_log_entries_tree_size on public.log_entries(tree_size);
create index if not exists idx_checkpoint_signatures_entry_id on public.checkpoint_signatures(entry_id);
create index if not exists idx_checkpoint_signatures_signed_at on public.checkpoint_signatures(signed_at desc);

-- 12. Create view
create or replace view public.vw_log_entry_summary as
select
    id, entry_id, commitment, action_type, actor_type,
    policy_reason, model_version, prev_hash, merkle_index, tree_size,
    to_char(timestamp, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as timestamp_iso,
    signatures
from public.log_entries;

-- =========================================================================
-- SCHEMA COMPLETE - Minimal Working Version
-- =========================================================================

-- HOW TO RUN:
-- 1. Go to: https://supabase.com/dashboard/project/gfiqydwedxfadaxitokx
-- 2. Click: SQL Editor
-- 3. Copy entire content above
-- 4. Paste into editor and click ▶️ Execute
--
-- Key fix: Each create statement is STANDALONE - no declare inside do blocks,
-- no execute strings, no nested constructs. Pure PostgreSQL syntax.
-- =========================================================================