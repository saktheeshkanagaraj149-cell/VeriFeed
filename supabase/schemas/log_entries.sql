-- ========================================
-- Supabase Declarative Schema for ModReceipt
-- Tables: log_entries, checkpoint_signatures
-- Triggers: update_timestamp, validate_checkpoint
-- ========================================

-- ========================================
-- 1. EXTENSIONS
-- ========================================

create extension if not exists "pgcrypto";
-- for uuid generation and cryptographic functions

create extension if not exists "vector";
-- for semantic search (future Phase 4)

-- ========================================
-- 2. TABLE: log_entries
-- Stores transparency log entries with Merkle commitments
-- ========================================

create table if not exists public.log_entries (
    id uuid primary key default gen_random_uuid(),
    entry_id uuid not null unique, -- UUID from API or external source
    commitment bytea not null, -- SHA-256 commitment hash
    content_hash bytea, -- Optional content hash (can be NULL for v1)
    action_type text not null default 'PostCreated',
    actor_type text not null default 'AdminPanel',
    policy_reason text,
    model_version text,
    prev_hash bytea, -- Parent/previous entry hash for chain
    merkle_index integer not null default 0, -- Position in Merkle tree
    tree_size integer not null default 1, -- Tree size at time of insertion
    timestamp timestamptz not null default now(),
    is_genesis boolean not null default false,
    signatures jsonb not null default '{}', -- Ed25519 + ML-DSA-44 signatures
    user_email text, -- Better Auth user email
    constraint valid_action_type check (action_type in (
        'PostCreated',
        'CommentAdded',
        'UserCreated',
        'AdminAction',
        'AIModeration'
    )),
    constraint valid_actor_type check (actor_type in (
        'AdminPanel',
        'AI',
        'User',
        'System'
    ))
);

-- Comment on table for documentation
comment on table public.log_entries is 'Transparency log entries with Merkle tree commitments. Each entry commits to the previous merkle root.';

-- ========================================
-- 3. TABLE: checkpoint_signatures
-- Stores Ed25519 + ML-DSA-44 checkpoint signatures
-- ========================================

create table if not exists public.checkpoint_signatures (
    id uuid primary key default gen_random_uuid(),
    entry_id uuid not null references public.log_entries(entry_id) on delete cascade,
    ed25519_pubkey bytea not null, -- 32-byte Ed25519 public key
    ed25519_signature bytea not null, -- 64-byte Ed25519 signature
    mldsa44_signature bytea, -- 64-byte ML-DSA-44 signature (nullable for v1)
    merkle_root bytea not null, -- Merkle root at time of signing
    signed_at timestamptz not null default now(),
    signer_address inet, -- Optional IP address of signer
    constraint valid_ed25519_pubkey check (char_length(ed25519_pubkey) = 32),
    constraint valid_ed25519_sig check (char_length(ed25519_signature) = 64),
    constraint valid_mldsa44_sig check (mldsa44_signature is null or char_length(mldsa44_signature) = 64),
    constraint valid_merkle_root check (char_length(merkle_root) = 32)
);

comment on table public.checkpoint_signatures is 'Checkpoint signatures linking Ed25519 + ML-DSA-44 signatures to Merkle tree roots. ML-DSA-44 signature is nullable for v1 (Ed25519 only).';

-- ========================================
-- 4. INDEXES for Performance
-- ========================================

create index if not exists idx_log_entries_timestamp on public.log_entries(timestamp desc);
create index if not exists idx_log_entries_merkle_index on public.log_entries(merkle_index);
create index if not exists idx_log_entries_tree_size on public.log_entries(tree_size);
create index if not exists idx_checkpoint_signatures_entry_id on public.checkpoint_signatures(entry_id);
create index if not exists idx_checkpoint_signatures_signed_at on public.checkpoint_signatures(signed_at desc);
create index if not exists idx_checkpoint_signatures_merkle_root on public.checkpoint_signatures(merkle_root);

-- ========================================
-- 5. SECURITY: ROW LEVEL SECURITY (RLS)
-- ========================================

alter table public.log_entries enable row level security;
alter table public.checkpoint_signatures enable row level security;

-- Policy: Allow anonymous/public read for Merkle root queries
create policy "allow_public_read_log_entries" on public.log_entries
    for select using (true);

create policy "allow_public_read_checkpoint_signatures" on public.checkpoint_signatures
    for select using (true);

-- Policy: Allow authenticated users to insert (for truth feed)
create policy "allow_authenticated_insert_log_entries" on public.log_entries
    for insert to authenticated with check (true);

create policy "allow_authenticated_insert_checkpoint_signatures" on public.checkpoint_signatures
    for insert to authenticated with check (true);

-- ========================================
-- 6. TRIGGER FUNCTIONS
-- ========================================

-- ========================================
-- 6.1: update_timestampTrigger
-- Automatically updates the `updated_at` timestamp
-- ========================================

create or replace function public.handle_timestamp()
returns trigger as $$
begin
    new.timestamp = now();
    return new;
end;
language plpgsql security definer;

-- ========================================
-- 6.2: update_log_entries_timestamp
-- Trigger on log_entries to update timestamp on inserts/updates
-- ========================================

create trigger log_entries_timestamp_trigger
    before insert or update on public.log_entries
    for each row
    execute function public.handle_timestamp();

-- ========================================
-- 6.3: validate_checkpoint_trigger
-- Validates checkpoint signature integrity on insert
-- ========================================

create or replace function public.validate_checkpoint()
returns trigger as $$
declare
    v_entry public.log_entries%rowtype;
    v_count integer;
begin
    -- For inserts into checkpoint_signatures, validate referential integrity
    if (TG_OP = 'INSERT') then
        -- Check that the referenced entry exists
        select * into v_entry from public.log_entries where entry_id = new.entry_id;

        if v_entry is null then
            -- Referenced entry doesn't exist - reject insert
            raise exception 'Referenced log_entry with entry_id % does not exist', new.entry_id using hint = 'Ensure the log entry was created first via /api/log POST';
        end if;

        -- Optional: Validate that merkle_root matches the entry's tree context
        -- This is a soft validation - full signature verification happens in Rust core-api
        if new.merkle_root IS NOT NULL then
            -- Check merkle_root length and basic validity
            if char_length(new.merkle_root) != 32 then
                raise exception 'Invalid merkle_root length. Expected 32 bytes, got %', char_length(new.merkle_root);
            end if;
        end if;
    end if;

    return new;
end;
language plpgsql security definer;

create trigger checkpoint_validity_trigger
    before insert on public.checkpoint_signatures
    for each row
    execute function public.validate_checkpoint();

-- ========================================
-- 7. DEFAULT DATA: Genesis Entry
-- ========================================

-- Insert the genesis entry if not exists (idempotent)
insert into public.log_entries (
    id, entry_id, commitment, content_hash, action_type, actor_type,
    merkle_index, tree_size, is_genesis, signatures
)
values (
    gen_random_uuid(),
    gen_random_uuid(), -- Will be overwritten if needed
    decode('0000000000000000000000000000000000000000000000000000000000000000', 'hex'), -- 64 zeros genesis hash
    null,
    'Genesis',
    'System',
    0,
    1,
    true,
    '{"ed25519": "genesis", "mldsa44": ""}'::jsonb
)
on conflict (entry_id) do nothing;

-- ========================================
-- 8. VIEWS for API Consumption
-- ========================================

-- View: Simplified entry view for API responses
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

-- ========================================
-- 9. HELPFUL QUERIES
-- ========================================

-- Get current merkle root (latest entry's commitment)
-- select commitment from public.log_entries where is_genesis = true order by timestamp desc limit 1;

-- Get tree size at any point
-- select tree_size, count(*) from public.log_entries group by tree_size order by tree_size desc limit 1;

-- Get all checkpoint signatures for an entry
-- select * from public.checkpoint_signatures where entry_id = '<entry-uuid>';

-- Verify chain integrity (count entries)
-- select count(*) as total_entries from public.log_entries where is_genesis = false;