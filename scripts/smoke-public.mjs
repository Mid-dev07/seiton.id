import { pathToFileURL } from "node:url";

const main = "https://seiton.biz.id";
const demo = "https://demo.seiton.biz.id";
const pricing = "https://admin.seiton.biz.id/api/pricing";
const maxBytes = 512 * 1024;
const timeoutMs = 12_000;

// Only these public resources. Never use cookies, crawl links or follow a redirect.
const checks = [
  ...["/", "/harga/"].map(path => ({ url: main + path, kind: "main" })),
  ...["/", "/katalog-whatsapp/", "/menu-qr/", "/website-katalog/", "/bot-umkm/"]
    .map(path => ({ url: demo + path, kind: "demo" })),
  { url: pricing, kind: "pricing" },
  ...["/privasi/", "/ketentuan/"]
    .map(path => ({ url: demo + path, kind: "redirect", location: main + path })),
  { url: demo + "/audit-route-not-found-7d3/", kind: "missing" }
];

function validCatalog(data) {
  const named = item => typeof item?.nama === "string" && item.nama.trim() !== "";
  const amount = item => Number.isSafeInteger(item.harga) && item.harga >= 0;
  if (!Array.isArray(data?.produk) || !data.produk.length || !Array.isArray(data.tambahan)) return false;
  const ids = new Set();
  for (const item of data.produk) {
    if (!named(item) || typeof item.id !== "string" || !item.id.trim() || ids.has(item.id)) return false;
    ids.add(item.id);
    if (typeof item.tersedia !== "boolean" || (item.tersedia && !amount(item))) return false;
  }
  return data.tambahan.every(item => named(item) && amount(item));
}

// Limit *decoded* bytes too; Content-Length alone cannot cap compressed/chunked bodies.
async function readBounded(response) {
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > maxBytes) return null;
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

async function inspect(check, request) {
  const { url, kind, location } = check;
  const signal = AbortSignal.timeout(timeoutMs);
  let response;
  try {
    response = await request(url, {
      method: "GET", credentials: "omit", redirect: "manual", signal,
      headers: kind === "pricing" ? { Origin: main, Accept: "application/json" } : { Accept: "text/html" }
    });
    if (kind === "redirect") {
      return response.status === 301 && response.headers.get("location") === location ? null : "redirect";
    }
    if (response.status !== (kind === "missing" ? 404 : 200)) return "status";
    const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (type !== (kind === "pricing" ? "application/json" : "text/html")) return "content-type";
    if (!response.body) return "body";
    const text = await readBounded(response);
    if (text === null) return "size";
    if (kind === "pricing") {
      if (response.headers.get("access-control-allow-origin") !== main) return "cors";
      try { return validCatalog(JSON.parse(text)) ? null : "schema"; }
      catch { return "json"; }
    }
    const robots = text.match(/<meta\s+name=["']robots["']\s+content=["']([^"']+)["']/i)?.[1]
      ?.toLowerCase().split(/[,\s]+/) || [];
    if (kind === "main" ? !robots.includes("index") || robots.includes("noindex") : !robots.includes("noindex")) return "robots";
    if (kind === "missing") {
      return /<h1\b[^>]*>Halaman demo tidak ditemukan\.?<\/h1>/i.test(text) ? null : "404-page";
    }
    const canonicals = [...text.matchAll(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/gi)];
    if (canonicals.length !== 1 || canonicals[0][1] !== url) return "canonical";
    if (!/<h1\b/i.test(text)) return "heading";
    if (url === main + "/harga/" && !/id=["']price-grid["']/.test(text)) return "price-grid";
    return null;
  } catch {
    // Never print exception details, headers, response bodies or received redirect targets.
    return signal.aborted ? "timeout" : "network";
  } finally {
    if (response?.body && !response.bodyUsed) await response.body.cancel().catch(() => {});
  }
}

export async function smokePublic(request = fetch) {
  const results = [];
  for (let i = 0; i < checks.length; i += 3) {
    const batch = checks.slice(i, i + 3);
    results.push(...await Promise.all(batch.map(async check => ({
      url: check.url, error: await inspect(check, request)
    }))));
  }
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const results = await smokePublic();
  for (const { url, error } of results) console.log(error ? "FAIL " + error : "PASS", url);
  const failed = results.filter(result => result.error);
  console.log(new Date().toISOString(), "public smoke:", results.length - failed.length, "/", results.length);
  if (failed.length) process.exitCode = 1;
}
