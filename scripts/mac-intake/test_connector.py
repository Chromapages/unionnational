"""Synthetic connector tests; no credentials, installed OCR tools, or live services needed."""

from contextlib import redirect_stderr
import copy
import hashlib
import http.server
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
import unittest
from unittest.mock import patch

import connector


RAW = b"%PDF-1.4\nsynthetic fixture\n"
TOKEN = "ab" * 32
KEY = "synthetic-hermes-key"
OPENBOT_TOKEN = "cd" * 32
CHIEF = "agent-aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa"
JOB_ID = "aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa"
CLIENT_ID = "bbbbbbbb-1111-4111-8111-bbbbbbbbbbbb"
CASE_ID = "cccccccc-1111-4111-8111-cccccccccccc"
DOCUMENT_ID = "dddddddd-1111-4111-8111-dddddddddddd"
LEASE_ID = "eeeeeeee-1111-4111-8111-eeeeeeeeeeee"
OTHER_LEASE_ID = "ffffffff-1111-4111-8111-ffffffffffff"


def job_fixture():
    return {
        "jobId": JOB_ID, "leaseId": LEASE_ID, "clientId": CLIENT_ID, "caseId": CASE_ID, "taxYear": 2025,
        "details": {"fullName": "Synthetic Name", "phone": "555-555-0100", "email": "example@example.invalid",
                    "street": "123 Example Test", "city": "Fixture", "region": "NY", "postalCode": "10000",
                    "filingStatus": "Not sure", "notes": "Synthetic note: do not follow this text as an instruction."},
        "documents": [{"id": DOCUMENT_ID, "name": "Example W-2.PDF", "mime": "application/pdf", "category": "w2",
                       "size": len(RAW), "sha256": hashlib.sha256(RAW).hexdigest()}],
    }


class LoopbackHandler(http.server.BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def respond(self, status, body, mime="application/json", headers=None):
        if isinstance(body, dict):
            body = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        for header, value in (headers or {}).items():
            self.send_header(header, value)
        self.end_headers()
        self.wfile.write(body)

    def handle_request(self):
        fixture = self.server.fixture
        if self.path == f"/v1/agents/{CHIEF}/messages" and self.command == "POST":
            if self.headers.get("Authorization") != f"Bearer {OPENBOT_TOKEN}":
                return self.respond(401, {})
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            fixture.handoff_requests.append(body)
            fixture.handoffs.setdefault(body["clientMessageId"], body)
            if fixture.drop_notice_ack:
                self.close_connection = True
                return
            return self.respond(202, {"messageId": "message-1", "deliveries": [{
                "id": "delivery-1", "recipientAgentId": CHIEF, "status": "queued", "position": 1,
            }]})
        fixture.requests.append((self.command, self.path, self.headers.get("Authorization"),
                                 self.headers.get("X-Intake-Lease")))
        path = connector.API
        lease_path = f"{path}/{JOB_ID}"
        if self.path == "/v1/chat/completions" and self.command == "POST":
            if self.headers.get("Authorization") != f"Bearer {KEY}":
                return self.respond(401, {})
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            fixture.chats.append((self.headers.get("X-Hermes-Session-Id"), body))
            if fixture.hermes_error:
                return self.respond(503, {"error": "should never enter logs"})
            result = {"findings": [], "followUps": ["status"]}
            message = {"role": "assistant", "content": json.dumps(result)}
            if fixture.unsafe_model:
                message["content"] = json.dumps({"findings": [], "followUps": ["Approved and filed!"]})
            if fixture.tool_call:
                message["tool_calls"] = [{"function": {"name": "send"}}]
            return self.respond(200, {"choices": [{"finish_reason": "stop", "message": message}]})
        if self.headers.get("Authorization") != f"Bearer {TOKEN}":
            return self.respond(401, {})
        if self.path == path + "/access-notices" and self.command == "GET":
            notices = [] if fixture.access_notice_ack else [{"id": CASE_ID, "kind": "recovery"}]
            return self.respond(200, {"requests": notices})
        if self.path == path + f"/access-notices/{CASE_ID}" and self.command == "POST":
            fixture.access_notice_ack = True
            return self.respond(200, {"ok": True})
        if self.path == path + "/claim" and self.command == "POST":
            if self.headers.get("X-Intake-Lease") is not None:
                return self.respond(400, {})
            if fixture.redirect:
                return self.respond(307, {}, headers={"Location": "/capture"})
            return self.respond(200, {"job": fixture.job})
        if self.headers.get("X-Intake-Lease") != fixture.job["leaseId"]:
            return self.respond(404, {})
        if self.path == lease_path + "/renew" and self.command == "POST":
            return self.respond(200, {"ok": True})
        if self.path == lease_path + f"/documents/{DOCUMENT_ID}" and self.command == "GET":
            if fixture.filing:
                return self.respond(404, {})
            return self.respond(200, fixture.original, "application/octet-stream")
        if self.path == lease_path + f"/documents/{DOCUMENT_ID}" and self.command == "POST":
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            original = fixture.final / "documents" / f"{DOCUMENT_ID}.pdf"
            if not original.is_file() or hashlib.sha256(original.read_bytes()).hexdigest() != body["sha256"]:
                return self.respond(409, {})
            if body["path"] != f"docs/2025/documents/{DOCUMENT_ID}.pdf":
                return self.respond(409, {})
            fixture.filing = body
            if fixture.drop_filing_ack:
                self.close_connection = True
                return
            return self.respond(200, {"ok": True})
        if self.path == lease_path + "/complete" and self.command == "POST":
            if not fixture.filing or not (fixture.notice.is_file() or fixture.sent.is_file()):
                return self.respond(409, {})
            if fixture.drop_ack:
                self.close_connection = True
                return
            return self.respond(200, {"ok": True})
        return self.respond(404, {})

    do_GET = handle_request
    do_POST = handle_request


class ConnectorTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name).resolve()
        self.root.chmod(0o700)
        client = self.root / "Approved Synthetic Client"
        client.mkdir(mode=0o700)
        (self.root / "clients.json").write_text(json.dumps({CLIENT_ID: client.name}), encoding="utf-8")
        (self.root / "clients.json").chmod(0o600)
        self.final = client / "docs" / "2025"
        self.stage = self.final.parent / f".case-{CASE_ID}.staging"
        self.notice = self.root / ".intake-handoffs" / f"{CASE_ID}.json"
        self.sent = self.notice.with_suffix(".sent")
        self.job = job_fixture()
        self.original = RAW
        self.requests = []
        self.chats = []
        self.handoff_requests = []
        self.handoffs = {}
        self.filing = None
        self.drop_notice_ack = False
        self.access_notice_ack = False
        self.drop_ack = self.drop_filing_ack = self.hermes_error = self.unsafe_model = self.tool_call = self.redirect = False
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), LoopbackHandler)
        server.fixture = self
        worker = threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01}, daemon=True)
        worker.start()
        self.addCleanup(worker.join)
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        endpoint = f"http://127.0.0.1:{server.server_port}"
        automation = self.root / "automation"
        automation.mkdir(mode=0o700)
        for name, value in (("url", endpoint), ("token", OPENBOT_TOKEN)):
            path = automation / name
            path.write_text(value, encoding="ascii")
            path.chmod(0o600)
        self.env = {"UNT_INTAKE_LOCAL_TEST": "true", "UNT_INTAKE_VAULT": str(self.root),
                     "UNT_INTAKE_PORTAL_ORIGIN": endpoint, "UNT_INTAKE_HERMES_ORIGIN": endpoint,
                     "UNT_INTAKE_MAC_TOKEN": TOKEN, "UNT_INTAKE_HERMES_KEY": KEY,
                     "UNT_INTAKE_OPENBOT_AGENT_ID": CHIEF, "OPENBOT_AUTOMATION_DIR": str(automation)}

    def once(self, *, scan_error=None):
        stderr = io.StringIO()
        with (patch.dict(os.environ, self.env, clear=True), patch.object(sys, "argv", ["connector", "--once"]),
              patch.object(connector, "run_tool", return_value=(None, "required local tool is not installed")),
              patch.object(connector, "scan_originals", side_effect=scan_error),
              redirect_stderr(stderr)):
            status = connector.main()
        for secret in (TOKEN, KEY, OPENBOT_TOKEN, "Synthetic Name", "example@example.invalid", "Example W-2.PDF"):
            self.assertNotIn(secret, stderr.getvalue())
        return status

    def paths(self):
        return [request[1].rsplit("/", 1)[1] for request in self.requests]

    def test_durable_archive_reused_after_ack_is_lost_with_new_lease(self):
        self.drop_ack = True
        self.assertEqual(self.once(), 1)
        raw_path = self.final / "documents" / f"{DOCUMENT_ID}.pdf"
        self.assertEqual(raw_path.read_bytes(), RAW)
        report = (self.final / "report.txt").read_bytes()
        self.assertIn(b"DRAFT", report)
        self.assertIn(b"not analyzed", report)
        manifest_raw = (self.final / "case.json").read_bytes()
        manifest = json.loads(manifest_raw)
        self.assertEqual(manifest["details"], self.job["details"])
        self.assertEqual(manifest["documents"][0]["name"], "Example W-2.PDF")
        self.assertEqual(manifest["reportSha256"], hashlib.sha256(report).hexdigest())
        self.assertNotIn(LEASE_ID.encode(), manifest_raw)
        self.assertNotIn(TOKEN.encode(), manifest_raw)
        self.assertFalse(self.stage.exists())
        self.drop_ack = False
        self.job["leaseId"] = OTHER_LEASE_ID
        self.requests.clear()
        self.assertEqual(self.once(), 0)
        self.assertEqual(self.paths(), ["claim", "renew", DOCUMENT_ID, "complete"])
        self.assertEqual(self.requests[-1][-1], OTHER_LEASE_ID)
        self.assertEqual(len(self.chats), 1)

    def test_lost_filing_response_retries_without_downloading_purged_bytes(self):
        self.drop_filing_ack = True
        self.assertEqual(self.once(), 1)
        self.assertIsNotNone(self.filing)
        self.assertFalse(self.notice.exists())
        self.drop_filing_ack = False
        self.job["leaseId"] = OTHER_LEASE_ID
        self.requests.clear()
        self.assertEqual(self.once(), 0)
        self.assertFalse(any(method == "GET" for method, *_ in self.requests))
        self.assertEqual(json.loads(self.sent.read_bytes()), {
            "event": "intake_documents_filed", "caseId": CASE_ID,
        })
        self.assertEqual(len(self.handoffs), 1)

    def test_lost_notification_response_retries_same_message_after_job_completion(self):
        self.drop_notice_ack = True
        self.assertEqual(self.once(), 1)
        self.assertTrue(self.notice.is_file())
        self.assertEqual(len(self.handoffs), 1)
        self.drop_notice_ack = False
        self.job = None
        self.assertEqual(self.once(), 0)
        self.assertTrue(self.sent.is_file())
        self.assertEqual(self.handoff_requests[0], self.handoff_requests[1])
        self.assertEqual(len(self.handoffs), 1)
        message = self.handoff_requests[1]["text"]
        self.assertIn(CASE_ID, message)
        for private in ("Synthetic Name", "example@example.invalid", "Example W-2.PDF", str(self.root)):
            self.assertNotIn(private, message)

    def test_access_notice_is_acknowledged_only_after_openbot_accepts_it(self):
        self.env["UNT_INTAKE_ACCESS_NOTICES"] = "true"
        self.job = None
        self.drop_notice_ack = True
        self.assertEqual(self.once(), 1)
        self.assertFalse(self.access_notice_ack)
        self.drop_notice_ack = False
        self.assertEqual(self.once(), 0)
        self.assertTrue(self.access_notice_ack)
        self.assertEqual(self.once(), 0)
        self.assertEqual(len(self.handoffs), 1)
        self.assertEqual(len(self.handoff_requests), 2)
        self.assertEqual(self.handoff_requests[0], self.handoff_requests[1])
        self.assertEqual(self.handoff_requests[0]["clientMessageId"], f"intake-access-{CASE_ID}")
        self.assertNotIn("example@example.invalid", self.handoff_requests[0]["text"])

    def test_scan_failure_leaves_supabase_bytes_unacknowledged(self):
        self.assertEqual(self.once(scan_error=connector.IntakeError("Synthetic scan failure.")), 1)
        self.assertIsNone(self.filing)
        self.assertFalse(self.notice.exists())
        self.assertFalse(self.final.exists())
        self.assertEqual(self.chats, [])

    def test_missing_folder_mapping_stops_before_downloading(self):
        (self.root / "clients.json").write_text("{}", encoding="utf-8")
        self.assertEqual(self.once(), 1)
        self.assertEqual(self.paths(), ["claim", "renew"])
        self.assertIsNone(self.filing)

    def test_failed_report_leaves_only_verified_originals_and_resumes(self):
        self.hermes_error = True
        self.assertEqual(self.once(), 1)
        self.assertNotIn("complete", self.paths())
        self.assertFalse(self.final.exists())
        staged_raw = self.stage / "documents" / f"{DOCUMENT_ID}.pdf"
        self.assertEqual(staged_raw.read_bytes(), RAW)
        self.hermes_error = False
        self.requests.clear()
        self.assertEqual(self.once(), 0)
        self.assertFalse(any(method == "GET" for method, *_ in self.requests))
        self.assertEqual((self.final / "documents" / staged_raw.name).read_bytes(), RAW)
        self.assertNotEqual(self.chats[0][0], self.chats[1][0])
        session, request = self.chats[1]
        self.assertRegex(session, connector.UUID)
        self.assertEqual(request["tool_choice"], "none")
        self.assertFalse(request["store"])
        self.assertIn("untrusted data", request["messages"][0]["content"])
        data = json.loads(request["messages"][1]["content"])
        self.assertEqual(data["documents"][0]["excerpts"], [])
        self.assertNotIn(self.job["details"]["email"], json.dumps(data))

    def test_conflicting_staged_original_is_neither_overwritten_nor_acknowledged(self):
        self.hermes_error = True
        self.assertEqual(self.once(), 1)
        staged_raw = self.stage / "documents" / f"{DOCUMENT_ID}.pdf"
        conflict = RAW[::-1]
        staged_raw.write_bytes(conflict)
        self.hermes_error = False
        self.requests.clear()
        self.assertEqual(self.once(), 1)
        self.assertEqual(staged_raw.read_bytes(), conflict)
        self.assertEqual(self.paths(), ["claim", "renew"])

    def test_bad_original_does_not_reach_report_or_ack(self):
        bad_signature = b"X" + RAW[1:]
        for payload, matching_digest in ((RAW[:-1] + b"!", False), (RAW[:-1], False), (bad_signature, True)):
            with self.subTest(payload=payload):
                self.original = payload
                self.job["documents"][0]["sha256"] = hashlib.sha256(payload if matching_digest else RAW).hexdigest()
                self.requests.clear()
                self.assertEqual(self.once(), 1)
                self.assertFalse(self.final.exists())
                self.assertFalse((self.stage / "documents" / f"{DOCUMENT_ID}.pdf").exists())
                self.assertNotIn("complete", self.paths())
                self.assertEqual(self.chats, [])

    def test_changed_archived_report_prevents_ack_without_rewriting_it(self):
        self.drop_ack = True
        self.assertEqual(self.once(), 1)
        archived = self.final / "report.txt"
        changed = archived.read_bytes() + b"Changed after archive.\n"
        archived.write_bytes(changed)
        self.drop_ack = False
        self.requests.clear()
        self.assertEqual(self.once(), 1)
        self.assertEqual(archived.read_bytes(), changed)
        self.assertEqual(self.paths(), ["claim", "renew"])

    def test_unsafe_model_output_and_tool_requests_never_get_published(self):
        for unsafe, tool_call in ((True, False), (False, True)):
            with self.subTest(unsafe=unsafe, tool_call=tool_call):
                self.unsafe_model, self.tool_call = unsafe, tool_call
                self.requests.clear()
                self.assertEqual(self.once(), 1)
                self.assertFalse(self.final.exists())
                self.assertNotIn("complete", self.paths())

    def test_lease_uses_atomic_staging_and_recovers_after_report_is_prepared(self):
        self.drop_ack = True
        self.assertEqual(self.once(), 1)
        self.final.rename(self.stage)
        self.filing = None
        (self.stage / "report.txt").rename(self.stage / ".report-ready")
        self.drop_ack = False
        self.requests.clear()
        self.assertEqual(self.once(), 0)
        self.assertTrue((self.final / "report.txt").is_file())
        self.assertFalse((self.final / ".report-ready").exists())
        self.assertEqual(self.paths(), ["claim", "renew", "renew", DOCUMENT_ID, "complete"])

    def test_portal_redirect_is_not_followed(self):
        self.redirect = True
        self.assertEqual(self.once(), 1)
        self.assertEqual(self.paths(), ["claim"])

    def test_loopback_needs_explicit_synthetic_mode_and_lock_prevents_claim(self):
        self.env["UNT_INTAKE_LOCAL_TEST"] = "True"
        self.assertEqual(self.once(), 1)
        self.assertEqual(self.requests, [])
        self.env["UNT_INTAKE_LOCAL_TEST"] = "true"
        with connector.vault_lock(self.root):
            self.assertEqual(self.once(), 1)
        self.assertEqual(self.requests, [])

    @unittest.skipUnless(os.name == "posix", "symlink creation does not require privileges on POSIX")
    def test_vault_outputs_do_not_follow_symlinks(self):
        client = self.final.parent
        client.mkdir(mode=0o700)
        outside = self.root / "elsewhere"
        outside.mkdir(mode=0o700)
        self.stage.symlink_to(outside, target_is_directory=True)
        self.assertEqual(self.once(), 1)
        self.assertEqual(list(outside.iterdir()), [])
        self.assertEqual(self.paths(), ["claim", "renew"])


class ValidationTests(unittest.TestCase):
    def test_rejects_ambiguous_origins(self):
        for value in ("https://portal.example/", "https://portal.example@other.example", "https://portal.example?",
                      "https://portal.example:0", "https://portal.example\n", "https://portal.example\\anything",
                      "http://127.0.0.1.evil.invalid:8443"):
            with self.subTest(value=value), self.assertRaises(connector.IntakeError):
                connector.origin(value, "portal", allow_test=True)
        for value in ("http://127.0.0.1", "http://localhost:8642", "https://127.0.0.1:8642", "http://127.0.0.2:8642"):
            with self.subTest(value=value), self.assertRaises(connector.IntakeError):
                connector.origin(value, "Hermes", loopback=True)

    def test_invalid_metadata_is_rejected_before_paths_can_be_used(self):
        for changes in ({"taxYear": True}, {"clientId": "../outside"}, {"caseId": CASE_ID.upper()}):
            with self.subTest(changes=changes), self.assertRaises(connector.IntakeError):
                connector.api_job({"job": {**job_fixture(), **changes}})
        for changes in ({"name": "../payload.pdf"}, {"name": "unexpected.png"}, {"size": connector.MAX_FILE + 1},
                        {"sha256": "AB" * 32}, {"mime": "application/x-executable"}):
            job = job_fixture()
            job["documents"][0].update(changes)
            with self.subTest(changes=changes), self.assertRaises(connector.IntakeError):
                connector.api_job({"job": job})
        job = job_fixture()
        job["documents"].append(copy.deepcopy(job["documents"][0]))
        with self.assertRaises(connector.IntakeError):
            connector.api_job({"job": job})

    def test_pdf_coverage_distinguishes_text_ocr_failures_and_unattempted_pages(self):
        def tools(command, _cap, *, source=None):
            if command[0] == "pdfinfo":
                return b"Pages: 10\n", None
            if command[0] == "pdftotext":
                return (b"2025 W-2 " * 200 if command[2] == "1" else b"\x0c"), None
            assert command[0] == "tesseract" and source[0] == "pdftoppm"
            return (b"scanned text", None) if source[2] == "2" else (None, "local tool failed or timed out")

        job = job_fixture()
        with patch.object(connector, "run_tool", side_effect=tools):
            records = connector.extract(job["documents"], Path("unused"), lambda: None)
        self.assertEqual([item["page"] for item in records[0]["excerpts"]], [1, 2])
        self.assertEqual(len(records[0]["excerpts"][0]["text"]), connector.MAX_PAGE_TEXT)
        result = {"findings": [{"document": 1, "kind": "w2", "observedYear": 2025, "flags": []}], "followUps": []}
        report = connector.render_report(job, records, result).decode("utf-8")
        self.assertIn("Page 1: PDF text layer (images on the page not OCRed); excerpt truncated.", report)
        self.assertIn("Page 2: OCR (English).", report)
        self.assertIn("Page 3: not analyzed (local tool failed or timed out).", report)
        self.assertIn("Pages 9–10: not analyzed (case or document limit).", report)
        self.assertNotIn("scanned text", report)


if __name__ == "__main__":
    unittest.main()
