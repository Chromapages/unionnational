import { strict as assert } from "node:assert";
import { test } from "node:test";
import { scanText, historyDisposition } from "./security-source-guard.mjs";

test("source guard detects capability URLs and emits only hashes and locations", () => {
  const capability = "https://" + ["services", "leadconnectorhq", "com"].join(".") + "/hooks/fixture-capability";
  const findings = scanText(`const endpoint = '${capability}';`, "src/example.ts");
  assert.equal(findings[0].type, "ghl-capability");
  assert.equal(findings[0].line, 1);
  assert.match(findings[0].fingerprint, /^[a-f0-9]{16}$/);
  assert.ok(!JSON.stringify(findings).includes(capability));
});
test("source guard accepts environment reads and ignores explicitly mocked assignment fixtures", () => {
  assert.deepEqual(scanText('const token = process.env.SANITY_AUTH_TOKEN;', "src/example.ts"), []);
  assert.deepEqual(scanText('const secret = "test-secret-fixture-value";', "src/example.test.ts"), []);
});
test("source guard recognizes credential values without exposing them", () => {
  const value = "ghp_" + "a".repeat(36);
  const findings = scanText(`const authorization = '${value}';`, "src/example.ts");
  assert.equal(findings[0].type, "github-token");
  assert.ok(!JSON.stringify(findings).includes(value));
});
test("history fixture dispositions cannot suppress current source or webhook findings", () => {
  const baseline = { fingerprint: { status: "false-positive-confirmed", path: "fixture.cjs", object: "fixture-object" } };
  assert.equal(historyDisposition({ fingerprint: "fingerprint", path: "fixture.cjs", type: "secret-assignment" }, "fixture-object", baseline).resolved, true);
  assert.equal(historyDisposition({ fingerprint: "fingerprint", path: "fixture.cjs", type: "ghl-capability" }, "fixture-object", baseline).resolved, false);
  assert.equal(historyDisposition({ fingerprint: "fingerprint", path: "other.cjs", type: "secret-assignment" }, "fixture-object", baseline).resolved, false);
});

test("reviewed examples are restricted to their exact path, detector and value", () => {
  for (const [filename, text] of [
    [".agents/skills/sanity-best-practices/references/functions.md", "robotToken: '$.resources.my-robot.token'"],
    [".omx/remaining-website-final-2026-10-11/unit-results.json", "https://user:pass@unt.example/en/about"],
    [".omx/tmp/unt-pricing-preview/unt-pricing-local.patch", "https://user:password@example.com"],
    ["scripts/test-shop-privacy.mjs", 'STRIPE_SECRET_KEY: "sk_test_local_fixture"'],
    ["scripts/test-shop-privacy.mjs", 'GHL_SHOP_FULFILLMENT_SECRET: "synthetic-fixture-not-a-provider-credential"'],
  ]) {
    for (const scope of ["source", "history"]) {
      assert.deepEqual(scanText(text, filename, scope), []);
      assert.ok(scanText(text, "src/unreviewed.ts", scope).length > 0);
      const newValue = "ghp_" + "b".repeat(36);
      assert.ok(scanText(`${text}\nconst authorization = "${newValue}";`, filename, scope)
        .some(finding => finding.type === "github-token"));
    }
  }
  const file = "scripts/test-shop-privacy.mjs";
  assert.equal(scanText('const secret = "unreviewed-credential-value";', file).length, 1);
});
