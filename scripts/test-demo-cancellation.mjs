import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const read = path => readFileSync(path, "utf8");
const source = read("src/demo/pages/bot-umkm/index.astro").split("<script>")[1].split("</script>")[0];
const script = source.replace(/^\s*import data from [^;]+;/, "");

// Run the real demo handlers against an isolated one-item shop. No HTTP or customer data.
function demo(payment) {
  const nodes = new Map();
  function get(selector) {
    if (!nodes.has(selector)) {
      const events = new Map();
      nodes.set(selector, {
        dataset: {},
        setAttribute(key, value) { this[key] = value; },
        addEventListener(type, fn) { events.set(type, fn); },
        fire(type = "click", target = this) { events.get(type)({ target, preventDefault() {} }); }
      });
    }
    return nodes.get(selector);
  }
  const add = get('[data-add="DEMO"]');
  add.dataset.add = "DEMO";
  const root = { querySelector: get, querySelectorAll: selector => selector === "[data-add]" ? [add] : [] };
  const data = { products: [{ sku: "DEMO", name: "Contoh", price: 1000, stockAfterPeriod: 1 }] };
  runInNewContext(script, { data, document: { querySelector: () => root } });
  get("#bot-customer").value = "Contoh";
  get('input[name="bot-payment"]:checked').value = payment;
  add.fire();
  get("#bot-checkout-open").fire();
  get("#bot-checkout-form").fire("submit");
  assert.equal(add.disabled, true);
  assert.equal(add["aria-label"], "Stok demo habis Contoh");
  const owner = get("#bot-owner-orders");
  const decide = action => owner.fire("click", {
    closest: selector => selector === "[data-" + action + "]" ? { dataset: { [action]: "DEMO-0001" } } : null
  });
  return { owner, decide, add, cancel: get("#bot-cancel-order"), proof: get("#bot-send-proof"),
    status: get("#bot-order-status"), stock: get('[data-stock-label="DEMO"]') };
}

for (const [payment, confirm] of [["Tunai", false], ["QRIS", false], ["Transfer Bank", true]]) {
  test("Cancellation restores stock exactly once: " + payment, () => {
    const d = demo(payment);
    assert.equal(d.proof.hidden, payment === "Tunai");
    if (confirm) d.proof.fire();
    assert.equal(d.cancel.hidden, false);
    d.cancel.fire();
    assert.equal(d.status.textContent, "Dibatalkan dalam simulasi");
    assert.match(d.owner.innerHTML, /Dibatalkan dalam simulasi/);
    assert.doesNotMatch(d.owner.innerHTML, /data-approve/);
    assert.equal(d.cancel.hidden, true);
    assert.equal(d.proof.hidden, true);
    assert.equal(d.add.disabled, false);
    assert.equal(d.add["aria-label"], "+ Tambah Contoh");
    d.cancel.fire();
    assert.equal(d.stock.textContent, "Stok contoh: 1");
  });
}

test("Paid cash order cannot be cancelled", () => {
  const d = demo("Tunai");
  d.decide("approve");
  assert.equal(d.cancel.hidden, true);
  d.cancel.fire();
  assert.equal(d.status.textContent, "Pembayaran disetujui dalam simulasi");
  assert.equal(d.stock.textContent, "Stok contoh: 0");
});

test("Menu link targets its product list, not a reload of the same page", () => {
  const menu = read("src/demo/pages/menu-qr/index.astro");
  assert.match(menu, /href="#daftar-menu"/);
  assert.match(menu, /id="daftar-menu"[^>]*>[^]*class="qr-menu-group"/);
  assert.equal(menu.match(/id="daftar-menu"/g)?.length, 1);
});
