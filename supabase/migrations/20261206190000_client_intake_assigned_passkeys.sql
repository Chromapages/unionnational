begin;

create table client_intake.assigned_access (
    user_id uuid primary key references auth.users(id) on delete cascade,
    legacy_disabled boolean not null default false,
    recovery_session uuid,
    revoked_at timestamptz
);

create table client_intake.access_requests (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    session_id uuid not null,
    origin text not null,
    purpose text not null check (purpose in ('staff', 'invited')),
    kind text not null check (kind in ('setup', 'recovery')),
    created_at timestamptz not null default clock_timestamp(),
    expires_at timestamptz not null,
    approved_by uuid references auth.users(id),
    approved_at timestamptz,
    identity_check text check (identity_check in ('in_person', 'known_number', 'staff_records', 'existing_factor')),
    used_at timestamptz,
    notified_at timestamptz
);
create index on client_intake.access_requests (expires_at) where used_at is null;
create index on client_intake.access_requests (user_id, session_id);

create table client_intake.assigned_keys (
    id text primary key,
    user_id uuid not null references auth.users(id) on delete cascade,
    purpose text not null check (purpose in ('staff', 'invited')),
    public_key text not null,
    counter bigint not null check (counter >= 0),
    verified_at timestamptz
);
create index on client_intake.assigned_keys (user_id, purpose);

create table client_intake.assigned_key_challenges (
    session_id uuid primary key,
    user_id uuid not null references auth.users(id) on delete cascade,
    origin text not null,
    purpose text not null check (purpose in ('staff', 'invited')),
    challenge text not null,
    enrollment boolean not null,
    expires_at timestamptz not null
);
create index on client_intake.assigned_key_challenges (expires_at);

create table client_intake.assigned_key_unlocks (
    session_id uuid primary key,
    user_id uuid not null references auth.users(id) on delete cascade,
    origin text not null,
    purpose text not null check (purpose in ('staff', 'invited')),
    key_id text not null references client_intake.assigned_keys(id) on delete cascade,
    verified_at timestamptz not null
);
create index on client_intake.assigned_key_unlocks (verified_at);

alter table client_intake.assigned_access enable row level security;
alter table client_intake.access_requests enable row level security;
alter table client_intake.assigned_keys enable row level security;
alter table client_intake.assigned_key_challenges enable row level security;
alter table client_intake.assigned_key_unlocks enable row level security;
revoke all on client_intake.assigned_access, client_intake.access_requests, client_intake.assigned_keys,
    client_intake.assigned_key_challenges, client_intake.assigned_key_unlocks from public, anon, authenticated, service_role;

create function client_intake.assigned_purpose(p_user_id uuid, p_approver uuid) returns text
language sql stable set search_path = pg_catalog as $$
    select case
        when p_user_id = p_approver or exists (select 1 from client_intake.cases where preparer_id = p_user_id)
            then 'staff'
        when exists (select 1 from client_intake.cases where client_id = p_user_id and not self_service)
            then 'invited'
    end;
$$;

create function public.client_intake_assigned_state(
    p_user_id uuid, p_session_id uuid, p_origin text, p_approver uuid, p_authenticated_at bigint
) returns jsonb
language sql stable security definer set search_path = pg_catalog as $$
    select jsonb_build_object(
        'purpose', role.value,
        'legacyDisabled', coalesce(a.legacy_disabled, false),
        'revoked', coalesce(to_timestamp(p_authenticated_at) <= a.revoked_at and
                           p_session_id is distinct from a.recovery_session, false),
        'challenge', c.challenge, 'enrollment', c.enrollment,
        'unlocked', u.verified_at is not null,
        'fresh', coalesce(u.verified_at > statement_timestamp() - interval '5 minutes', false),
        'approved', exists (
            select 1 from client_intake.access_requests
            where user_id = p_user_id and session_id = p_session_id and origin = p_origin
              and purpose = role.value and approved_at is not null and used_at is null and expires_at > statement_timestamp()
        ),
        'pendingRequestId', (
            select id from client_intake.access_requests
            where user_id = p_user_id and session_id = p_session_id and origin = p_origin
              and purpose = role.value and approved_at is null and expires_at > statement_timestamp()
            limit 1
        ),
        'credentials', coalesce((
            select jsonb_agg(jsonb_build_object('id', id, 'publicKey', public_key, 'counter', counter, 'verified', verified_at is not null))
            from client_intake.assigned_keys where user_id = p_user_id and purpose = role.value
        ), '[]'::jsonb)
    )
    from (select client_intake.assigned_purpose(p_user_id, p_approver) as value) as role
    left join client_intake.assigned_access a on a.user_id = p_user_id
    left join client_intake.assigned_key_challenges c on c.session_id = p_session_id and c.user_id = p_user_id
        and c.origin = p_origin and c.purpose = role.value and c.expires_at > statement_timestamp()
    left join client_intake.assigned_key_unlocks u on u.session_id = p_session_id and u.user_id = p_user_id
        and u.origin = p_origin and u.purpose = role.value and u.verified_at > statement_timestamp() - interval '15 minutes';
$$;

create function public.client_intake_access_request(
    p_user_id uuid, p_session_id uuid, p_origin text, p_approver uuid, p_authenticated_at bigint,
    p_kind text, p_existing_factor boolean
) returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
declare
    v_purpose text := client_intake.assigned_purpose(p_user_id, p_approver);
    v_state jsonb;
begin
    if v_purpose is null or p_kind not in ('setup', 'recovery') then return false; end if;
    insert into client_intake.assigned_access(user_id) values (p_user_id) on conflict do nothing;
    perform 1 from client_intake.assigned_access where user_id = p_user_id for update;
    v_state := public.client_intake_assigned_state(p_user_id, p_session_id, p_origin, p_approver, p_authenticated_at);
    if (v_state->>'revoked')::boolean or
       ((p_kind = 'setup') <> (jsonb_array_length(v_state->'credentials') = 0)) or
       (p_user_id = p_approver and (p_kind <> 'setup' or not p_existing_factor)) then
        return false;
    end if;
    if exists (select 1 from client_intake.access_requests
        where user_id = p_user_id and session_id = p_session_id and origin = p_origin and purpose = v_purpose
          and kind = p_kind and used_at is null and expires_at > clock_timestamp()) then
        if p_existing_factor and p_kind = 'setup' then
            update client_intake.access_requests
            set approved_by = p_user_id, approved_at = clock_timestamp(), identity_check = 'existing_factor'
            where user_id = p_user_id and session_id = p_session_id and origin = p_origin and purpose = v_purpose
              and kind = p_kind and approved_at is null and expires_at > clock_timestamp();
        end if;
        return true;
    end if;
    insert into client_intake.access_requests (user_id, session_id, origin, purpose, kind, expires_at, approved_by, approved_at, identity_check)
    values (p_user_id, p_session_id, p_origin, v_purpose, p_kind, clock_timestamp() + interval '10 minutes',
        case when p_existing_factor and p_kind = 'setup' then p_user_id end,
        case when p_existing_factor and p_kind = 'setup' then clock_timestamp() end,
        case when p_existing_factor and p_kind = 'setup' then 'existing_factor' end);
    return true;
end;
$$;

create function public.client_intake_access_queue(p_origin text, p_include_email boolean) returns jsonb
language sql stable security definer set search_path = pg_catalog as $$
    select coalesce(jsonb_agg(
        case when p_include_email then jsonb_build_object('id', r.id, 'kind', r.kind, 'email', u.email)
             else jsonb_build_object('id', r.id, 'kind', r.kind)
        end order by r.created_at), '[]'::jsonb)
    from (
        select * from client_intake.access_requests
        where origin = p_origin and approved_at is null and expires_at > statement_timestamp()
          and (p_include_email or notified_at is null)
        order by created_at limit 25
    ) r join auth.users u on u.id = r.user_id;
$$;

create function public.client_intake_access_notified(p_request_id uuid, p_origin text) returns boolean
language sql security definer set search_path = pg_catalog as $$
    update client_intake.access_requests set notified_at = coalesce(notified_at, clock_timestamp())
    where id = p_request_id and origin = p_origin returning true;
$$;

create function public.client_intake_access_approve(p_request_id uuid, p_approver uuid, p_origin text, p_identity_check text)
returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
declare
    v_request client_intake.access_requests;
begin
    if p_identity_check not in ('in_person', 'known_number', 'staff_records') then return false; end if;
    select * into v_request from client_intake.access_requests where id = p_request_id and origin = p_origin;
    if not found or v_request.user_id = p_approver then return false; end if;
    perform 1 from client_intake.assigned_access where user_id = v_request.user_id for update;
    update client_intake.access_requests
    set approved_by = p_approver, approved_at = clock_timestamp(), identity_check = p_identity_check
    where id = p_request_id and approved_at is null and expires_at > clock_timestamp()
      and purpose = client_intake.assigned_purpose(v_request.user_id, p_approver)
      and exists (select 1 from client_intake.assigned_keys
                  where user_id = v_request.user_id and purpose = v_request.purpose) = (v_request.kind = 'recovery');
    if not found then return false; end if;
    if v_request.kind = 'recovery' then
        update client_intake.assigned_access
        set legacy_disabled = true, recovery_session = v_request.session_id, revoked_at = clock_timestamp()
        where user_id = v_request.user_id;
        delete from client_intake.assigned_key_unlocks where user_id = v_request.user_id;
        delete from client_intake.assigned_key_challenges where user_id = v_request.user_id;
        delete from client_intake.assigned_keys where user_id = v_request.user_id;
        update client_intake.access_requests set expires_at = clock_timestamp()
        where user_id = v_request.user_id and id <> v_request.id and used_at is null;
    else
        -- Only the request Jason verified can authorize the first credential.
        update client_intake.access_requests set expires_at = clock_timestamp()
        where user_id = v_request.user_id and purpose = v_request.purpose and kind = 'setup'
          and id <> v_request.id and used_at is null and expires_at > clock_timestamp();
    end if;
    return true;
end;
$$;

create function public.client_intake_assigned_begin(
    p_user_id uuid, p_session_id uuid, p_origin text, p_approver uuid, p_authenticated_at bigint,
    p_challenge text, p_enrollment boolean
) returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
declare
    v_state jsonb := public.client_intake_assigned_state(p_user_id, p_session_id, p_origin, p_approver, p_authenticated_at);
    v_count int := jsonb_array_length(v_state->'credentials');
begin
    if v_state->>'purpose' is null or (v_state->>'revoked')::boolean or
       (p_enrollment and not ((v_count = 0 and (v_state->>'approved')::boolean) or
                              (v_count = 1 and (v_state->>'fresh')::boolean))) or
       (not p_enrollment and v_count = 0) then return false; end if;
    delete from client_intake.assigned_key_challenges where expires_at <= statement_timestamp();
    delete from client_intake.assigned_key_unlocks where verified_at <= statement_timestamp() - interval '15 minutes';
    insert into client_intake.assigned_key_challenges values (
        p_session_id, p_user_id, p_origin, v_state->>'purpose', p_challenge, p_enrollment,
        clock_timestamp() + interval '3 minutes'
    ) on conflict (session_id) do update set
        challenge = excluded.challenge, enrollment = excluded.enrollment, expires_at = excluded.expires_at
    where assigned_key_challenges.user_id = excluded.user_id and assigned_key_challenges.purpose = excluded.purpose
      and assigned_key_challenges.origin = excluded.origin;
    return found;
end;
$$;

create function public.client_intake_assigned_finish(
    p_user_id uuid, p_session_id uuid, p_origin text, p_approver uuid, p_authenticated_at bigint,
    p_challenge text, p_key_id text, p_public_key text, p_current_counter bigint, p_new_counter bigint
) returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
declare
    v_state jsonb;
    v_count int;
    v_purpose text;
begin
    perform 1 from client_intake.assigned_access where user_id = p_user_id for update;
    if not found then return false; end if;
    v_state := public.client_intake_assigned_state(p_user_id, p_session_id, p_origin, p_approver, p_authenticated_at);
    v_purpose := v_state->>'purpose';
    if v_purpose is null or (v_state->>'revoked')::boolean then return false; end if;

    delete from client_intake.assigned_key_challenges
    where session_id = p_session_id and user_id = p_user_id and origin = p_origin and purpose = v_purpose
      and challenge = p_challenge and enrollment = (p_public_key <> '') and expires_at > clock_timestamp();
    if not found then return false; end if;
    if p_public_key <> '' then
        select count(*) into v_count from client_intake.assigned_keys where user_id = p_user_id and purpose = v_purpose;
        if v_count = 0 then
            update client_intake.access_requests set used_at = clock_timestamp()
            where user_id = p_user_id and session_id = p_session_id and origin = p_origin and purpose = v_purpose
              and approved_at is not null and used_at is null and expires_at > clock_timestamp();
            if not found then return false; end if;
        elsif v_count >= 2 or not (v_state->>'fresh')::boolean then
            return false;
        end if;
        insert into client_intake.assigned_keys (id, user_id, purpose, public_key, counter)
        values (p_key_id, p_user_id, v_purpose, p_public_key, p_new_counter);
        if v_count = 0 then
            update client_intake.access_requests set expires_at = clock_timestamp()
            where user_id = p_user_id and purpose = v_purpose and kind = 'setup'
              and used_at is null and expires_at > clock_timestamp();
        end if;
        return true;
    end if;

    update client_intake.assigned_keys set counter = p_new_counter, verified_at = clock_timestamp()
    where id = p_key_id and user_id = p_user_id and purpose = v_purpose and counter = p_current_counter
      and (p_new_counter > counter or (p_new_counter = 0 and counter = 0));
    if not found then return false; end if;

    insert into client_intake.assigned_key_unlocks values (
        p_session_id, p_user_id, p_origin, v_purpose, p_key_id, clock_timestamp()
    ) on conflict (session_id) do update set key_id = excluded.key_id, verified_at = excluded.verified_at
    where assigned_key_unlocks.user_id = excluded.user_id and assigned_key_unlocks.purpose = excluded.purpose
      and assigned_key_unlocks.origin = excluded.origin;
    if not found then return false; end if;
    return true;
end;
$$;

create function public.client_intake_passkey_cutover(
    p_user_id uuid, p_session_id uuid, p_origin text, p_approver uuid, p_authenticated_at bigint
) returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
declare
    v_state jsonb;
begin
    perform 1 from client_intake.assigned_access where user_id = p_user_id for update;
    v_state := public.client_intake_assigned_state(p_user_id, p_session_id, p_origin, p_approver, p_authenticated_at);
    if (v_state->>'revoked')::boolean or not (v_state->>'fresh')::boolean or
       (select count(*) from client_intake.assigned_keys where user_id = p_user_id and purpose = v_state->>'purpose'
           and verified_at is not null) < (case when v_state->>'purpose' = 'staff' then 2 else 1 end) then
        return false;
    end if;
    update client_intake.assigned_access set legacy_disabled = true where user_id = p_user_id;
    return found;
end;
$$;

revoke all on function client_intake.assigned_purpose(uuid, uuid),
    public.client_intake_assigned_state(uuid, uuid, text, uuid, bigint),
    public.client_intake_access_request(uuid, uuid, text, uuid, bigint, text, boolean),
    public.client_intake_access_queue(text, boolean), public.client_intake_access_notified(uuid, text),
    public.client_intake_access_approve(uuid, uuid, text, text),
    public.client_intake_assigned_begin(uuid, uuid, text, uuid, bigint, text, boolean),
    public.client_intake_assigned_finish(uuid, uuid, text, uuid, bigint, text, text, text, bigint, bigint),
    public.client_intake_passkey_cutover(uuid, uuid, text, uuid, bigint)
from public, anon, authenticated, service_role;
grant execute on function public.client_intake_assigned_state(uuid, uuid, text, uuid, bigint),
    public.client_intake_access_request(uuid, uuid, text, uuid, bigint, text, boolean),
    public.client_intake_access_queue(text, boolean), public.client_intake_access_notified(uuid, text),
    public.client_intake_access_approve(uuid, uuid, text, text),
    public.client_intake_assigned_begin(uuid, uuid, text, uuid, bigint, text, boolean),
    public.client_intake_assigned_finish(uuid, uuid, text, uuid, bigint, text, text, text, bigint, bigint),
    public.client_intake_passkey_cutover(uuid, uuid, text, uuid, bigint)
to service_role;

commit;
