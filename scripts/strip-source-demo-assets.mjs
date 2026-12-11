import fs from "node:fs/promises";
import path from "node:path";

const outputDirectory = process.argv[2];
const outputMode = process.argv[3];
if (!["dist", "dist-demo"].includes(outputDirectory) ||
    !["main", "demo"].includes(outputMode)) {
  throw new Error("Gunakan: node scripts/strip-source-demo-assets.mjs dist main atau dist-demo demo.");
}

const root = path.resolve(outputDirectory);
const candidates = [
  "assets/dummy-products",
  "assets/logo-horizontal-transparan.png",
  "assets/foto-profil-terang.png",
  "assets/es-teh-manis.webp",
  "assets/roti-keju-susu.webp",
  "assets/roti-sobek-cokelat.webp"
];
if (outputMode === "main") {
  // Keep the small, dedicated site-previews derivatives; the full catalogue
  // images and QR artwork remain demo-only and are stripped from main.
  candidates.push("assets/optimized-demo-products", "assets/menu-demo-qr.svg");
} else {
  // Main-site marketing preview crops are not needed on the demo deployment.
  candidates.push("assets/site-previews");
  candidates.push("analytics-consent.js", "analytics-consent.css", "sitemap.xml");
}

const textFiles = [];
const walk = async (directory) => {
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) await walk(fullPath);
    else if (/\.(html|css|js|mjs)$/i.test(entry.name)) textFiles.push(fullPath);
  }
};

if (outputMode === "demo") {
  // Main and demo share public/, but the legal documents belong on main only.
  const legalSlugs = ["ketentuan", "privasi"];
  await Promise.all(legalSlugs.map((slug) => fs.rm(path.join(root, slug, "index.html"), { force: true })));
  const redirects = legalSlugs.flatMap((slug) => [
    `/${slug} https://seiton.biz.id/${slug}/ 301`,
    `/${slug}/ https://seiton.biz.id/${slug}/ 301`,
    `/${slug}/index.html https://seiton.biz.id/${slug}/ 301`
  ]);
  // Do not ship the main site's relative legacy redirects on the demo host.
  await fs.writeFile(path.join(root, "_redirects"), redirects.join("\n") + "\n", "utf8");
  console.log("Demo legal routes redirect to the main website; main-only legacy redirects excluded.");
}

await walk(root);

let removedBytes = 0;
for (const relative of candidates) {
  const target = path.resolve(root, relative);
  if (!target.startsWith(root + path.sep)) {
    throw new Error("Target pembersihan keluar dari folder build: " + relative);
  }

  const stat = await fs.stat(target).catch(() => null);
  if (!stat) continue;

  const reference = "/" + relative.replace(/\\/g, "/");
  const matches = [];
  for (const file of textFiles) {
    const content = await fs.readFile(file, "utf8").catch(() => null);
    if (content !== null && content.includes(reference)) matches.push(path.relative(root, file));
  }
  if (matches.length) {
    throw new Error("Aset tidak boleh dihapus karena masih direferensikan: " +
      reference + " oleh " + matches.join(", "));
  }

  const measure = async (item) => {
    const info = await fs.stat(item);
    if (info.isFile()) return info.size;
    let total = 0;
    for (const child of await fs.readdir(item)) total += await measure(path.join(item, child));
    return total;
  };
  removedBytes += await measure(target);
  await fs.rm(target, { recursive: true, force: true });
  console.log("Unused deployment asset removed: " + reference);
}

if (outputMode === "demo") {
  const demoRobots = path.join(root, "robots.txt");
  await fs.writeFile(demoRobots, "User-agent: *\nAllow: /\n", "utf8");
  console.log("Demo robots.txt kept crawlable for noindex headers; main-site sitemap excluded.");
}

console.log(outputMode + " deployment: " +
  (removedBytes / 1024).toFixed(1) + " KB of unused/source assets excluded.");
