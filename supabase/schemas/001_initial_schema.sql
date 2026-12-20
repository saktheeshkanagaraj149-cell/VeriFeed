-- ========================================
-- Migration: 001_initial_schema.sql
-- Description: Initial schema for ModReceipt transparency log
-- Created: 2026-12-14
-- ========================================

-- Run this file via: supabase db execute --file 001_initial_schema.sql
-- Or via MCP execute_sql tool

-- ========================================
-- 1. Enable required extensions
-- ========================================

create extension if not exists "pgcrypto";
create extension if not exists "vector";

-- ========================================
-- 2. Create log_entries table
-- ========================================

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
    signatures jsonb not null default '{}'::jsonb,
    user_email text
);

comment on table public.log_entries is 'ModReceipt transparency log entries. Stores Merkle-committed entries with Ed25519/ML-DSA-44 checkpoint signing support.';

-- ========================================
-- 3. Create checkpoint_signatures table
-- ========================================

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

-- ========================================
-- 4. Enable RLS and set policies
-- ========================================

alter table public.log_entries enable row level security;
alter table public.checkpoint_signatures enable row level security;

create policy "public_select_log_entries" on public.log_entries for select using (true);
create policy "public_select_checkpoint_signatures" on public.checkpoint_signatures for select using (true);
create policy "authenticated_insert_log_entries" on public.log_entries for insert to authenticated with check (true);
create policy "authenticated_insert_checkpoint_signatures" on public.checkpoint_signatures for insert to authenticated with check (true);

-- ========================================
-- 5. Create triggers
-- ========================================

-- Timestamp trigger on log_entries
create or replace function handle_timestamp()
returns trigger as $$
begin
    new.timestamp = now();
    return new;
end;
language plpgsql security definer;

create trigger log_entries_timestamp_trigger
    before insert or update on public.log_entries
    for each row
    execute function handle_timestamp();

-- Checkpoint validity trigger
create or replace function validate_checkpoint()
returns trigger as $$
begin
    if (TG_OP = 'INSERT') then
        if not exists (select 1 from public.log_entries where entry_id = new.entry_id) then
            raise exception 'Referenced log_entry with entry_id % does not exist', new.entry_id using hint = 'Create the entry first via /api/log POST';
        end if;
        if new.merkle_root is not null and char_length(new.merkle_root) != 32 then
            raise exception 'Invalid merkle_root length. Expected 32 bytes.';
        end if;
    end if;
    return new;
end;
language plpgsql security definer;

create trigger checkpoint_validity_trigger
    before insert on public.checkpoint_signatures
    for each row
    execute function validate_checkpoint();

-- ========================================
-- 6. Insert genesis entry (idempotent)
-- ========================================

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

-- ========================================
-- 7. Create indexes
-- ========================================

create index if not exists idx_log_entries_timestamp on public.log_entries(timestamp desc);
create index if not exists idx_log_entries_merkle_index on public.log_entries(merkle_index);
create index if not exists idx_log_entries_tree_size on public.log_entries(tree_size);
create index if not exists idx_checkpoint_signatures_entry_id on public.checkpoint_signatures(entry_id);
create index if not exists idx_checkpoint_signatures_signed_at on public.checkpoint_signatures(signed_at desc);

-- ========================================
-- DONE
-- ========================================