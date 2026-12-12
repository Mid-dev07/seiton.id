import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import * as pricingUtils from "../src/utils/pricing.js";

const home = readFileSync(new URL("../src/components/InteractiveHome.astro", import.meta.url), "utf8");
const pricing = readFileSync(new URL("../src/pages/harga/index.astro", import.meta.url), "utf8");
const getScript = (source) => source.match(/<script>([\s\S]*?)<\/script>/)[1];

function element(tag = "div") {
  return {
    tag,
    children: [],
    dataset: {},
    classList: { add() {} },
    handlers: new Map(),
    addEventListener(name, fn) { this.handlers.set(name, fn); },
    setAttribute(name, value) { this[name] = value; },
    removeAttribute(name) { if (name === "data-state") delete this.dataset.state; },
    append(...nodes) {
      for (const node of nodes) this.children.push(...(node.tag === "fragment" ? node.children.splice(0) : [node]));
    },
    replaceChildren(...nodes) { this.children.length = 0; this.append(...nodes); },
    get childElementCount() { return this.children.length; },
  };
}
const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const byTag = (node, tag) => node.children.find((item) => item.tag === tag);
const cards = (node) => node.children.map((item) => item.id);

async function renderPrices(payload) {
  const nodes = new Map();
  const document = {
    querySelector(selector) {
      if (!nodes.has(selector)) nodes.set(selector, element());
      return nodes.get(selector);
    },
    createElement: element,
    createDocumentFragment: () => element("fragment"),
  };
  document.querySelector("#price-grid").dataset.contact = "https://wa.me/6200000000";
  const script = getScript(pricing).replace(/^\s*import [^;]+;/, "");
  await runInNewContext(script, {
    ...pricingUtils,
    document,
    window: { setTimeout, clearTimeout },
    AbortController,
    Intl,
    console,
    fetch: async (url) => {
      assert.equal(url, "https://admin.seiton.biz.id/api/pricing");
      return { ok: true, json: async () => payload };
    },
  });
  return document.querySelector;
}
const product = (id, harga, extra) => ({ id, nama: id, harga, tersedia: true, ...extra });

test("consultation fields cannot implicitly submit even without JavaScript", () => {
  const section = home.match(/<section\b[^>]*\bid="konsultasi"[^>]*>[\s\S]*?<\/section>/)?.[0];
  assert.ok(section, "Consultation section present");
  assert.match(section, /<div\b[^>]*\bid="ih-consult-form"[^>]*\brole="group"/);
  assert.doesNotMatch(home, /<form\b/i, "No form in the component can own its consultation controls");
  assert.doesNotMatch(section, /\bform\s*=|\btype\s*=\s*["']submit["']/i);
  assert.match(section, /id="ih-send-whatsapp"\s+href=\{whatsappUrl\}/);
  assert.match(section, /<noscript>[\s\S]*?membuka WhatsApp[\s\S]*?<\/noscript>/);
});

test("consultation builds and copies a private draft; WhatsApp stays an explicit link", async () => {
  const businessName = { value: "Kedai Contoh" };
  const businessType = { value: "Kuliner" };
  const businessNeed = { value: "Menu QR & katalog" };
  const checkbox = { checked: true, value: "Menu digital" };
  const draft = element("pre");
  const sendLink = element("a");
  const copyButton = element("button");
  const copyStatus = element("small");
  const group = Object.assign(element(), {
    dataset: { waNumber: "6200000000" },
    querySelector: (selector) => ({
      "#ih-business-name": businessName,
      "#ih-business-type": businessType,
      "#ih-business-need": businessNeed,
    })[selector],
    querySelectorAll: () => [checkbox],
  });
  let copied;
  runInNewContext(getScript(home), {
    document: {
      querySelectorAll: () => [],
      querySelector: (selector) => ({
        "#ih-consult-form": group,
        "#ih-message-draft": draft,
        "#ih-send-whatsapp": sendLink,
        "#ih-copy-draft": copyButton,
        "#ih-copy-status": copyStatus,
      })[selector],
    },
    navigator: { clipboard: { async writeText(value) { copied = value; } } },
  });
  assert.equal(copyButton.hidden, false);
  businessNeed.value += " & stok";
  group.handlers.get("input")();
  assert.match(draft.textContent, /Nama usaha: Kedai Contoh/);
  assert.match(draft.textContent, /Kebutuhan: Menu digital/);
  assert.match(draft.textContent, /Catatan: Menu QR & katalog & stok/);
  const target = new URL(sendLink.href);
  assert.equal(target.origin, "https://wa.me");
  assert.equal(target.searchParams.get("text"), draft.textContent);
  await copyButton.handlers.get("click")();
  assert.equal(copied, draft.textContent);
  assert.match(copyStatus.textContent, /berhasil disalin/);
});

test("invalid product or add-on values never render as a number; deliberate zero is kept", async () => {
  const invalid = [null, undefined, "", "  ", "0", "9000", "abc", false, [], {}, -10, NaN, Infinity];
  const query = await renderPrices({
    produk: [
      ...invalid.map((value, index) => product("invalid-" + index, value)),
      product("zero", 0),
      product("normal", 9000),
      product("unavailable", null, { tersedia: false }),
    ],
    tambahan: [...invalid, 0, 9000].map((value, index) => product(String(index), value)),
  });
  const normal = query("#price-grid");
  assert.deepEqual(cards(normal), ["zero", "normal"]);
  assert.equal(byTag(normal.children[0], "strong").textContent, rupiah.format(0));
  assert.equal(byTag(normal.children[1], "strong").textContent, rupiah.format(9000));
  assert.deepEqual(cards(query("#price-unavailable-grid")), ["unavailable"]);
  assert.equal(byTag(query("#price-unavailable-grid").children[0], "strong"), undefined);
  const addons = query("#price-addons").children;
  for (const card of addons.slice(0, invalid.length)) {
    assert.equal(byTag(card, "strong"), undefined);
    assert.ok(card.children.some((item) => item.textContent === "Harga belum tersedia."));
  }
  assert.equal(byTag(addons[invalid.length], "strong").textContent, rupiah.format(0));
  assert.equal(byTag(addons[invalid.length + 1], "strong").textContent, rupiah.format(9000));
});

test("bundle comparisons exclude invalid prices and accept complete prices including zero", async () => {
  const additions = [
    product("profile", 3000),
    product("telegram", 2000),
    product("paket-website-telegram", 3000),
  ];
  for (const amount of [null, " ", "9000", 0]) {
    const query = await renderPrices({ produk: [product("katalog", amount), ...additions], tambahan: [] });
    const bundle = query("#price-grid").children.find((item) => item.id === "paket-website-telegram");
    assert.equal(byTag(bundle, "strong").textContent, rupiah.format(3000));
    if (amount === 0) {
      assert.ok(bundle.children.some((item) => item.textContent?.includes(rupiah.format(2000))));
      assert.equal(byTag(bundle, "ul").children[0].textContent, "katalog — " + rupiah.format(0));
    } else {
      assert.equal(byTag(bundle, "ul"), undefined);
      assert.ok(bundle.children.some((item) => item.textContent?.includes("belum dapat dimuat")));
    }
  }
});

test("without JavaScript pricing offers a contact, not an endless loading state", () => {
  assert.match(pricing, /<p\b[^>]*\bid="price-status"[^>]*\bhidden\b/);
  assert.match(pricing, /<noscript>[\s\S]*?memerlukan JavaScript[\s\S]*?<WhatsAppCTA\b[\s\S]*?<\/noscript>/);
});

test("a price alone cannot open sales or offer a disabled package part", async () => {
  const query = await renderPrices({
    produk: [
      product("katalog", 5000, { tersedia: false }),
      product("profile", 3000), product("telegram", 2000),
      product("paket-website-telegram", 9000),
      product("missing", 0, { tersedia: undefined }),
      product("string", 7000, { tersedia: "false" }),
    ], tambahan: [],
  });
  assert.deepEqual(cards(query("#price-grid")), ["profile", "telegram", "paket-website-telegram"]);
  assert.deepEqual(cards(query("#price-unavailable-grid")), ["katalog"]);
  assert.equal(byTag(query("#price-unavailable-grid").children[0], "a"), undefined);
  assert.equal(byTag(query("#price-grid").children[2], "ul"), undefined);
  assert.match(byTag(query("#price-grid").children[0], "a").href, /^https:\/\/wa\.me\/6200000000\?text=/);
});
