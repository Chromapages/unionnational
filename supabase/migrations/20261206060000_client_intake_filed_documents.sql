begin;

-- A document keeps its metadata and hash after the Mac confirms an exact copy
-- exists in the firm's records. Only the file bytes are removed from Supabase.
alter table client_intake.documents
    add column quarantined boolean not null default false,
    add column filed_at timestamptz,
    add column filed_path text,
    add column filed_sha256 text,
    alter column data drop not null;

alter table client_intake.documents
    add constraint documents_filing_state_check check (
        (filed_at is null) = (filed_path is null)
        and (filed_at is null) = (filed_sha256 is null)
    ),
    add constraint documents_filing_bytes_check check ((data is null) = (filed_at is not null)),
    add constraint documents_filed_path_check check (
        filed_path is null or (
            length(filed_path) between 1 and 1024
            and btrim(filed_path) <> ''
            and filed_path !~ '[[:cntrl:]]'
        )
    ),
    add constraint documents_filed_sha256_check check (
        filed_sha256 is null or filed_sha256 ~ '^[0-9a-f]{64}$'
    );

alter table client_intake.audit_events drop constraint audit_events_event_check;
alter table client_intake.audit_events drop constraint audit_events_check;
alter table client_intake.audit_events
    add constraint audit_events_event_check
        check (event in ('submit', 'staff_download', 'document_filed')),
    add constraint audit_events_check check ((event = 'submit') = (document_id is null));

create or replace function public.client_intake_case(p_user_id uuid, p_case_id uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog as $$
    select jsonb_build_object(
        'id', c.id,
        'taxYear', c.tax_year,
        'status', c.status,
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

create or replace function public.client_intake_download(p_user_id uuid, p_case_id uuid, p_document_id uuid)
returns jsonb
language plpgsql security definer set search_path = pg_catalog as $$
declare
    document jsonb;
    staff boolean;
begin
    select jsonb_build_object('name', d.name, 'mime', d.mime, 'base64', encode(d.data, 'base64')),
           c.preparer_id = p_user_id
    into document, staff
    from client_intake.cases c join client_intake.documents d on d.case_id = c.id
    where c.id = p_case_id and d.id = p_document_id and d.data is not null and not d.quarantined
      and (c.client_id = p_user_id or (c.preparer_id = p_user_id and c.status = 'submitted'))
    for share of c, d;
    if staff then
        insert into client_intake.audit_events (event, actor_id, case_id, document_id)
        values ('staff_download', p_user_id, p_case_id, p_document_id);
    end if;
    return document;
end;
$$;

create function client_intake.store_document(
    p_user_id uuid, p_case_id uuid, p_name text, p_category text, p_mime text, p_base64 text,
    p_worker_id uuid
) returns boolean
language plpgsql set search_path = pg_catalog as $$
declare
    file_data bytea;
    file_size integer;
begin
    if not client_intake.lock_draft(p_user_id, p_case_id) then
        return false;
    end if;
    if p_worker_id is not null and not exists (
        select 1 from client_intake.cases where id = p_case_id and mac_worker_id = p_worker_id
    ) then
        return false;
    end if;
    if p_base64 is null or octet_length(p_base64) not between 4 and 6990508 then
        return false;
    end if;
    file_data := decode(p_base64, 'base64');
    file_size := octet_length(file_data);
    if file_size not between 1 and 5242880 then
        return false;
    end if;
    if exists (
        select 1 from client_intake.documents
        where case_id = p_case_id and name = p_name and category = p_category
          and mime = p_mime and size = file_size and data = file_data
    ) then
        return true;
    end if;
    if (select count(*) from client_intake.documents where case_id = p_case_id) >= 12 then
        return false;
    end if;
    insert into client_intake.documents (case_id, name, category, mime, size, data, quarantined)
    values (p_case_id, p_name, p_category, p_mime, file_size, file_data, p_worker_id is not null);
    return true;
end;
$$;

create or replace function public.client_intake_upload(
    p_user_id uuid, p_case_id uuid, p_name text, p_category text, p_mime text, p_base64 text
) returns boolean
language sql security definer set search_path = pg_catalog as $$
    select client_intake.store_document(p_user_id, p_case_id, p_name, p_category, p_mime, p_base64, null);
$$;

create function public.client_intake_upload_for_mac(
    p_user_id uuid, p_case_id uuid, p_name text, p_category text, p_mime text, p_base64 text, p_worker_id uuid
) returns boolean
language sql security definer set search_path = pg_catalog as $$
    select case when p_worker_id is null then false else
        client_intake.store_document(p_user_id, p_case_id, p_name, p_category, p_mime, p_base64, p_worker_id)
    end;
$$;

create or replace function public.client_intake_submit(p_user_id uuid, p_case_id uuid)
returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
begin
    if not client_intake.lock_draft(p_user_id, p_case_id) then
        return false;
    end if;
    -- Staff may revoke a worker assignment; held documents must not be submitted without a queue destination.
    update client_intake.cases
    set status = 'submitted'
    where id = p_case_id and details is not null and (
        mac_worker_id is not null or not exists (
            select 1 from client_intake.documents where case_id = p_case_id and quarantined
        )
    );
    if not found then
        return false;
    end if;
    insert into client_intake.audit_events (event, actor_id, case_id)
    values ('submit', p_user_id, p_case_id);
    return true;
end;
$$;

revoke all on function
    client_intake.store_document(uuid, uuid, text, text, text, text, uuid),
    public.client_intake_upload_for_mac(uuid, uuid, text, text, text, text, uuid)
from public, anon, authenticated, service_role;
grant execute on function public.client_intake_upload_for_mac(uuid, uuid, text, text, text, text, uuid)
to service_role;

create or replace function public.client_intake_mac_claim(p_worker_id uuid) returns jsonb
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
                'sha256', coalesce(d.filed_sha256, encode(sha256(d.data), 'hex'))
            ) order by d.uploaded_at, d.id)
            from client_intake.documents d where d.case_id = c.id
        ), '[]'::jsonb)
    ) into v_manifest
    from client_intake.cases c join client_intake.mac_jobs j on j.case_id = c.id
    where j.id = v_job_id;

    return v_manifest;
end;
$$;

create or replace function public.client_intake_mac_file(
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
    from client_intake.documents d
    where d.case_id = v_job.case_id and d.id = p_document_id and d.filed_at is null;
    return v_file;
end;
$$;

create function public.client_intake_mac_filed(
    p_worker_id uuid, p_job_id uuid, p_lease_id uuid, p_document_id uuid,
    p_sha256 text, p_path text
) returns text
language plpgsql security definer set search_path = pg_catalog as $$
declare
    v_job client_intake.mac_jobs := client_intake.lock_mac_job(p_worker_id, p_job_id, p_lease_id);
    v_document client_intake.documents;
begin
    if v_job.id is null or v_job.lease_expires_at <= clock_timestamp() then
        return 'unavailable';
    end if;
    if p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$'
        or p_path is null or length(p_path) not between 1 and 1024
        or btrim(p_path) = '' or p_path ~ '[[:cntrl:]]' then
        return 'invalid';
    end if;

    select * into v_document from client_intake.documents
    where id = p_document_id and case_id = v_job.case_id
    for update;
    if not found then
        return 'unavailable';
    end if;

    -- A lost response is retried with the same evidence. Different evidence
    -- after filing cannot replace the recorded location or hash.
    if v_document.filed_at is not null then
        return case when v_document.filed_sha256 = p_sha256 and v_document.filed_path = p_path
            then 'duplicate' else 'conflict' end;
    end if;
    if v_job.completed_at is not null then
        return 'unavailable';
    end if;
    if p_path <> (
        select 'docs/' || c.tax_year || '/documents/' || v_document.id || '.' ||
            case v_document.mime when 'application/pdf' then 'pdf' when 'image/jpeg' then 'jpg' else 'png' end
        from client_intake.cases c where c.id = v_job.case_id
    ) then
        return 'invalid';
    end if;
    if encode(sha256(v_document.data), 'hex') <> p_sha256 then
        return 'mismatch';
    end if;

    update client_intake.documents
    set filed_at = clock_timestamp(), filed_path = p_path, filed_sha256 = p_sha256, data = null
    where id = v_document.id;

    insert into client_intake.audit_events (event, actor_id, case_id, document_id)
    values ('document_filed', p_worker_id, v_job.case_id, v_document.id);
    return 'filed';
end;
$$;

create or replace function public.client_intake_mac_complete(p_worker_id uuid, p_job_id uuid, p_lease_id uuid)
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
    -- Completion asserts that every original was filed in the firm's records.
    if exists (
        select 1 from client_intake.documents
        where case_id = v_job.case_id and filed_at is null
    ) then
        return false;
    end if;

    update client_intake.mac_jobs set completed_at = v_now where id = v_job.id;
    return true;
end;
$$;

revoke all on function public.client_intake_mac_filed(uuid, uuid, uuid, uuid, text, text)
from public, anon, authenticated, service_role;
grant execute on function public.client_intake_mac_filed(uuid, uuid, uuid, uuid, text, text)
to service_role;

commit;
