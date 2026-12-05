begin;

create schema client_intake;
revoke all on schema client_intake from public, anon, authenticated, service_role;

create type client_intake.case_details as (
    "fullName" text,
    phone text,
    email text,
    street text,
    city text,
    region text,
    "postalCode" text,
    "filingStatus" text,
    notes text
);

create table client_intake.cases (
    id uuid primary key default gen_random_uuid(),
    client_id uuid not null references auth.users (id),
    preparer_id uuid not null references auth.users (id),
    tax_year smallint not null check (tax_year between 1900 and 2200),
    status text not null default 'draft' check (status in ('draft', 'submitted')),
    details client_intake.case_details,
    unique (client_id, tax_year),
    check (client_id <> preparer_id),
    check (status = 'draft' or details is not null),
    check (details is not distinct from null or (
        details is not null
        and length((details)."fullName") <= 200
        and length((details).phone) <= 80
        and length((details).email) <= 320
        and length((details).street) <= 300
        and length((details).city) <= 160
        and length((details).region) <= 160
        and length((details)."postalCode") <= 40
        and length((details)."filingStatus") <= 100
        and length((details).notes) <= 10000
    ))
);

create index on client_intake.cases (preparer_id) where status = 'submitted';

create table client_intake.documents (
    id uuid primary key default gen_random_uuid(),
    case_id uuid not null references client_intake.cases (id) on delete cascade,
    name text not null check (
        length(btrim(name)) > 0 and length(name) <= 255
        and name !~ '[[:cntrl:]]' and position('/' in name) = 0 and position(chr(92) in name) = 0
    ),
    category text not null check (category in ('w2', '1099', 'prior-return', 'supporting')),
    mime text not null check (mime in ('application/pdf', 'image/jpeg', 'image/png')),
    size integer not null check (size between 1 and 5242880),
    data bytea not null check (octet_length(data) = size),
    uploaded_at timestamptz not null default now()
);

create index on client_intake.documents (case_id);

create table client_intake.audit_events (
    id uuid primary key default gen_random_uuid(),
    event text not null check (event in ('submit', 'staff_download')),
    actor_id uuid not null,
    case_id uuid not null,
    document_id uuid,
    occurred_at timestamptz not null default now(),
    check ((event = 'staff_download') = (document_id is not null))
);

alter table client_intake.cases enable row level security;
alter table client_intake.documents enable row level security;
alter table client_intake.audit_events enable row level security;
revoke all on all tables in schema client_intake from public, anon, authenticated, service_role;

-- The parent row serializes all draft mutations, including quota checks and submission.
create function client_intake.lock_draft(p_user_id uuid, p_case_id uuid) returns boolean
language plpgsql set search_path = pg_catalog as $$
begin
    perform 1 from client_intake.cases
    where id = p_case_id and client_id = p_user_id and status = 'draft'
    for update;
    return found;
end;
$$;

revoke all on function client_intake.lock_draft(uuid, uuid) from public, anon, authenticated, service_role;

create function public.client_intake_list(p_user_id uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog as $$
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id,
        'taxYear', c.tax_year,
        'status', c.status,
        'role', case when c.client_id = p_user_id then 'client' else 'preparer' end,
        'clientName', case when c.preparer_id = p_user_id then (c.details)."fullName" end
    ) order by c.tax_year desc, c.id), '[]'::jsonb)
    from client_intake.cases c
    where c.client_id = p_user_id or (c.preparer_id = p_user_id and c.status = 'submitted');
$$;

create function public.client_intake_case(p_user_id uuid, p_case_id uuid) returns jsonb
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
                'id', d.id, 'name', d.name, 'category', d.category, 'mime', d.mime, 'size', d.size
            ) order by d.uploaded_at, d.id)
            from client_intake.documents d where d.case_id = c.id
        ), '[]'::jsonb)
    )
    from client_intake.cases c
    where c.id = p_case_id
      and (c.client_id = p_user_id or (c.preparer_id = p_user_id and c.status = 'submitted'));
$$;

create function public.client_intake_save(
    p_user_id uuid, p_case_id uuid, p_full_name text, p_phone text, p_email text,
    p_street text, p_city text, p_region text, p_postal_code text, p_filing_status text, p_notes text
) returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
begin
    if not client_intake.lock_draft(p_user_id, p_case_id) then
        return false;
    end if;
    update client_intake.cases set details = row(
        p_full_name, p_phone, p_email, p_street, p_city, p_region, p_postal_code, p_filing_status, p_notes
    )::client_intake.case_details where id = p_case_id;
    return true;
end;
$$;

create function public.client_intake_submit(p_user_id uuid, p_case_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
begin
    if not client_intake.lock_draft(p_user_id, p_case_id) then
        return false;
    end if;
    update client_intake.cases set status = 'submitted' where id = p_case_id and details is not null;
    if not found then
        return false;
    end if;
    insert into client_intake.audit_events (event, actor_id, case_id)
    values ('submit', p_user_id, p_case_id);
    return true;
end;
$$;

create function public.client_intake_upload(
    p_user_id uuid, p_case_id uuid, p_name text, p_category text, p_mime text, p_base64 text
) returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
declare
    file_data bytea;
    file_size integer;
begin
    if not client_intake.lock_draft(p_user_id, p_case_id) then
        return false;
    end if;
    -- Bound the input before allocating decoded bytes, then check the exact size.
    if p_base64 is null or octet_length(p_base64) not between 4 and 6990508
        or (select count(*) from client_intake.documents where case_id = p_case_id) >= 12 then
        return false;
    end if;
    file_data := decode(p_base64, 'base64');
    file_size := octet_length(file_data);
    if file_size not between 1 and 5242880 then
        return false;
    end if;
    insert into client_intake.documents (case_id, name, category, mime, size, data)
    values (p_case_id, p_name, p_category, p_mime, file_size, file_data);
    return true;
end;
$$;

create function public.client_intake_remove(p_user_id uuid, p_case_id uuid, p_document_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
begin
    if not client_intake.lock_draft(p_user_id, p_case_id) then
        return false;
    end if;
    delete from client_intake.documents where case_id = p_case_id and id = p_document_id;
    return found;
end;
$$;

create function public.client_intake_download(p_user_id uuid, p_case_id uuid, p_document_id uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog as $$
declare
    document jsonb;
    staff boolean;
begin
    select jsonb_build_object('name', d.name, 'mime', d.mime, 'base64', encode(d.data, 'base64')),
           c.preparer_id = p_user_id
    into document, staff
    from client_intake.cases c join client_intake.documents d on d.case_id = c.id
    where c.id = p_case_id and d.id = p_document_id
      and (c.client_id = p_user_id or (c.preparer_id = p_user_id and c.status = 'submitted'))
    for share of c;
    if staff then
        insert into client_intake.audit_events (event, actor_id, case_id, document_id)
        values ('staff_download', p_user_id, p_case_id, p_document_id);
    end if;
    return document;
end;
$$;

revoke all on function
    public.client_intake_list(uuid),
    public.client_intake_case(uuid, uuid),
    public.client_intake_save(uuid, uuid, text, text, text, text, text, text, text, text, text),
    public.client_intake_submit(uuid, uuid),
    public.client_intake_upload(uuid, uuid, text, text, text, text),
    public.client_intake_remove(uuid, uuid, uuid),
    public.client_intake_download(uuid, uuid, uuid)
from public, anon, authenticated, service_role;

grant execute on function
    public.client_intake_list(uuid),
    public.client_intake_case(uuid, uuid),
    public.client_intake_save(uuid, uuid, text, text, text, text, text, text, text, text, text),
    public.client_intake_submit(uuid, uuid),
    public.client_intake_upload(uuid, uuid, text, text, text, text),
    public.client_intake_remove(uuid, uuid, uuid),
    public.client_intake_download(uuid, uuid, uuid)
to service_role;

commit;
