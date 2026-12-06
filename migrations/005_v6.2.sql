-- ===========================================================================
-- YuleRSVP 6.2 (reply-YES texting) was replaced by 6.3 before going live.
-- This file intentionally does nothing. Run migrations/006_v6.3.sql instead.
-- (If you already ran the original 005, that's fine: 006 removes it.)
-- ===========================================================================
do $$
begin
  raise notice 'migrations/005_v6.2.sql is superseded. Run migrations/006_v6.3.sql.';
end;
$$;
