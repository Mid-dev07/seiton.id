# Build website yang dapat diulang

- Gunakan versi Node.js dalam `.node-version`; GitHub Actions membaca sumber yang sama. Untuk pemasangan bersih, jalankan `npm ci`, bukan `npm install`. Simpan `package-lock.json` bersama setiap perubahan dependensi.
- Jalankan `npm run check` lalu `npm run check:build` untuk memeriksa source, membangun website utama dan demo, dan memvalidasi output keduanya.
- Playwright, Axe, dan Lighthouse dipatok di `package.json` serta lockfile. Setelah `npm ci`, jalankan `npx playwright install chromium` untuk Chromium yang sesuai. Runner GitHub juga memasang dependensi sistem Chromium.
- Build cloud: [Cloudflare Pages mendukung `.node-version`](https://developers.cloudflare.com/pages/configuration/build-image/). Sebelum publikasi, periksa log build preview kedua proyek untuk versi Node, langkah install, dan commit yang dibangun. Jika proyek sudah memakai override environment, cocokkan versi tersebut. Tidak ada konfigurasi Cloudflare atau deployment yang diubah oleh repositori ini.
