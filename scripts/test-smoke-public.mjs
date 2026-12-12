import assert from "node:assert/strict";
import test from "node:test";
import { smokePublic } from "./smoke-public.mjs";

const main = "https://seiton.biz.id";
const demo = "https://demo.seiton.biz.id";
const pricing = "https://admin.seiton.biz.id/api/pricing";
const missing = demo + "/audit-route-not-found-7d3/";
const product = { nama: "Fixture", id: "contoh", harga: 0, tersedia: true };
const catalog = {
  produk: [product, { nama: "Other", id: "off", tersedia: false, harga: null }],
  tambahan: [{ nama: "Extra", harga: 100 }]
};

function html(body, status = 200) {
  return new Response(body, { status, headers: { "content-type": "text/html; charset=UTF-8" } });
}
function json(data, origin = main) {
  return Response.json(data, { headers: { "access-control-allow-origin": origin } });
}
function fixture(url) {
  if (url === pricing) return json(catalog);
  if (url === missing) return html('<meta name="robots" content="noindex, nofollow"><h1>Halaman demo tidak ditemukan.</h1>', 404);
  const path = new URL(url).pathname;
  if (path === "/privasi/" || path === "/ketentuan/") return Response.redirect(main + path, 301);
  const robots = url.startsWith(demo) ? "noindex, nofollow" : "index, follow";
  return html('<meta name="robots" content="' + robots + '"><link rel="canonical" href="' + url +
    '"><h1>Contoh</h1><div id="price-grid"></div>');
}
async function errorFor(target, makeResponse) {
  const results = await smokePublic(url => url === target ? makeResponse() : fixture(url));
  const failed = results.filter(row => row.error);
  assert.equal(failed.length, 1);
  assert.equal(failed[0].url, target);
  assert.doesNotMatch(JSON.stringify(results), /PRIVATE_FIXTURE/);
  return failed[0].error;
}

test("exact public GET allowlist; no credentials, redirect follow or retries", async () => {
  const calls = [];
  const results = await smokePublic((url, options) => {
    calls.push([url, options]);
    return fixture(url);
  });
  assert.deepEqual(calls.map(([url]) => url), [
    main + "/", main + "/harga/", demo + "/", demo + "/katalog-whatsapp/",
    demo + "/menu-qr/", demo + "/website-katalog/", demo + "/bot-umkm/",
    pricing, demo + "/privasi/", demo + "/ketentuan/", missing
  ]);
  for (const [url, options] of calls) {
    assert.equal(options.method, "GET");
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "manual");
    assert.ok(options.signal instanceof AbortSignal);
    assert.deepEqual(options.headers, url === pricing
      ? { Origin: main, Accept: "application/json" } : { Accept: "text/html" });
  }
  assert.ok(results.every(row => row.error === null));
});

test("blank, invalid, duplicate or missing active data cannot masquerade as zero", async () => {
  for (const harga of [null, "", "0", false, -1, 1.1]) {
    assert.equal(await errorFor(pricing, () => json({ ...catalog, produk: [{ ...product, harga }] })), "schema");
  }
  for (const data of [
    {}, { ...catalog, produk: [] }, { ...catalog, produk: [product, product] },
    { ...catalog, tambahan: [{ nama: "PRIVATE_FIXTURE", harga: null }] },
    { ...catalog, produk: [{ ...product, tersedia: "false" }] }
  ]) assert.equal(await errorFor(pricing, () => json(data)), "schema");
});

test("CORS, MIME, status and malformed JSON fail without logging response values", async () => {
  assert.equal(await errorFor(pricing, () => json(catalog, "PRIVATE_FIXTURE")), "cors");
  assert.equal(await errorFor(pricing, () => html("PRIVATE_FIXTURE")), "content-type");
  assert.equal(await errorFor(pricing, () => html("PRIVATE_FIXTURE", 502)), "status");
  assert.equal(await errorFor(pricing, () => new Response("PRIVATE_FIXTURE", {
    headers: { "content-type": "application/json", "access-control-allow-origin": main }
  })), "json");
});

test("reject soft 404, generic errors, incorrect redirects, homepage fallback and robots drift", async () => {
  assert.equal(await errorFor(missing, () => fixture(demo + "/")), "status");
  assert.equal(await errorFor(missing, () => html('<meta name="robots" content="noindex">Not found', 404)), "404-page");
  for (const status of [301, 302]) {
    assert.equal(await errorFor(demo + "/privasi/", () =>
      Response.redirect(main + (status === 301 ? "/PRIVATE_FIXTURE" : "/privasi/"), status)), "redirect");
  }
  assert.equal(await errorFor(demo + "/menu-qr/", () => fixture(demo + "/")), "canonical");
  assert.equal(await errorFor(main + "/", () => fixture(demo + "/")), "robots");
  assert.equal(await errorFor(demo + "/", () => fixture(main + "/")), "robots");
});

test("body size cap and failed requests produce bounded, redacted diagnostics", async () => {
  assert.equal(await errorFor(main + "/", () => html("PRIVATE_FIXTURE" + "x".repeat(512 * 1024))), "size");
  assert.equal(await errorFor(main + "/", () => { throw new Error("PRIVATE_FIXTURE"); }), "network");
});
