# Pemeriksaan publik setelah rilis

Pakai Node sesuai `.node-version`. Kedua perintah bisa dijalankan dari root repo tanpa memasang paket.

1. Sebelum rilis: `node --test scripts/test-smoke-public.mjs`. Fixture lokal memeriksa respons normal serta kegagalan tanpa koneksi jaringan.
2. Setelah kedua deployment selesai, atau setelah rollback: `node scripts/smoke-public.mjs`. Catat waktu UTC dari hasil, SHA yang tercatat di deployment, dan status tiap pemeriksaan. Proses berakhir dengan kode 1 jika ada kegagalan. Skrip ini tidak mengubah konfigurasi, menjalankan rollback, atau menerbitkan versi baru.

Pemeriksaan kedua melakukan **11 GET publik** pada daftar tetap, maksimal tiga bersamaan, batas 12 detik per permintaan, isi terdekompresi maksimal 512 KiB. Tidak ada cookie, pengalihan otomatis, pemindaian domain, atau percobaan ulang. Hanya URL yang ditentukan dan kode hasil yang ditampilkan, bukan isi katalog atau pesan mentah.

| Area | Yang harus terlihat |
| --- | --- |
| Beranda dan Harga | HTTP 200, HTML berisi judul utama, canonical tepat, boleh diindeks. Halaman Harga memiliki tempat untuk daftar harga. |
| API harga publik | HTTP 200, JSON, CORS untuk domain utama. Produk memiliki ID unik, nama dan status; harga aktif dan add-on berupa angka bulat rupiah nonnegatif. Nol eksplisit sah. |
| Demo | Beranda demo, katalog WhatsApp, Menu QR, website katalog, bot: HTTP 200, canonical per rute, noindex. |
| Rute legal demo | Privasi dan Ketentuan mengarah dengan HTTP 301 langsung ke halaman yang tepat pada situs utama. |
| Halaman tidak ada | Rute uji tetap harus mengembalikan HTTP 404 beserta halaman 404 demo bertanda noindex, bukan homepage. |

Jika pemeriksaan gagal, jangan menandai rilis selesai. Cocokkan dengan SHA dan status Pages/Worker yang benar. Untuk masalah domain atau jaringan, konfirmasi dari koneksi kedua. Untuk regresi aplikasi, identifikasi versi terakhir yang sehat dan ikuti prosedur persetujuan pemulihan milik pemilik. Ulangi pemeriksaan setelah koreksi.

**Batas bukti:** hasil hijau tidak mengidentifikasi SHA yang sedang tersaji, tidak menjamin harga sesuai keputusan bisnis, dan tidak menggantikan pengujian tampilan browser, transaksi, akun, pembayaran, bot produksi atau pengiriman email. Jangan mengubah nama host ke layanan internal atau menambahkan kredensial.
