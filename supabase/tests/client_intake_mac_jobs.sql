-- Run as the migration owner on a disposable local database with both migrations applied.
begin;
set local plpgsql.check_asserts = on;

do $$
declare
    v_role text;
    v_rpc regprocedure;
begin
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
        assert not has_schema_privilege(v_role, 'client_intake', 'usage'), 'private schema exposed';
        assert not has_table_privilege(v_role, 'client_intake.mac_jobs',
            'select, insert, update, delete, truncate, references, trigger'), 'job table exposed';
        assert not has_function_privilege(v_role, 'client_intake.lock_mac_job(uuid,uuid,uuid)', 'execute'),
            'private lease lock exposed';
        assert not has_function_privilege(v_role, 'client_intake.enqueue_mac_job()', 'execute'),
            'private enqueue trigger function exposed';
        foreach v_rpc in array array[
            'public.client_intake_mac_claim(uuid)'::regprocedure,
            'public.client_intake_mac_renew(uuid,uuid,uuid)'::regprocedure,
            'public.client_intake_mac_file(uuid,uuid,uuid,uuid)'::regprocedure,
            'public.client_intake_mac_complete(uuid,uuid,uuid)'::regprocedure
        ] loop
            assert has_function_privilege(v_role, v_rpc, 'execute') = (v_role = 'service_role'),
                format('wrong execute permission for %s on %s', v_role, v_rpc);
        end loop;
    end loop;
end;
$$;

do $$
declare
    v_client constant uuid := '00000000-0000-4000-8000-000000000001';
    v_preparer constant uuid := '00000000-0000-4000-8000-000000000002';
    v_assigned constant uuid := '00000000-0000-4000-8000-000000000011';
    v_legacy constant uuid := '00000000-0000-4000-8000-000000000012';
    v_revoked constant uuid := '00000000-0000-4000-8000-000000000013';
    v_worker constant uuid := '00000000-0000-4000-8000-000000000021';
    v_other_worker constant uuid := '00000000-0000-4000-8000-000000000022';
    v_first_doc constant uuid := '00000000-0000-4000-8000-000000000031';
    v_second_doc constant uuid := '00000000-0000-4000-8000-000000000032';
    v_revoked_doc constant uuid := '00000000-0000-4000-8000-000000000034';
    v_legacy_doc constant uuid := '00000000-0000-4000-8000-000000000033';
    v_details constant client_intake.case_details := row(
        'Fixture Only', '555-0100', 'fixture@example.invalid', 'Example Street',
        'Example City', 'Example Region', '00000', 'single', 'Synthetic only'
    )::client_intake.case_details;
    v_manifest jsonb;
    v_job uuid;
    v_lease uuid;
    v_fresh_lease uuid;
    v_short_expiry timestamptz;
begin
    insert into auth.users (id) values (v_client), (v_preparer);
    insert into client_intake.cases (id, client_id, preparer_id, tax_year, details, mac_worker_id) values
        (v_assigned, v_client, v_preparer, 2025, v_details, v_worker),
        (v_legacy, v_client, v_preparer, 2024, v_details, null),
        (v_revoked, v_client, v_preparer, 2023, v_details, v_worker);
    insert into client_intake.documents (id, case_id, name, mime, category, size, data, uploaded_at) values
        (v_second_doc, v_assigned, 'second.pdf', 'application/pdf', 'supporting', 3,
            decode('616263', 'hex'), '2026-01-01T00:00Z'),
        (v_first_doc, v_assigned, 'first.pdf', 'application/pdf', 'w2', 6,
            decode('00ff800d0a7f', 'hex'), '2026-01-01T00:00Z'),
        (v_legacy_doc, v_legacy, 'foreign.pdf', 'application/pdf', '1099', 3,
            decode('616263', 'hex'), '2026-01-01T00:00Z'),
        (v_revoked_doc, v_revoked, 'revoked.pdf', 'application/pdf', '1099', 3,
            decode('616263', 'hex'), '2026-01-01T00:00Z');

    assert public.client_intake_mac_claim(v_worker) is null, 'assigned draft was exposed';
    assert public.client_intake_submit(v_client, v_legacy), 'fixture submission failed';
    assert public.client_intake_mac_claim(v_worker) is null, 'unassigned submission was queued';
    update client_intake.cases set mac_worker_id = v_worker where id = v_legacy;
    assert public.client_intake_mac_claim(v_worker) is null, 'retroactive assignment was queued';

    set local role service_role;
    assert public.client_intake_submit(v_client, v_assigned), 'service-role submission failed';
    assert public.client_intake_mac_claim(v_other_worker) is null, 'wrong worker claimed a job';
    v_manifest := public.client_intake_mac_claim(v_worker);
    reset role;
    v_job := (v_manifest->>'jobId')::uuid;
    v_lease := (v_manifest->>'leaseId')::uuid;
    assert v_job is not null and v_lease is not null, 'assigned submission did not create a claim';
    assert v_manifest = jsonb_build_object(
        'jobId', v_job, 'leaseId', v_lease, 'caseId', v_assigned, 'clientId', v_client,
        'taxYear', 2025, 'details', to_jsonb(v_details), 'documents', jsonb_build_array(
            jsonb_build_object('id', v_first_doc, 'name', 'first.pdf', 'mime', 'application/pdf',
                'category', 'w2', 'size', 6,
                'sha256', '1a94e9f7990c86a5792910c5f21f9ddfb40a0e130f1ae098b59b782d9b8ab983'),
            jsonb_build_object('id', v_second_doc, 'name', 'second.pdf', 'mime', 'application/pdf',
                'category', 'supporting', 'size', 3,
                'sha256', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
        )
    ), 'manifest payload, ordering or hashes differ';
    assert public.client_intake_mac_claim(v_worker) is null, 'active lease was issued again';
    assert not public.client_intake_mac_renew(v_other_worker, v_job, v_lease), 'foreign worker renewed';
    assert public.client_intake_mac_file(v_other_worker, v_job, v_lease, v_first_doc) is null,
        'foreign worker downloaded a file';
    assert not public.client_intake_mac_complete(v_other_worker, v_job, v_lease), 'foreign worker completed';
    assert public.client_intake_mac_file(v_worker, v_job, v_lease, v_legacy_doc) is null,
        'valid lease accessed another case file';
    assert public.client_intake_mac_file(v_worker, v_job, v_lease, v_first_doc) =
        jsonb_build_object('base64', 'AP+ADQp/', 'size', 6), 'download changed file bytes or size';

    v_short_expiry := clock_timestamp() + interval '5 minutes';
    update client_intake.mac_jobs set lease_expires_at = v_short_expiry where id = v_job;
    assert public.client_intake_mac_renew(v_worker, v_job, v_lease), 'active lease did not renew';
    assert (select lease_expires_at > v_short_expiry from client_intake.mac_jobs where id = v_job),
        'renewal did not extend the deadline';

    update client_intake.mac_jobs set lease_expires_at = clock_timestamp() - interval '1 second' where id = v_job;
    assert not public.client_intake_mac_renew(v_worker, v_job, v_lease), 'expired lease renewed';
    assert public.client_intake_mac_file(v_worker, v_job, v_lease, v_first_doc) is null, 'expired lease downloaded';
    assert not public.client_intake_mac_complete(v_worker, v_job, v_lease), 'expired lease completed';
    v_manifest := public.client_intake_mac_claim(v_worker);
    v_fresh_lease := (v_manifest->>'leaseId')::uuid;
    assert (v_manifest->>'jobId')::uuid = v_job and v_fresh_lease <> v_lease, 'reclaim reused the old lease';
    assert not public.client_intake_mac_renew(v_worker, v_job, v_lease), 'superseded lease renewed';
    assert public.client_intake_mac_file(v_worker, v_job, v_lease, v_first_doc) is null, 'superseded lease downloaded';
    assert not public.client_intake_mac_complete(v_worker, v_job, v_lease), 'superseded lease completed';
    assert public.client_intake_mac_complete(v_worker, v_job, v_fresh_lease), 'fresh lease did not complete';
    assert public.client_intake_mac_complete(v_worker, v_job, v_fresh_lease), 'completion retry was not idempotent';
    update client_intake.mac_jobs set lease_expires_at = clock_timestamp() - interval '1 second' where id = v_job;
    assert public.client_intake_mac_complete(v_worker, v_job, v_fresh_lease), 'completion retry depended on expiry';
    assert not public.client_intake_mac_complete(v_worker, v_job, v_lease), 'superseded lease retry was accepted';
    assert not public.client_intake_mac_renew(v_worker, v_job, v_fresh_lease), 'completed job renewed';
    assert public.client_intake_mac_file(v_worker, v_job, v_fresh_lease, v_first_doc) is null, 'completed job downloaded';
    assert public.client_intake_mac_claim(v_worker) is null, 'completed job was queued again';
    update client_intake.cases set mac_worker_id = null where id = v_assigned;
    assert not public.client_intake_mac_complete(v_worker, v_job, v_fresh_lease), 'revoked completion retry was accepted';

    assert public.client_intake_submit(v_client, v_revoked), 'revocation fixture did not submit';
    v_manifest := public.client_intake_mac_claim(v_worker);
    v_job := (v_manifest->>'jobId')::uuid;
    v_lease := (v_manifest->>'leaseId')::uuid;
    assert public.client_intake_mac_file(v_worker, v_job, v_lease, v_revoked_doc) is not null,
        'pre-revocation file was unavailable';
    update client_intake.cases set mac_worker_id = null where id = v_revoked;
    assert not public.client_intake_mac_renew(v_worker, v_job, v_lease), 'unassigned lease renewed';
    assert public.client_intake_mac_file(v_worker, v_job, v_lease, v_revoked_doc) is null, 'unassigned lease downloaded';
    assert not public.client_intake_mac_complete(v_worker, v_job, v_lease), 'unassigned lease completed';
    update client_intake.mac_jobs set lease_expires_at = clock_timestamp() - interval '1 second' where id = v_job;
    assert public.client_intake_mac_claim(v_worker) is null, 'unassigned expired job was reclaimed';
    update client_intake.cases set mac_worker_id = v_other_worker where id = v_revoked;
    assert public.client_intake_mac_claim(v_other_worker) is null, 'reassignment bypassed the original snapshot';
end;
$$;

rollback;
