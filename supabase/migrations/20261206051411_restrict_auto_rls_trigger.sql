begin;

-- New hosted projects include this DDL event trigger. It has no public RPC use.
-- Local fixtures and older projects may not have it.
do $$
begin
    if exists (
        select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'rls_auto_enable'
          and p.pronargs = 0 and p.prorettype = 'event_trigger'::regtype
    ) then
        revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
    end if;
end;
$$;

commit;
