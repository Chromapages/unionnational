begin;

create table client_intake.passkeys (
    user_id uuid primary key references auth.users(id) on delete cascade,
    credential_id text not null unique,
    public_key text not null,
    counter bigint not null check (counter >= 0)
);

create table client_intake.passkey_sessions (
    session_id uuid primary key,
    user_id uuid not null references auth.users(id) on delete cascade,
    origin text not null,
    challenge text,
    verified_credential_id text references client_intake.passkeys(credential_id) on delete cascade,
    expires_at timestamptz not null,
    check ((challenge is null) = (verified_credential_id is not null))
);
create index on client_intake.passkey_sessions (expires_at);
alter table client_intake.passkeys enable row level security;
alter table client_intake.passkey_sessions enable row level security;
revoke all on client_intake.passkeys, client_intake.passkey_sessions from public, anon, authenticated, service_role;

create function public.client_intake_passkey_state(p_user_id uuid, p_session_id uuid, p_origin text) returns jsonb
language sql stable security definer set search_path = pg_catalog as $$
    select jsonb_build_object(
        'credential', (select jsonb_build_object('id', credential_id, 'publicKey', public_key, 'counter', counter)
                       from client_intake.passkeys where user_id = p_user_id),
        'challenge', s.challenge,
        'unlocked', s.verified_credential_id is not null
    )
    from (select 1) as singleton
    left join client_intake.passkey_sessions s on s.session_id = p_session_id
        and s.user_id = p_user_id and s.origin = p_origin and s.expires_at > statement_timestamp();
$$;

create function public.client_intake_passkey_begin(p_user_id uuid, p_session_id uuid, p_origin text, p_challenge text)
returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
begin
    delete from client_intake.passkey_sessions where expires_at <= statement_timestamp();
    insert into client_intake.passkey_sessions (session_id, user_id, origin, challenge, expires_at)
    values (p_session_id, p_user_id, p_origin, p_challenge, clock_timestamp() + interval '3 minutes')
    on conflict (session_id) do update set
        challenge = excluded.challenge, verified_credential_id = null, expires_at = excluded.expires_at
    where passkey_sessions.user_id = excluded.user_id and passkey_sessions.origin = excluded.origin;
    return found;
end;
$$;

create function public.client_intake_passkey_finish(
    p_user_id uuid, p_session_id uuid, p_origin text, p_challenge text, p_credential_id text,
    p_public_key text, p_expected_counter bigint, p_counter bigint
) returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
begin
    perform 1 from client_intake.passkey_sessions
    where session_id = p_session_id and user_id = p_user_id and origin = p_origin
      and challenge = p_challenge and expires_at > clock_timestamp()
    for update;
    if not found then return false; end if;

    if p_public_key <> '' then
        -- An email-only session can enroll the first key, never replace an existing one.
        insert into client_intake.passkeys (user_id, credential_id, public_key, counter)
        values (p_user_id, p_credential_id, p_public_key, p_counter)
        on conflict do nothing;
    else
        update client_intake.passkeys set counter = p_counter
        where user_id = p_user_id and credential_id = p_credential_id
          and counter = p_expected_counter and (p_counter > counter or (p_counter = 0 and counter = 0));
    end if;
    if not found then return false; end if;

    if p_public_key <> '' then
        -- Attestation can be absent at enrollment. Require a signed assertion before unlocking.
        delete from client_intake.passkey_sessions where session_id = p_session_id;
        return true;
    end if;

    update client_intake.passkey_sessions
    set challenge = null, verified_credential_id = p_credential_id, expires_at = clock_timestamp() + interval '15 minutes'
    where session_id = p_session_id;
    return true;
end;
$$;

revoke all on function public.client_intake_passkey_state(uuid, uuid, text),
    public.client_intake_passkey_begin(uuid, uuid, text, text),
    public.client_intake_passkey_finish(uuid, uuid, text, text, text, text, bigint, bigint)
from public, anon, authenticated, service_role;
grant execute on function public.client_intake_passkey_state(uuid, uuid, text),
    public.client_intake_passkey_begin(uuid, uuid, text, text),
    public.client_intake_passkey_finish(uuid, uuid, text, text, text, text, bigint, bigint)
to service_role;

commit;
