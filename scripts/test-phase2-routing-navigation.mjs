import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (path) => fs.readFileSync(path, "utf8");
const errorPage = read("dist-demo/404.html");
assert.match(errorPage, /Halaman demo tidak ditemukan/);
assert.match(errorPage, /name="robots" content="noindex, nofollow"/);
assert.match(errorPage, /href="\/">Kembali ke pusat demonstrasi/);
assert.doesNotMatch(errorPage, /analytics-consent\.js|googletagmanager/);
assert.equal(read("dist/_redirects"), read("public/_redirects"));
const redirects = read("dist-demo/_redirects").trim().split(/\r?\n/);
const preview = process.env.CF_PAGES === "1" && process.env.CF_PAGES_BRANCH !== "main";
const branch = (process.env.CF_PAGES_BRANCH || "rebuild").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "rebuild";
const mainBase = (preview
  ? process.env.SEITON_MAIN_PREVIEW_URL || `https://${branch}.seiton-main-preview.pages.dev`
  : "https://seiton.biz.id").replace(/\/$/, "");
assert(!fs.existsSync("dist-demo/analytics-consent.js"));
assert(!fs.existsSync("dist-demo/analytics-consent.css"));
assert.equal(redirects.length, 6);
for (const slug of ["ketentuan", "privasi"]) {
  assert(fs.existsSync(`dist/${slug}/index.html`));
  assert(!fs.existsSync(`dist-demo/${slug}/index.html`));
  assert(read("dist-demo/index.html").includes(`href="${mainBase}/${slug}/"`));
  for (const url of [`/${slug}`, `/${slug}/`, `/${slug}/index.html`]) {
    assert(redirects.includes(`${url} https://seiton.biz.id/${slug}/ 301`));
  }
}

let focus;
function mockTarget() {
  const listeners = new Map();
  const attrs = new Map();
  const classes = new Set();
  return {
    addEventListener(type, listener) { listeners.set(type, listener); },
    fire(type, options = {}) {
      let prevented = false;
      listeners.get(type)?.({ target: this, preventDefault() { prevented = true; }, ...options });
      return prevented;
    },
    setAttribute(name, value) { attrs.set(name, value); },
    getAttribute(name) { return attrs.get(name); },
    classList: {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      contains: (name) => classes.has(name),
      toggle(name, on) { on ? classes.add(name) : classes.delete(name); }
    },
    contains(node) { return node === this; },
    focus() { focus = this; }
  };
}

const button = mockTarget(), nav = mockTarget(), document = mockTarget(), compact = mockTarget();
const link = mockTarget(), outside = mockTarget();
button.setAttribute("aria-expanded", "false");
nav.contains = (node) => node === nav || node === link;
nav.querySelectorAll = () => [link];
compact.matches = true;
document.querySelector = (selector) => ({ ".menu-toggle": button, "#primary-nav": nav })[selector];
const headerScript = read("src/components/Header.astro").split("<script>")[1].split("</script>")[0];
vm.runInNewContext(headerScript, { document, window: { matchMedia(query) {
  assert.equal(query, "(max-width: 1100px)");
  assert.match(read("src/styles/site.css"), /@media\s*\(max-width:\s*1100px\)/);
  return compact;
} } });
outside.focus();
assert.equal(document.fire("keydown", { key: "Escape", target: outside }), false);
assert.equal(focus, outside);
button.fire("click");
assert(nav.classList.contains("is-open"));
assert.equal(button.getAttribute("aria-expanded"), "true");
assert.equal(document.fire("keydown", { key: "Escape", target: outside }), false);
assert(nav.classList.contains("is-open"));
assert.equal(document.fire("keydown", { key: "Escape", target: link }), true);
assert.equal(focus, button);
assert.equal(button.getAttribute("aria-expanded"), "false");
button.fire("click");
document.fire("focusin", { target: outside });
assert(!nav.classList.contains("is-open"));
button.fire("click");
compact.matches = false;
compact.fire("change", { matches: false });
assert(!nav.classList.contains("is-open"));
button.fire("click");
assert.equal(button.getAttribute("aria-expanded"), "false");

const bot = read("src/demo/pages/bot-umkm/index.astro");
const tabs = [mockTarget(), mockTarget()];
const panels = [{ hidden: false }, { hidden: true }];
for (const [index, view] of ["customer", "owner"].entries()) {
  tabs[index].dataset = { view };
  panels[index].dataset = { panel: view };
  assert.match(bot, new RegExp(`id="bot-tab-${view}"[^>]*aria-controls="bot-panel-${view}"`));
  assert.match(bot, new RegExp(`id="bot-panel-${view}"[^>]*role="tabpanel"[^>]*aria-labelledby="bot-tab-${view}"`));
}
const start = bot.indexOf('    const tabs = [...root.querySelectorAll("[data-view]")];');
const end = bot.indexOf("    renderCart();\n  }", start);
assert(start >= 0 && end > start);
vm.runInNewContext(bot.slice(start, end), { root: { querySelectorAll: (selector) => selector === "[data-view]" ? tabs : panels } });
const expectSelected = (index) => {
  assert.deepEqual(tabs.map((tab) => tab.tabIndex), index ? [-1, 0] : [0, -1]);
  assert.deepEqual(tabs.map((tab) => tab.getAttribute("aria-selected")), index ? ["false", "true"] : ["true", "false"]);
  assert.deepEqual(panels.map((panel) => panel.hidden), index ? [true, false] : [false, true]);
};
tabs[1].fire("click");
expectSelected(1);
assert(tabs[1].fire("keydown", { key: "ArrowRight" }));
assert.equal(focus, tabs[0]);
expectSelected(0);
assert(tabs[0].fire("keydown", { key: "ArrowLeft" }));
assert.equal(focus, tabs[1]);
expectSelected(1);
assert(tabs[1].fire("keydown", { key: "Home" }));
expectSelected(0);
assert(tabs[0].fire("keydown", { key: "End" }));
expectSelected(1);
assert.equal(tabs[1].fire("keydown", { key: "Tab" }), false);
console.log("Phase 2: demo root 404, demo-only legal redirects, mobile menu, and accessible tabs verified.");
