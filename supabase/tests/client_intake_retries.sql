-- Disposable local database only; synthetic users and cases are rolled back.
begin;
set local plpgsql.check_asserts = on;

do $$
declare
    v_role text;
    v_rpc regprocedure;
    v_table regclass;
begin
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
        assert not has_schema_privilege(v_role, 'client_intake', 'usage');
        foreach v_table in array array[
            'client_intake.cases'::regclass, 'client_intake.documents'::regclass, 'client_intake.audit_events'::regclass
        ] loop
            assert not has_table_privilege(v_role, v_table, 'select, insert, update, delete, truncate, references, trigger');
        end loop;
        foreach v_rpc in array array[
            'public.client_intake_list(uuid)'::regprocedure,
            'public.client_intake_case(uuid,uuid)'::regprocedure,
            'public.client_intake_save(uuid,uuid,text,text,text,text,text,text,text,text,text)'::regprocedure,
            'public.client_intake_submit_details(uuid,uuid,text,text,text,text,text,text,text,text,text)'::regprocedure,
            'public.client_intake_upload(uuid,uuid,text,text,text,text)'::regprocedure,
            'public.client_intake_remove(uuid,uuid,uuid)'::regprocedure,
            'public.client_intake_download(uuid,uuid,uuid)'::regprocedure,
            'public.client_intake_start(uuid,smallint)'::regprocedure
        ] loop
            assert has_function_privilege(v_role, v_rpc, 'execute') = (v_role = 'service_role');
        end loop;
    end loop;
end;
$$;

do $$
declare
    c constant uuid := '10000000-0000-4000-8000-000000000001';
    p constant uuid := '10000000-0000-4000-8000-000000000002';
    stranger constant uuid := '10000000-0000-4000-8000-000000000003';
    intake constant uuid := '20000000-0000-4000-8000-000000000001';
    other_intake constant uuid := '20000000-0000-4000-8000-000000000002';
    d uuid;
    i integer;
begin
    insert into auth.users (id) values (c), (p), (stranger);
    insert into client_intake.cases (id, client_id, preparer_id, tax_year, mac_worker_id)
    values (intake, c, p, 2026, '30000000-0000-4000-8000-000000000001'),
           (other_intake, stranger, p, 2026, null);
    set local role service_role;
    assert public.client_intake_case(stranger, intake) is null;
    assert public.client_intake_case(p, intake) is null, 'preparer saw a draft';
    assert not public.client_intake_upload(stranger, intake, 'fixture.pdf', 'w2', 'application/pdf', 'YWJj');
    assert not public.client_intake_submit_details(stranger, intake,
        'Fixture', '5551234567', 'client@example.invalid', 'Street', 'City', 'UT', '00000', 'Single', '');
    assert public.client_intake_upload(c, intake, 'fixture.pdf', 'w2', 'application/pdf', 'YWJj');
    assert public.client_intake_upload(c, intake, 'fixture.pdf', 'w2', 'application/pdf', 'YWJj');
    assert jsonb_array_length(public.client_intake_case(c, intake)->'documents') = 1, 'retry duplicated file';
    -- Same filename with different bytes or category is a distinct document.
    assert public.client_intake_upload(c, intake, 'fixture.pdf', 'w2', 'application/pdf', 'YWJk');
    assert public.client_intake_upload(c, intake, 'fixture.pdf', '1099', 'application/pdf', 'YWJj');
    for i in 4..12 loop
        assert public.client_intake_upload(c, intake, 'fixture-' || i || '.pdf', 'w2', 'application/pdf', 'YWJj');
    end loop;
    assert public.client_intake_upload(c, intake, 'fixture.pdf', 'w2', 'application/pdf', 'YWJj'), 'retry failed at quota';
    assert not public.client_intake_upload(c, intake, 'overflow.pdf', 'w2', 'application/pdf', 'YWJj');
    assert jsonb_array_length(public.client_intake_case(c, intake)->'documents') = 12;
    d := (public.client_intake_case(c, intake)->'documents'->0->>'id')::uuid;
    assert public.client_intake_download(stranger, intake, d) is null;
    assert public.client_intake_download(p, intake, d) is null;
    assert not public.client_intake_remove(stranger, intake, d);
    assert public.client_intake_download(c, other_intake, d) is null;
    assert public.client_intake_submit_details(c, intake,
        'Fixture', '5551234567', 'client@example.invalid', 'Street', 'City', 'UT', '00000', 'Single', 'Final');
    assert public.client_intake_submit_details(c, intake,
        'Fixture', '5551234567', 'client@example.invalid', 'Street', 'City', 'UT', '00000', 'Single', 'Final');
    assert not public.client_intake_submit_details(c, intake,
        'Changed', '5551234567', 'client@example.invalid', 'Street', 'City', 'UT', '00000', 'Single', 'Final');
    assert not public.client_intake_submit_details(p, intake,
        'Fixture', '5551234567', 'client@example.invalid', 'Street', 'City', 'UT', '00000', 'Single', 'Final');
    assert public.client_intake_case(c, intake)->>'status' = 'submitted';
    assert public.client_intake_case(c, intake)->'details'->>'fullName' = 'Fixture';
    assert not public.client_intake_upload(c, intake, 'late.pdf', 'w2', 'application/pdf', 'YWJj');
    assert not public.client_intake_remove(c, intake, d);
    assert not public.client_intake_save(c, intake,
        'Changed', '5551234567', 'client@example.invalid', 'Street', 'City', 'UT', '00000', 'Single', '');
    assert public.client_intake_download(p, intake, d) is not null;
    assert public.client_intake_case(stranger, intake) is null;
    reset role;
    assert (select count(*) from client_intake.audit_events where case_id = intake and event = 'submit') = 1;
    assert (select count(*) from client_intake.audit_events where case_id = intake and event = 'staff_download') = 1;
    assert (select count(*) from client_intake.mac_jobs where case_id = intake) = 1;
end;
$$;

do $$
declare
    v_client uuid := gen_random_uuid();
    v_stranger uuid := gen_random_uuid();
    v_preparer uuid := gen_random_uuid();
    v_assigned uuid := gen_random_uuid();
    v_self uuid;
begin
    insert into auth.users(id) values (v_client), (v_stranger), (v_preparer);
    insert into client_intake.cases(id, client_id, preparer_id, tax_year)
    values (v_assigned, v_client, v_preparer, 2025);

    set local role service_role;
    assert public.client_intake_start(v_client, 2025::smallint) is null, 'link flow admitted an existing assigned case';
    assert not (public.client_intake_case(v_client, v_assigned)->>'selfService')::boolean;
    v_self := public.client_intake_start(v_client, 2026::smallint);
    assert v_self is not null;
    assert public.client_intake_start(v_client, 2026::smallint) = v_self, 'retry returned a second draft';
    assert (public.client_intake_case(v_client, v_self)->>'selfService')::boolean;
    assert public.client_intake_case(v_stranger, v_self) is null;
    assert public.client_intake_case(v_preparer, v_self) is null;
    assert public.client_intake_start(v_stranger, 2026::smallint) <> v_self;
    assert not public.client_intake_upload(v_client, v_self, 'fixture.pdf', 'w2', 'application/pdf', 'YWJj');
    assert not public.client_intake_submit_details(v_client, v_self, 'Fixture', '5551234567',
        'fixture@example.invalid', 'Street', 'City', 'UT', '00000', 'Single', '');
    reset role;
    assert (select count(*) from client_intake.cases where client_id = v_client and tax_year = 2026) = 1;
    assert (select preparer_id is null and status = 'draft' from client_intake.cases where id = v_self);
    assert not exists (select from client_intake.mac_jobs where case_id = v_self);
end;
$$;

do $$
declare
    v_user uuid := gen_random_uuid();
    v_other uuid := gen_random_uuid();
    v_session uuid := gen_random_uuid();
    v_other_session uuid := gen_random_uuid();
    v_origin text := 'https://intake.example.invalid';
begin
    insert into auth.users(id) values (v_user), (v_other);
    assert not has_function_privilege('authenticated', 'public.client_intake_passkey_state(uuid,uuid,text)', 'execute');
    assert not has_function_privilege('anon', 'public.client_intake_passkey_finish(uuid,uuid,text,text,text,text,bigint,bigint)', 'execute');
    set local role service_role;
    assert public.client_intake_passkey_begin(v_user, v_session, v_origin, 'register');
    assert not public.client_intake_passkey_finish(v_other, v_session, v_origin, 'register', 'key', 'public', 0, 0);
    assert not public.client_intake_passkey_finish(v_user, v_session, 'https://other.invalid', 'register', 'key', 'public', 0, 0);
    assert public.client_intake_passkey_finish(v_user, v_session, v_origin, 'register', 'key', 'public', 0, 0);
    assert not (public.client_intake_passkey_state(v_user, v_session, v_origin)->>'unlocked')::boolean;
    assert not public.client_intake_passkey_finish(v_user, v_session, v_origin, 'register', 'key', 'public', 0, 0);
    assert public.client_intake_passkey_begin(v_user, v_other_session, v_origin, 'other-session');
    assert not public.client_intake_passkey_finish(v_user, v_other_session, v_origin, 'other-session', 'replacement', 'new-key', 0, 0);
    assert public.client_intake_passkey_begin(v_user, v_session, v_origin, 'assertion');
    assert public.client_intake_passkey_finish(v_user, v_session, v_origin, 'assertion', 'key', '', 0, 1);
    assert not public.client_intake_passkey_finish(v_user, v_session, v_origin, 'assertion', 'key', '', 1, 2);
    assert (public.client_intake_passkey_state(v_user, v_session, v_origin)->>'unlocked')::boolean;
    assert not (public.client_intake_passkey_state(v_user, v_other_session, v_origin)->>'unlocked')::boolean;
    reset role;
    update client_intake.passkey_sessions set expires_at = clock_timestamp() - interval '1 second' where session_id = v_session;
    assert not (public.client_intake_passkey_state(v_user, v_session, v_origin)->>'unlocked')::boolean;
end;
$$;

rollback;
