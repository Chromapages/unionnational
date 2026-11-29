import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getCliClient } from "sanity/cli";
import { backupForMutation, mutationOptions } from "./lib/sanity-mutation.mjs";
import { prepareProposal, readStorefrontCopy, target } from "./prepare-construction-book-copy.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const apiVersion = "2026-01-09";

/** Published product only: exact document id, never a draft and never a create. */
const productQuery = `*[_type == "product" && _id == $id && slug.current == $slug][0]`;

/** Copy allowlist mirrored from the verified proposal engine. Anything else aborts. */
const copyPathPattern = /^(shortDescription\.(en|es)|features\[_key=="[A-Za-z0-9_-]+"\]\.(en|es)|learningObjectives\[_key=="[A-Za-z0-9_-]+"\]\.(title|description)\.(en|es)|fullDescription\.(en|es)\[_key=="[A-Za-z0-9_-]+"\]\.children\[_key=="[A-Za-z0-9_-]+"\]\.text)$/;

/**
 * Commerce and identity baseline verified on the October 11, 2026 published revision.
 * Prices, editions, Stripe identifiers, cover, slug, title and author must not move.
 */
const commerceBaseline = Object.freeze({
  title: { en: "The Money‑Making Blueprint for Construction Companies", es: "El Plan Maestro de Rentabilidad para Empresas de Construcción" },
  authorRef: "a12bba28-6091-437d-8956-50ce172bef82",
  coverRef: "image-fa0de758c05a6ebc863e41bc185645feb27e3360-1620x1620-png",
  price: 27,
  editions: Object.freeze([
    { _key: "qmhcu1dgv", format: "bundle", name: "Bundle (Digital + Print)", price: 59, stripePriceId: "price_1TOlSoBBqB7ETKuVtDfASqwk", stripeProductId: "prod_UNRJ66222da3Bv" },
    { _key: "0yojp28zt", format: "physical", name: "Hardcover", price: 39, stripePriceId: "price_1T2cpuBBqB7ETKuVPA63LBVd", stripeProductId: "prod_U0I59FqHVgmIKe" },
    { _key: "5htyhz1qd", format: "digital", name: "Digital PDF", price: 27, stripePriceId: "price_1TOlYGBBqB7ETKuVjY3QWF1m", stripeProductId: "prod_UNAGtZ3NgI4Aue" },
    { _key: "ur4qbl6u0", format: "audio", name: "Audiobook", price: 27, stripePriceId: "price_1T2dAkBBqB7ETKuVZCP3OsnA", stripeProductId: "prod_U0I8eAAAHeCBBA" },
  ]),
});

/** Halt before any write when commerce, pricing or identity drifted from the baseline. */
export function assertCommerceBaseline(document, baseline = commerceBaseline) {
  assert.ok(document && typeof document === "object" && !Array.isArray(document), "Expected one published product document.");
  assert.equal(document._id, target.id, "Wrong document id.");
  assert.ok(!String(document._id).startsWith("drafts."), "Drafts are forbidden.");
  assert.equal(document._type, "product", "Unexpected document type.");
  assert.equal(document.slug?.current, target.slug, "Product slug changed from baseline.");
  assert.equal(document.title?.en, baseline.title.en, "English title changed from baseline.");
  assert.equal(document.title?.es, baseline.title.es, "Spanish title changed from baseline.");
  assert.equal(document.author?._ref, baseline.authorRef, "Author changed from baseline.");
  assert.equal(document.coverImage?.asset?._ref, baseline.coverRef, "Cover image changed from baseline.");
  assert.equal(document.price, baseline.price, "Product price changed from baseline.");
  assert.equal(document.editions?.length, baseline.editions.length, "Edition count changed from baseline.");
  for (const expected of baseline.editions) {
    const actual = document.editions.find((edition) => edition._key === expected._key);
    assert.ok(actual, `Edition ${expected._key} is missing.`);
    for (const field of ["format", "name", "price", "stripePriceId", "stripeProductId"]) {
      assert.equal(actual[field], expected[field], `Edition ${expected._key}.${field} changed from baseline.`);
    }
  }
}

/** Build the reviewed 30-path copy patch and the remaining difference count. */
export function planCopyPatch(document, copy, source) {
  const proposal = prepareProposal(document, copy, source);
  const fields = Object.keys(proposal.cms.patch.set);
  assert.equal(fields.length, 30, "Expected exactly 30 manuscript copy paths.");
  for (const field of fields) assert.match(field, copyPathPattern, `Refusing unexpected patch path: ${field}`);
  return { proposal, fields, differences: fields.filter((field) => proposal.before[field] !== proposal.cms.patch.set[field]) };
}

export async function runSync(args, { client, directory = root, log = console.log } = {}) {
  const options = mutationOptions(args, { projectId: target.project, dataset: target.dataset });
  const cms = client ?? getCliClient({ projectId: target.project, dataset: target.dataset, apiVersion, useCdn: false }).withConfig({ perspective: "published" });
  if (options.apply && !cms.config().token) throw new Error("--apply needs an authenticated write token. Run with `sanity exec <script> --with-user-token`.");
  const prepared = async (mode) => {
    const document = await cms.fetch(productQuery, { id: target.id, slug: target.slug });
    assertCommerceBaseline(document);
    return planCopyPatch(document, await readStorefrontCopy(directory), {
      mode, projectId: target.project, dataset: target.dataset, perspective: "published", capturedAt: new Date().toISOString(),
    });
  };
  const plan = await prepared(options.apply ? "pre-apply-fresh-authenticated-get" : "dry-run-fresh-authenticated-get");
  log(JSON.stringify({
    event: "sync_construction_book_plan", mode: options.apply ? "apply" : "dry-run",
    document: plan.proposal.cms.patch.id, revision: plan.proposal.cms.patch.ifRevisionID,
    fields: plan.fields.length, differences: plan.differences.length, changedPaths: plan.differences,
    commerceSha256: plan.proposal.commerceSha256, cmsMutationPerformed: false,
  }));
  if (!options.apply) return { applied: false, fields: plan.fields.length, differences: plan.differences.length, revision: plan.proposal.cms.patch.ifRevisionID };
  if (plan.differences.length === 0) {
    log(JSON.stringify({ event: "sync_construction_book_already_current", document: target.id, revision: plan.proposal.cms.patch.ifRevisionID, differences: 0, cmsMutationPerformed: false }));
    return { applied: false, fields: plan.fields.length, differences: 0, revision: plan.proposal.cms.patch.ifRevisionID };
  }
  await backupForMutation(cms, options, [plan.proposal.sourceDocument], directory);
  await cms.transaction()
    .patch(plan.proposal.cms.patch.id, (patch) => patch.ifRevisionId(plan.proposal.cms.patch.ifRevisionID).set(plan.proposal.cms.patch.set))
    .commit();
  const after = await prepared("post-apply-verification");
  assert.equal(after.differences.length, 0, `Post-apply verification still finds ${after.differences.length} differences.`);
  assert.equal(after.proposal.commerceSha256, plan.proposal.commerceSha256, "Commerce or identity changed during the write.");
  log(JSON.stringify({
    event: "sync_construction_book_applied", document: target.id,
    previousRevision: plan.proposal.cms.patch.ifRevisionID, revision: after.proposal.cms.patch.ifRevisionID,
    fields: plan.fields.length, differences: 0, commerceSha256: after.proposal.commerceSha256, cmsMutationPerformed: true,
  }));
  return { applied: true, fields: plan.fields.length, differences: 0, revision: after.proposal.cms.patch.ifRevisionID };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await runSync(process.argv.slice(2)); }
  catch (error) {
    console.error(JSON.stringify({
      event: "sync_construction_book_failed",
      errorType: error instanceof Error ? error.name : "UnknownError",
      status: error?.statusCode ?? error?.response?.statusCode ?? null,
      message: error instanceof Error ? error.message : String(error),
    }));
    process.exitCode = 1;
  }
}
