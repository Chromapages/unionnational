begin;

alter table client_intake.cases add column mac_worker_id uuid;

create table client_intake.mac_jobs (
    id uuid primary key default gen_random_uuid(),
    case_id uuid not null unique references client_intake.cases (id) on delete cascade,
    worker_id uuid not null,
    queued_at timestamptz not null default clock_timestamp(),
    lease_id uuid,
    lease_expires_at timestamptz,
    completed_at timestamptz,
    check ((lease_id is null) = (lease_expires_at is null)),
    check (completed_at is null or lease_id is not null)
);

create index on client_intake.mac_jobs (worker_id, queued_at, id) where completed_at is null;

alter table client_intake.mac_jobs enable row level security;
revoke all on client_intake.mac_jobs from public, anon, authenticated, service_role;

create function client_intake.enqueue_mac_job() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
    insert into client_intake.mac_jobs (case_id, worker_id) values (new.id, new.mac_worker_id);
    return null;
end;
$$;

create trigger enqueue_mac_job after update of status on client_intake.cases
for each row when (old.status = 'draft' and new.status = 'submitted' and new.mac_worker_id is not null)
execute function client_intake.enqueue_mac_job();

create function public.client_intake_mac_claim(p_worker_id uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog as $$
declare
    v_job_id uuid;
    v_lease_id uuid;
    v_manifest jsonb;
begin
    select j.id into v_job_id
    from client_intake.cases c join client_intake.mac_jobs j on j.case_id = c.id
    where j.worker_id = p_worker_id
      and c.mac_worker_id = p_worker_id and c.status = 'submitted'
      and j.completed_at is null
      and (j.lease_expires_at is null or j.lease_expires_at <= clock_timestamp())
    order by j.queued_at, j.id
    limit 1
    for share of c skip locked for update of j skip locked;

    if not found then
        return null;
    end if;

    update client_intake.mac_jobs
    set lease_id = gen_random_uuid(), lease_expires_at = clock_timestamp() + interval '15 minutes'
    where id = v_job_id returning lease_id into v_lease_id;

    select jsonb_build_object(
        'jobId', v_job_id, 'leaseId', v_lease_id, 'caseId', c.id, 'clientId', c.client_id,
        'taxYear', c.tax_year, 'details', to_jsonb(c.details), 'documents', coalesce((
            select jsonb_agg(jsonb_build_object(
                'id', d.id, 'name', d.name, 'mime', d.mime, 'category', d.category, 'size', d.size,
                'sha256', encode(sha256(d.data), 'hex')
            ) order by d.uploaded_at, d.id)
            from client_intake.documents d where d.case_id = c.id
        ), '[]'::jsonb)
    ) into v_manifest
    from client_intake.cases c join client_intake.mac_jobs j on j.case_id = c.id
    where j.id = v_job_id;

    return v_manifest;
end;
$$;

create function client_intake.lock_mac_job(p_worker_id uuid, p_job_id uuid, p_lease_id uuid)
returns client_intake.mac_jobs
language sql set search_path = pg_catalog as $$
    -- Lock the case first so assignment changes and case deletion serialize with job operations.
    with locked_case as materialized (
        select c.id
        from client_intake.cases c join client_intake.mac_jobs j on j.case_id = c.id
        where j.id = p_job_id and j.worker_id = p_worker_id and j.lease_id = p_lease_id
          and c.mac_worker_id = p_worker_id and c.status = 'submitted'
        for share of c
    )
    select j.*
    from locked_case c join client_intake.mac_jobs j on j.case_id = c.id
    where j.id = p_job_id and j.lease_id = p_lease_id
    for update of j;
$$;

create function public.client_intake_mac_renew(p_worker_id uuid, p_job_id uuid, p_lease_id uuid)
returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
declare
    v_job client_intake.mac_jobs := client_intake.lock_mac_job(p_worker_id, p_job_id, p_lease_id);
begin
    if v_job.id is null or v_job.completed_at is not null or v_job.lease_expires_at <= clock_timestamp() then
        return false;
    end if;

    update client_intake.mac_jobs set lease_expires_at = clock_timestamp() + interval '15 minutes'
    where id = v_job.id;
    return true;
end;
$$;

create function public.client_intake_mac_file(
    p_worker_id uuid, p_job_id uuid, p_lease_id uuid, p_document_id uuid
) returns jsonb
language plpgsql security definer set search_path = pg_catalog as $$
declare
    v_job client_intake.mac_jobs := client_intake.lock_mac_job(p_worker_id, p_job_id, p_lease_id);
    v_file jsonb;
begin
    if v_job.id is null or v_job.completed_at is not null or v_job.lease_expires_at <= clock_timestamp() then
        return null;
    end if;

    select jsonb_build_object('base64', encode(d.data, 'base64'), 'size', d.size) into v_file
    from client_intake.documents d where d.case_id = v_job.case_id and d.id = p_document_id;
    return v_file;
end;
$$;

create function public.client_intake_mac_complete(p_worker_id uuid, p_job_id uuid, p_lease_id uuid)
returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
declare
    v_job client_intake.mac_jobs := client_intake.lock_mac_job(p_worker_id, p_job_id, p_lease_id);
    v_now timestamptz := clock_timestamp();
begin
    if v_job.id is null then
        return false;
    end if;
    if v_job.completed_at is not null then
        return true;
    end if;
    if v_job.lease_expires_at <= v_now then
        return false;
    end if;

    update client_intake.mac_jobs set completed_at = v_now where id = v_job.id;
    return true;
end;
$$;

revoke all on function
    client_intake.enqueue_mac_job(),
    client_intake.lock_mac_job(uuid, uuid, uuid),
    public.client_intake_mac_claim(uuid),
    public.client_intake_mac_renew(uuid, uuid, uuid),
    public.client_intake_mac_file(uuid, uuid, uuid, uuid),
    public.client_intake_mac_complete(uuid, uuid, uuid)
from public, anon, authenticated, service_role;

grant execute on function
    public.client_intake_mac_claim(uuid),
    public.client_intake_mac_renew(uuid, uuid, uuid),
    public.client_intake_mac_file(uuid, uuid, uuid, uuid),
    public.client_intake_mac_complete(uuid, uuid, uuid)
to service_role;

commit;
