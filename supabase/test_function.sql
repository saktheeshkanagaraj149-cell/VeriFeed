-- =========================================================================
-- TEST: Isolated trigger function (standalone, no other statements)
-- Run this FIRST to verify function syntax works
-- =========================================================================

create or replace function public.handle_timestamp()
returns trigger as $$
begin
    new.timestamp := now();
    return new;
end;
language plpgsql;

-- immediately test it:
select public.handle_timestamp() is not null as function_works;
-- If above returns "t", the function syntax is correct