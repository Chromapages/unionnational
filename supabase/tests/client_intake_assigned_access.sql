begin;
set local plpgsql.check_asserts = on;

do $$
declare
    j constant uuid := gen_random_uuid();
    c constant uuid := gen_random_uuid();
    staff constant uuid := gen_random_uuid();
    js constant uuid := gen_random_uuid();
    cs constant uuid := gen_random_uuid();
    ss constant uuid := gen_random_uuid();
    next_session constant uuid := gen_random_uuid();
    o constant text := 'https://intake.example.invalid';
    started bigint := extract(epoch from clock_timestamp() - interval '1 minute')::bigint;
    request_id uuid;
    expired_request uuid;
begin
    insert into auth.users(id, email) values (j, 'jason@example.invalid'), (c, 'client@example.invalid'), (staff, 'staff@example.invalid');
    insert into client_intake.cases(client_id, preparer_id, tax_year) values (c, staff, 2026);
    assert not has_function_privilege('authenticated', 'public.client_intake_access_approve(uuid,uuid,text,text)', 'execute');
    assert not has_function_privilege('anon', 'public.client_intake_access_queue(text,boolean)', 'execute');

    set local role service_role;
    assert public.client_intake_assigned_state(j, js, o, j, started)->>'purpose' = 'staff';
    assert not public.client_intake_assigned_begin(c, cs, o, j, started, 'unapproved', true);
    assert public.client_intake_access_request(c, cs, o, j, started, 'setup', false);
    assert public.client_intake_access_request(c, cs, o, j, started, 'setup', false), 'idempotent request failed';
    assert jsonb_array_length(public.client_intake_access_queue(o, true)) = 1;
    expired_request := (public.client_intake_access_queue(o, true)->0->>'id')::uuid;
    reset role;
    update client_intake.access_requests set expires_at = statement_timestamp() - interval '1 second' where id = expired_request;
    set local role service_role;
    assert not public.client_intake_access_approve(expired_request, j, o, 'known_number');
    assert public.client_intake_access_request(c, cs, o, j, started, 'setup', false), 'expired request could not be retried';
    request_id := (public.client_intake_access_queue(o, true)->0->>'id')::uuid;
    assert request_id <> expired_request;
    assert (public.client_intake_assigned_state(c, cs, o, j, started)->>'pendingRequestId')::uuid = request_id;
    assert public.client_intake_access_queue(o, true)->0->>'email' = 'client@example.invalid';
    assert not (public.client_intake_access_queue(o, false)->0 ? 'email');
    assert public.client_intake_access_notified(request_id, o);
    assert public.client_intake_access_queue(o, false) = '[]'::jsonb, 'notification was not acknowledged';
    assert jsonb_array_length(public.client_intake_access_queue(o, true)) = 1, 'notice silently approved the request';
    assert not public.client_intake_access_approve(request_id, j, o, 'unrecognized');
    assert not public.client_intake_access_approve(request_id, j, 'https://other.example.invalid', 'known_number');
    assert public.client_intake_access_approve(request_id, j, o, 'known_number');
    assert not public.client_intake_access_approve(request_id, j, o, 'known_number');
    assert not public.client_intake_assigned_begin(c, next_session, o, j, started, 'wrong-session', true);
    assert public.client_intake_assigned_begin(c, cs, o, j, started, 'register-client', true);
    assert public.client_intake_assigned_finish(c, cs, o, j, started, 'register-client', 'client-key', 'public', 0, 0);
    assert not public.client_intake_assigned_finish(c, cs, o, j, started, 'register-client', 'another-key', 'public', 0, 0);
    assert not (public.client_intake_assigned_state(c, cs, o, j, started)->>'unlocked')::boolean;
    assert public.client_intake_assigned_begin(c, cs, o, j, started, 'verify-client', false);
    assert public.client_intake_assigned_finish(c, cs, o, j, started, 'verify-client', 'client-key', '', 0, 1);
    assert public.client_intake_passkey_cutover(c, cs, o, j, started);
    assert (public.client_intake_assigned_state(c, cs, o, j, started)->>'legacyDisabled')::boolean;

    -- Staff use a verified legacy authenticator once, and both keys must be verified before cutover.
    assert public.client_intake_access_request(staff, ss, o, j, started, 'setup', true);
    assert public.client_intake_assigned_begin(staff, ss, o, j, started, 'register-staff', true);
    assert public.client_intake_assigned_finish(staff, ss, o, j, started, 'register-staff', 'staff-key', 'public', 0, 0);
    assert public.client_intake_assigned_begin(staff, ss, o, j, started, 'verify-staff', false);
    assert public.client_intake_assigned_finish(staff, ss, o, j, started, 'verify-staff', 'staff-key', '', 0, 1);
    assert not public.client_intake_passkey_cutover(staff, ss, o, j, started);
    assert public.client_intake_assigned_begin(staff, ss, o, j, started, 'register-spare', true);
    assert public.client_intake_assigned_finish(staff, ss, o, j, started, 'register-spare', 'staff-spare', 'public', 0, 0);
    assert not public.client_intake_passkey_cutover(staff, ss, o, j, started), 'unverified spare allowed cutover';
    assert public.client_intake_assigned_begin(staff, ss, o, j, started, 'verify-spare', false);
    assert public.client_intake_assigned_finish(staff, ss, o, j, started, 'verify-spare', 'staff-spare', '', 0, 1);
    assert public.client_intake_passkey_cutover(staff, ss, o, j, started);
    assert not public.client_intake_access_request(j, js, o, j, started, 'recovery', false), 'approver can self-recover';
    assert not public.client_intake_access_request(j, js, o, j, started, 'setup', false), 'approver can self-enroll from email';

    assert public.client_intake_access_request(staff, next_session, o, j, started, 'recovery', false);
    request_id := (public.client_intake_access_queue(o, true)->0->>'id')::uuid;
    assert public.client_intake_access_approve(request_id, j, o, 'in_person');
    assert not public.client_intake_assigned_begin(staff, ss, o, j, started, 'old', false);
    assert (public.client_intake_assigned_state(staff, ss, o, j, started)->>'revoked')::boolean;
    assert jsonb_array_length(public.client_intake_assigned_state(staff, next_session, o, j, started)->'credentials') = 0;
    assert public.client_intake_assigned_begin(staff, next_session, o, j, started, 'recover', true);
    assert public.client_intake_assigned_finish(staff, next_session, o, j, started, 'recover', 'replacement', 'public', 0, 0);
    assert not (public.client_intake_assigned_state(staff, next_session, o, j, started)->>'unlocked')::boolean;
    assert public.client_intake_assigned_begin(staff, next_session, o, j, started, 'verify-replacement', false);
    assert not public.client_intake_assigned_finish(staff, next_session, o, j, started, 'verify-replacement', 'staff-key', '', 1, 2);
    assert public.client_intake_assigned_begin(staff, next_session, o, j, started, 'verify-again', false);
    assert public.client_intake_assigned_finish(staff, next_session, o, j, started, 'verify-again', 'replacement', '', 0, 1);
    assert (public.client_intake_assigned_state(staff, next_session, o, j, started)->>'unlocked')::boolean;
    reset role;
end;
$$;

rollback;
