begin;

alter table client_intake.cases
    add column self_service boolean not null default false,
    alter column preparer_id drop not null,
    add constraint cases_assigned_preparer_check check (self_service or preparer_id is not null);

-- The legacy write paths must not let the new draft skip the future paid submission flow.
create or replace function client_intake.lock_draft(p_user_id uuid, p_case_id uuid) returns boolean
language plpgsql set search_path = pg_catalog as $$
begin
    perform 1 from client_intake.cases
    where id = p_case_id and client_id = p_user_id and status = 'draft' and not self_service
    for update;
    return found;
end;
$$;

create function public.client_intake_start(p_user_id uuid, p_tax_year smallint) returns uuid
language plpgsql security definer set search_path = pg_catalog as $$
declare
    v_case_id uuid;
begin
    -- The unique client/year key also protects existing assigned cases and concurrent retries.
    insert into client_intake.cases (client_id, tax_year, self_service)
    values (p_user_id, p_tax_year, true)
    on conflict (client_id, tax_year) do nothing
    returning id into v_case_id;

    if not found then
        select id into v_case_id from client_intake.cases
        where client_id = p_user_id and tax_year = p_tax_year and self_service;
    end if;
    return v_case_id;
end;
$$;

create or replace function public.client_intake_case(p_user_id uuid, p_case_id uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog as $$
    select jsonb_build_object(
        'id', c.id,
        'taxYear', c.tax_year,
        'status', c.status,
        'selfService', c.self_service,
        'role', case when c.client_id = p_user_id then 'client' else 'preparer' end,
        'clientName', case when c.preparer_id = p_user_id then (c.details)."fullName" end,
        'details', to_jsonb(c.details),
        'documents', coalesce((
            select jsonb_agg(jsonb_build_object(
                'id', d.id, 'name', d.name, 'category', d.category, 'mime', d.mime, 'size', d.size,
                'stored', d.data is not null and not d.quarantined
            ) order by d.uploaded_at, d.id)
            from client_intake.documents d where d.case_id = c.id
        ), '[]'::jsonb)
    )
    from client_intake.cases c
    where c.id = p_case_id
      and (c.client_id = p_user_id or (c.preparer_id = p_user_id and c.status = 'submitted'));
$$;

revoke all on function public.client_intake_start(uuid, smallint) from public, anon, authenticated, service_role;
grant execute on function public.client_intake_start(uuid, smallint) to service_role;

commit;
