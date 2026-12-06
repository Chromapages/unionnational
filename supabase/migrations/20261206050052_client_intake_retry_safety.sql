begin;

-- One locked transaction saves the final details and submits. A lost response can
-- be retried with the same details without another audit event or Mac job.
create function public.client_intake_submit_details(
    p_user_id uuid, p_case_id uuid, p_full_name text, p_phone text, p_email text,
    p_street text, p_city text, p_region text, p_postal_code text, p_filing_status text, p_notes text
) returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
declare
    v_case client_intake.cases;
    v_details client_intake.case_details := row(
        p_full_name, p_phone, p_email, p_street, p_city, p_region, p_postal_code, p_filing_status, p_notes
    )::client_intake.case_details;
begin
    select * into v_case from client_intake.cases
    where id = p_case_id and client_id = p_user_id for update;
    if not found then
        return false;
    end if;
    if v_case.status = 'submitted' then
        return v_case.details is not distinct from v_details;
    end if;
    if not public.client_intake_save(
        p_user_id, p_case_id, p_full_name, p_phone, p_email,
        p_street, p_city, p_region, p_postal_code, p_filing_status, p_notes
    ) then
        return false;
    end if;
    if not public.client_intake_submit(p_user_id, p_case_id) then
        raise exception 'Intake submission failed';
    end if;
    return true;
end;
$$;

revoke all on function public.client_intake_submit_details(
    uuid, uuid, text, text, text, text, text, text, text, text, text
) from public, anon, authenticated, service_role;
grant execute on function public.client_intake_submit_details(
    uuid, uuid, text, text, text, text, text, text, text, text, text
) to service_role;

-- At most twelve files are compared under the existing parent-row lock.
-- Identical bytes and metadata are one document, including retries at quota.
create or replace function public.client_intake_upload(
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
    insert into client_intake.documents (case_id, name, category, mime, size, data)
    values (p_case_id, p_name, p_category, p_mime, file_size, file_data);
    return true;
end;
$$;

commit;
