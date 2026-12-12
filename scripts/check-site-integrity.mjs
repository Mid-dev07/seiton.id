import fs from "node:fs";
import path from "node:path";

const errors = [];
const read = (file) => fs.readFileSync(path.resolve(file), "utf8");
const json = (file) => JSON.parse(read(file));
const check = (condition, message) => { if (!condition) errors.push(message); };

const site = json("src/data/site.json");
const services = json("src/data/services.json");
const dataset = json("src/data/demo-dataset.json");
const slugs = services.map((service) => service.slug);
const requiredServices = [
  "paket-etalase", "katalog-produk", "menu-qr", "profil-google",
  "website-katalog", "website-profile", "paket-template", "bot-telegram",
  "sistem-bot-umkm", "paket-combo", "setup-ai-gateway-bot", "setup-portal-otp"
];

check(new Set(slugs).size === slugs.length, "Slug layanan harus unik.");
for (const slug of requiredServices) check(slugs.includes(slug), "Layanan hilang: " + slug);
check(!site.navigation.some((item) => item.href === "/kontak/"), "Navigasi Kontak tidak boleh menduplikasi tombol Konsultasi.");
check(read("src/components/Header.astro").includes('href={path("/kontak/")}>Konsultasi</a>'), "Aksi Konsultasi utama belum mengarah ke kontak.");
check(site.navigation.some((item) => item.href === "/cerita/"), "Navigasi Cerita belum tersedia.");
check(!site.navigation.some((item) => item.href === "/pendiri/"), "Navigasi Pendiri pribadi tidak boleh berada pada website company.");
check(!site.navigation.some((item) => item.href === "/tentang/"), "Informasi perusahaan sudah digabung ke halaman Cerita.");
check(!services.some((service) => /muse_starter|akun muse starter|akun polosan/i.test(JSON.stringify(service))), "Produk akun mentah tidak boleh tampil di katalog layanan publik.");
check(services.find((service) => service.slug === "setup-ai-gateway-bot")?.name === "Setup AI Gateway & Bot Asisten 24/7", "Layanan Setup AI Gateway belum tercantum dengan nama publik yang disetujui.");
check(services.find((service) => service.slug === "setup-portal-otp")?.name === "Setup Portal OTP & Email Custom Domain", "Layanan Setup Portal OTP belum tercantum dengan nama publik yang disetujui.");
check(site.navigation.length === 5, "Navigasi utama harus memiliki lima menu dan satu aksi Konsultasi.");
check(site.contacts.some((item) => item.label === "WhatsApp" && item.url === "https://wa.me/6288809294868"), "Kontak WhatsApp resmi tidak sesuai.");
check(site.contacts.some((item) => item.label === "Email" && item.url === "mailto:seiton.id@gmail.com"), "Kontak email resmi tidak sesuai.");
check(site.contacts.some((item) => item.label === "Instagram" && item.value === "@seiton.id" && item.url === "https://www.instagram.com/seiton.id"), "Kontak Instagram resmi tidak sesuai.");
check(site.contacts.some((item) => item.label === "TikTok" && item.value === "@seiton.id" && item.url === "https://www.tiktok.com/@seiton.id"), "Kontak TikTok resmi tidak sesuai.");
check(site.contacts.some((item) => item.label === "Threads" && item.value === "@seiton.id" && item.url === "https://www.threads.com/@seiton.id"), "Kontak Threads resmi tidak sesuai.");
check(site.contacts.length === 5, "Kontak resmi harus memiliki lima kanal yang terdaftar.");
const footerComponent = read("src/components/Footer.astro");
const contactBlock = read("src/components/ContactBlock.astro");
const whatsappCta = read("src/components/WhatsAppCTA.astro");
check(footerComponent.includes('import ContactBlock from "./ContactBlock.astro";') &&
  footerComponent.includes('class="footer-contact-heading"') && footerComponent.includes("<ContactBlock/>"),
  "Footer harus menampilkan ContactBlock dengan label Kontak Seiton.id.");
check(contactBlock.includes("site.contacts.map") && contactBlock.includes('class="contact-item"'),
  "ContactBlock harus merender kanal dari satu sumber site.json.");
check(whatsappCta.includes('import site from "../data/site.json";') &&
  whatsappCta.includes('site.contacts.find((contact) => contact.label === "WhatsApp")') &&
  !whatsappCta.includes("6288809294868"),
  "WhatsApp CTA harus menggunakan satu sumber kontak pada site.json, tanpa nomor hard-coded.");
check(read("src/styles/site.css").includes(".footer-contact-block .contact-item{min-height:48px"),
  "Tautan kontak di footer harus memiliki target sentuh minimal 44 piksel.");
check(site.founderProfileUrl === "", "Tautan profil pendiri harus tetap kosong sampai alamat website terpisah tersedia.");

check(dataset.period.fictional === true, "Dataset demo harus ditandai fiktif.");
const demoImages = json("src/data/demo-images.json");
for (const [sku, image] of Object.entries(demoImages)) {
  check(dataset.products.some((product) => product.sku === sku), "Pemetaan foto memiliki SKU yang tidak dikenal: " + sku);
  check(typeof image.src === "string" && image.src.startsWith("/assets/"), "Path foto demo tidak valid untuk " + sku);
  check(typeof image.alt === "string" && image.alt.trim().length > 0, "Teks alt foto belum tersedia untuk " + sku);
  check(typeof image.source === "string" && image.source.startsWith("/assets/dummy-products/"), "Path foto sumber tidak valid untuk " + sku);
  check(image.src === "/assets/optimized-demo-products/" + sku + "_480.webp", "Path thumbnail WebP tidak valid untuk " + sku);
  check(typeof image.srcset === "string" &&
    image.srcset.includes(sku + "_480.webp 480w") &&
    image.srcset.includes(sku + "_960.webp 960w"), "srcset responsif 480w/960w belum lengkap untuk " + sku);
  const sourcePath = path.resolve("public", "." + image.source);
  check(sourcePath.startsWith(path.resolve("public") + path.sep) && fs.existsSync(sourcePath), "File foto sumber tidak ditemukan untuk " + sku);
}
check(fs.existsSync("public/assets/dummy-products/.gitkeep"), "Folder upload foto dummy belum tersedia.");
check(fs.existsSync("assets.md"), "Panduan foto dan prompt Google Flow belum tersedia.");
check(read("assets.md").includes("Master style prompt Google Flow"), "Master prompt Google Flow belum tersedia di assets.md.");
check(JSON.parse(read("package.json")).scripts["check:assets"] === "node scripts/check-demo-assets.mjs", "Pemeriksaan aset demo belum terdaftar.");
check(JSON.parse(read("package.json")).scripts["prepare:assets"] === "node scripts/optimize-demo-assets.mjs", "Langkah optimasi gambar belum terdaftar.");
check(JSON.parse(read("package.json")).dependencies.sharp === "0.35.5", "Versi Sharp untuk optimasi gambar belum dipatok.");
check(fs.existsSync("scripts/optimize-demo-assets.mjs"), "Skrip optimasi WebP responsif belum tersedia.");
check(fs.existsSync("scripts/strip-source-demo-assets.mjs"), "Penghapusan file sumber dari output deployment belum tersedia.");
check(read("scripts/strip-source-demo-assets.mjs").includes('candidates.push("analytics-consent.js", "analytics-consent.css", "sitemap.xml")') &&
  read("scripts/strip-source-demo-assets.mjs").includes('User-agent: *\\nAllow: /\\n'),
  "Pusat demonstrasi harus menghapus sitemap utama dan membuat robots.txt yang tidak merujuk sitemap domain utama.");
check(fs.existsSync("scripts/check-performance-budget.mjs"), "Audit budget CSS/JS belum tersedia.");
check(json("package.json").scripts["check:performance"] === "node scripts/check-performance-budget.mjs", "Perintah audit performa belum terdaftar.");
check(dataset.products.length === 15, "Dataset demo harus memiliki 15 produk.");
check(dataset.summary.orders === 263 && dataset.summary.units === 354 && dataset.summary.grossRevenue === 4668000, "Ringkasan dataset demo berubah dari data yang disetujui.");

const botService = services.find((item) => item.slug === "sistem-bot-umkm");
const comboService = services.find((item) => item.slug === "paket-combo");
check(botService?.features.some((feature) => feature.toLowerCase().includes("menambah, mengubah, dan menghapus produk")), "Ruang lingkup panel admin Sistem Bot UMKM belum disebutkan.");
check(comboService?.features.some((feature) => feature.toLowerCase().includes("website profil")), "Paket Combo belum mencakup website profil.");

const sitemap = read("public/sitemap.xml");
for (const slug of requiredServices) {
  check(sitemap.includes("https://seiton.biz.id/layanan/" + slug + "/"), "Sitemap belum mencantumkan layanan " + slug + ".");
}
for (const route of ["/", "/layanan/", "/harga/", "/contoh/", "/cerita/", "/kontak/", "/ketentuan/", "/privasi/"]) {
  check(sitemap.includes("<loc>https://seiton.biz.id" + route + "</loc>"), "Sitemap belum mencantumkan " + route);
}

const terms = read("public/ketentuan/index.html");
const privacy = read("public/privasi/index.html");
check(terms.includes("BERLAKU MULAI 5 NOVEMBER 2026"), "Tanggal Ketentuan Layanan berubah.");
check(terms.includes("uang muka yang telah dibayarkan dianggap hangus dan tidak dapat diminta kembali atau dikembalikan"), "Aturan pembatalan DP pada Ketentuan tidak ditemukan.");
check(privacy.includes("BERLAKU MULAI 16 NOVEMBER 2026"), "Tanggal Kebijakan Privasi berubah.");
check(privacy.includes("Informasi konsultasi dan komunikasi disimpan paling lama 24 bulan"), "Aturan retensi pada Kebijakan Privasi tidak ditemukan.");
for (const [file, content] of [["public/ketentuan/index.html", terms], ["public/privasi/index.html", privacy]]) {
  check(!content.includes("fonts.googleapis.com") && !content.includes("fonts.gstatic.com"),
    "Halaman legal masih memuat font pihak ketiga: " + file);
  check(!content.includes("favicon-32.png") && !content.includes("favicon-180.png"),
    "Halaman legal masih merujuk ikon yang tidak tersedia: " + file);
}
check(!read("public/site.css").includes("Poppins"), "Legacy legal CSS belum memakai system font stack.");
check(fs.existsSync("public/logo-horizontal.png"), "Logo halaman legal belum tersedia di folder publik.");
check(fs.existsSync("public/assets/logo-horizontal-transparan.png"), "Logo horizontal resmi Seiton belum tersedia di folder publik.");
check(read("public/_redirects").includes("/tentang/ /cerita/ 301"), "URL Tentang lama belum diarahkan ke halaman Cerita.");

const homePage = read("src/pages/index.astro");
const interactiveHome = read("src/components/InteractiveHome.astro");
const homeStyles = read("src/styles/home-interactive.css");
const servicesPage = read("src/pages/layanan/index.astro");
const examplesPage = read("src/pages/contoh/index.astro");
const uiStyles = read("src/styles/site.css");
const pageStyles = read("src/styles/pages.css");
const siteUrls = read("src/utils/site-urls.js");
check(homePage.includes('import InteractiveHome from "../components/InteractiveHome.astro";') &&
  homePage.includes('import "../styles/home-interactive.css";') && homePage.includes("<InteractiveHome />"),
  "Beranda harus memakai komponen pengalaman interaktif Seiton dan stylesheet khusus.");
check(interactiveHome.includes('id="beranda"') && interactiveHome.includes('id="definisi"') &&
  interactiveHome.includes('id="simulasi"') && interactiveHome.includes('id="perbandingan"') &&
  interactiveHome.includes('id="layanan"') && interactiveHome.includes('id="cara-kerja"') &&
  interactiveHome.includes('id="anatomi"') && interactiveHome.includes('id="manfaat"') &&
  interactiveHome.includes('id="konsultasi"'),
  "Sembilan bagian utama migrasi homepage belum lengkap.");
check(interactiveHome.includes("data-module-choice") && interactiveHome.includes("data-kinetic-trigger") && !interactiveHome.includes('aria-label="Ganti contoh modul layanan"') &&
  interactiveHome.includes("data-comparison-mode") && interactiveHome.includes("data-process-slider") &&
  interactiveHome.includes("data-blueprint-node") && interactiveHome.includes("data-blueprint-title-output") && interactiveHome.includes("data-blueprint-detail-output") && interactiveHome.includes("data-benefit-toggle"),
  "Kontrol interaktif referensi belum terhubung pada komponen homepage.");
check(interactiveHome.includes('site.contacts.find((contact) => contact.label === "WhatsApp")') &&
  interactiveHome.includes('data-wa-number={whatsappNumber}') &&
  !interactiveHome.includes("6285156553652"),
  "Generator WhatsApp harus menggunakan kontak resmi dari site.json, bukan nomor contoh.");
check(interactiveHome.includes('id="ih-send-whatsapp"') &&
  interactiveHome.includes('target="_blank" rel="noopener noreferrer"') &&
  interactiveHome.includes("navigator.clipboard.writeText"),
  "Generator konsultasi harus menyediakan tautan WhatsApp aman serta opsi salin draft.");
check(!interactiveHome.includes('class="ih-share-icon">S.</span>') && !interactiveHome.includes('class="ih-share-icon">LINK</span></div>'),
  "Placeholder logo tidak boleh dipakai pada tampilan Seiton.");
check(!interactiveHome.includes("setInterval(") && !interactiveHome.includes("Math.random()"),
  "Homepage tidak boleh menampilkan status/progres dekoratif yang berubah secara acak.");
check(homeStyles.includes(".ih-module-card") && homeStyles.includes(".ih-sim-dock") &&
  homeStyles.includes("@media(prefers-reduced-motion:reduce)"),
  "Stylesheet homepage harus menangani komponen interaktif dan reduced motion.");
check(servicesPage.includes("service-directory-grid"), "Daftar layanan belum memakai grid katalog yang seimbang.");
check(examplesPage.includes("demo-grid") && (examplesPage.match(/<article class="card">/g) || []).length === 6, "Halaman contoh harus menampilkan enam kartu demo dalam grid.");
check(!examplesPage.includes('href="/tentang/"'), "Tautan internal masih mengarah ke halaman Tentang lama.");
check(examplesPage.includes('href="/cerita/"'), "Halaman contoh belum mengarah ke Cerita Seiton.");
check(uiStyles.includes("--font-ui") && uiStyles.includes("font-family:var(--font-ui)"), "Sistem font utama belum didefinisikan secara konsisten.");
check(uiStyles.includes(":focus-visible") && homeStyles.includes(":focus-visible"), "Indikator fokus keyboard belum tersedia.");
check(interactiveHome.includes('role="tablist"') && interactiveHome.includes("activateSimulation") &&
  interactiveHome.includes('event.key === "Home"') && interactiveHome.includes('event.key === "End"'),
  "Interaksi tab simulasi harus mendukung keyboard.");
const tabIds = [...interactiveHome.matchAll(/data-sim-tab="([^"]+)"/g)].map((match) => match[1]);
const panelIds = [...interactiveHome.matchAll(/data-sim-panel="([^"]+)"/g)].map((match) => match[1]);
check(tabIds.length === 5 && [...tabIds].sort().join(",") === [...panelIds].sort().join(","),
  "Setiap tab simulasi harus memiliki satu panel yang sesuai.");
check(uiStyles.includes("font-size:16px"), "Ukuran teks dasar belum memenuhi ukuran baca yang nyaman.");
check(uiStyles.includes(".service-grid{grid-template-columns:repeat(4"), "Grid layanan unggulan desktop belum memiliki empat kolom.");
check(uiStyles.includes(".service-directory-grid{grid-template-columns:repeat(2"), "Grid daftar layanan belum memakai dua kolom.");
check(pageStyles.includes(".demo-notice{"), "Keterangan demonstrasi belum dipisahkan dari grid demo.");


const pricing = read("src/pages/harga/index.astro");
check(read("src/utils/pricing.js").includes("https://admin.seiton.biz.id/api/pricing") &&
  pricing.includes("fetch(pricingUrl,") && read("src/pages/layanan/[slug].astro").includes("fetch(pricingUrl,"),
  "Harga dan detail layanan harus memakai sumber harga resmi yang sama.");
check(pricing.includes("data-contact={whatsapp.url}") && !pricing.includes("6288809294868"),
  "Kartu harga harus memakai kontak WhatsApp dari site.json.");
check(pricing.includes("angka cadangan") && pricing.includes("tidak menampilkan angka"), "Halaman harga harus menghindari angka fallback.");
check(pricing.includes("Sistem Bot UMKM dan Paket Combo"), "Penawaran layanan lanjutan belum ada.");

const detail = read("src/pages/layanan/[slug].astro");
check(detail.includes('"/bot-umkm/"'), "Halaman Sistem Bot belum memiliki tautan demo sendiri.");
check(detail.includes('"/paket-combo/"'), "Halaman Paket Combo belum memiliki tautan demo sendiri.");
check(read("src/demo/pages/bot-umkm/index.astro").includes("noindex={true}"), "Demo bot belum noindex.");
for (const file of [
  "src/demo/pages/menu-qr/index.astro",
  "src/demo/pages/katalog-whatsapp/index.astro",
  "src/demo/pages/website-katalog/index.astro",
  "src/demo/pages/website-katalog/katalog/index.astro",
  "src/demo/pages/bot-umkm/index.astro"
]) {
  const content = read(file);
  check(content.includes("srcset={image.srcset}") && content.includes('decoding="async"') && content.includes("sizes="),
    "Gambar produk belum memakai responsive srcset, sizes, dan async decoding: " + file);
}
check(read("src/demo/pages/paket-combo/index.astro").includes("noindex={true}"), "Demo Combo belum noindex.");
check(read("public/_headers").includes("https://demo.seiton.biz.id/*"), "Header noindex untuk domain demo belum tersedia.");
const baseLayout = read("src/layouts/Base.astro");
check(baseLayout.includes('property="og:locale" content="id_ID"') &&
  baseLayout.includes('property="og:image:width" content="1200"') &&
  baseLayout.includes('property="og:image:height" content="630"'),
  "Open Graph harus menyatakan locale Indonesia dan dimensi gambar sosial yang benar.");
check(baseLayout.includes('name="twitter:card" content="summary_large_image"') &&
  baseLayout.includes('name="twitter:image"') && baseLayout.includes('name="twitter:description"'),
  "Twitter Cards harus memiliki card, image, dan description.");
check(baseLayout.includes('type="application/ld+json"') &&
  baseLayout.includes('"@context": "https://schema.org"') &&
  baseLayout.includes('"@type": "Organization"') &&
  baseLayout.includes('"@type": "WebSite"') &&
  baseLayout.includes('"@type": "WebPage"'),
  "Halaman utama harus menampilkan structured data Organization, WebSite, dan WebPage.");
check(baseLayout.includes('site.contacts.find') && baseLayout.includes('site.contacts.filter'),
  "Structured data organisasi harus mengambil kontak dan profil resmi dari site.json.");
const serviceDetailPage = read("src/pages/layanan/[slug].astro");
check(serviceDetailPage.includes('"@type": "Service"') &&
  serviceDetailPage.includes("structuredData=") &&
  serviceDetailPage.includes('"@id": "https://seiton.biz.id/#organization"') &&
  serviceDetailPage.includes("areaServed:"),
  "Halaman detail layanan harus memuat schema Service yang terhubung ke Organization Seiton.id.");
check(baseLayout.includes("!demoSite") && baseLayout.includes("structuredData"),
  "Structured data organisasi tidak boleh dipasang pada demo usaha fiktif.");
const analyticsConsent = read("public/analytics-consent.js");
check(baseLayout.includes('src="/analytics-consent.js"') && baseLayout.includes("!demoSite"),
  "Main layout harus memuat pengelola persetujuan Analytics dan mengecualikan demo.");
check(!baseLayout.includes("googletagmanager.com/gtm.js"), "GTM tidak boleh dimuat langsung sebelum persetujuan.");
check(analyticsConsent.includes("GTM-K3LKMTF3") && analyticsConsent.includes("seiton.biz.id") &&
  analyticsConsent.includes("analytics_storage") && analyticsConsent.includes('"denied"'),
  "Kontrol GTM produksi dan status consent default denied harus tersedia.");
check(privacy.includes("Google Analytics 4") && privacy.includes("G-9Z02GKBZQX") &&
  privacy.includes("14 bulan") && privacy.includes("persetujuan eksplisit"),
  "Kebijakan Privasi harus mengidentifikasi GA4, retensi, dan persetujuan.");
check(terms.includes("/analytics-consent.js") && privacy.includes("/analytics-consent.js"),
  "Halaman legal harus memuat pengelola persetujuan Analytics.");

check(/noindex\s*\|\|\s*isPreviewBuild\s*\?\s*["\x27]noindex, nofollow["\x27]/.test(baseLayout), "Layout belum merender metadata noindex otomatis pada preview.");


check(siteUrls.includes('process.env.CF_PAGES_BRANCH !== "main"'), "Pemilihan URL preview harus mengikuti branch Cloudflare Pages.");
check(siteUrls.includes("previewBranch") && siteUrls.includes("replace(/[^a-z0-9-]+/g, \"-\")") && siteUrls.includes(".seiton-main-preview.pages.dev") && siteUrls.includes(".seiton-demo-preview.pages.dev"), "Alias preview kedua project harus mengikuti nama branch yang sedang dibangun.");
check(read("src/components/Header.astro").includes("siteUrls.main"), "Header demo harus menggunakan URL utama sesuai environment.");
check(read("src/components/Footer.astro").includes("siteUrls.main"), "Footer demo harus menggunakan URL utama sesuai environment.");
check(read("src/pages/contoh/index.astro").includes("siteUrls.demo"), "Kartu demo harus menggunakan URL demo sesuai environment.");
check(detail.includes("siteUrls.demo"), "Tautan demo pada detail layanan harus menggunakan URL sesuai environment.");
check(read("src/demo/pages/paket-combo/index.astro").includes("siteUrls.main"), "CTA Paket Combo harus menggunakan URL utama sesuai environment.");
check(baseLayout.includes("isPreviewBuild") && baseLayout.includes("noindex, nofollow"), "Preview harus diberi metadata noindex secara otomatis.");
const consultationLink = interactiveHome.match(/<a class="ih-button ih-button-whatsapp" id="ih-send-whatsapp"[^>]*>/)?.[0] || "";
check(consultationLink.includes("href={whatsappUrl}") &&
  consultationLink.includes('target="_blank" rel="noopener noreferrer"'),
  "CTA konsultasi harus membuka nomor WhatsApp resmi melalui tautan aman.");
check((consultationLink.match(/target="_blank"/g) || []).length === 1 &&
  (consultationLink.match(/rel="noopener noreferrer"/g) || []).length === 1,
  "CTA konsultasi tidak boleh memiliki atribut tab baru atau rel ganda.");
check(pricing.includes("new AbortController()") && pricing.includes("clearTimeout(timeoutId)") && pricing.includes("grid.replaceChildren()"), "Loader harga harus memiliki timeout dan mengganti kartu secara atomik.");
check(fs.existsSync("scripts/test-customer-journey.mjs"), "Pengujian perjalanan pelanggan belum tersedia.");
check(json("package.json").scripts["test:journey"] === "node scripts/test-customer-journey.mjs", "Perintah test:journey belum terdaftar.");


for (const legalPath of ["public/ketentuan/index.html", "public/privasi/index.html"]) {
  const legalHtml = read(legalPath);
  check(!legalHtml.includes('href="/portofolio/"'), "Navigasi legal masih mengarah ke rute Portofolio yang tidak tersedia: " + legalPath);
  check(!legalHtml.includes('href="/tentang/"'), "Navigasi legal masih memakai menu Tentang lama: " + legalPath);
  check(legalHtml.includes('href="/contoh/">Contoh</a>') && legalHtml.includes('href="/cerita/">Cerita</a>'), "Navigasi legal belum mengikuti menu Contoh dan Cerita: " + legalPath);
  check(legalHtml.includes('href="/kontak/" class="button button-orange nav-cta">Konsultasi</a>'), "CTA Konsultasi halaman legal harus menuju halaman Kontak seperti halaman lain: " + legalPath);
}

check(fs.existsSync("scripts/finalize-preview.mjs"), "Langkah pengamanan indeks preview belum tersedia.");
check(json("package.json").scripts["build:site"].includes("finalize-preview.mjs dist") && json("package.json").scripts["build:demo"].includes("finalize-preview.mjs dist-demo"), "Kedua target build harus menjalankan pengamanan indeks preview.");

if (errors.length) {
  console.error("Source integrity check failed:");
  for (const error of errors) console.error(" - " + error);
  process.exit(1);
}

console.log("Source integrity check passed: services, contacts, dataset, demo image mappings, asset upload guide, sitemap, legal text, pricing source, and demo indexing.");
