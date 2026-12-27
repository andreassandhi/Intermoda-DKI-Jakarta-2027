# Panduan memasang server iklan & masukan (sekali saja, di komputer)

## Pasang
1. Buka Google Sheet **"Iklan & Masukan - Intermoda DKI 2027"** (atau buat Sheet baru).
2. Menu **Ekstensi → Apps Script**. Hapus isi editor, tempel seluruh isi `src/server.gs`, simpan.
3. Di daftar fungsi pilih **siapkan**, klik **Run**, lalu izinkan akses. Google akan memperingatkan "aplikasi belum diverifikasi" karena skrip ini milik Anda sendiri: **Advanced → Go to … (unsafe)**. Lanjutkan hanya jika isi editor memang skrip dari repo ini.
4. **Deploy → New deployment → Web app**. Execute as: **Me**. Who has access: **Anyone**. Salin URL yang berakhiran `/exec`.
5. Buka URL itu di jendela penyamaran. Harus muncul `{"ads":[]}`.
6. Pasang URL itu di `server` pada `src/kontak.json`, lalu jalankan `python3 src/assemble.py` dan unggah.

## Uji (dari HP)
- [ ] Pasang satu iklan uji; muncul di sheet `iklan` dengan status `Tayang otomatis`, dan langsung terlihat di perangkat lain.
- [ ] Pilih status `Tidak layak`; muat ulang; iklan hilang.
- [ ] Kirim satu masukan; muncul di sheet `masukan`.
- [ ] Tombol Laporkan; muncul di sheet `lapor`.

## Kurasi lewat email
Setiap iklan baru, info kiriman warga, dan laporan pertama mengirim email (paling banyak 30 per hari). Buka tautannya, lalu pilih **Tayangkan** atau **Turunkan**. Jangan teruskan email itu: tautannya bisa dipakai siapa pun. Bila tidak dibuka, iklan tetap tayang 30 hari; info dengan tautan yang tidak dikenal tetap menunggu.

## Kurasi di laptop
Klik dua kali `Buka-Kurasi.cmd` (butuh Node.js), lalu halaman http://127.0.0.1:8790 terbuka. Isinya nama pemain, iklan, masukan, balasan, info, dan jumlah laporan, langsung dari Google Sheet. Tutup jendela hitamnya bila selesai.
- **Setujui** = sudah diperiksa. **Turunkan** / **Sembunyikan** = tidak tampil di game; barisnya tetap ada di sheet.
- **Blokir** nama = pemiliknya tidak bisa menulis lagi dan semua masukannya disembunyikan. **Lepas nama** = nama bisa dipakai orang lain.
- Tab **Iklan** memuat iklan pengguna, afiliasi Shopee, dan iklan contoh; semuanya bisa disembunyikan atau diubah (**Edit**). Perubahan iklan contoh disimpan di sheet `contoh`; hapus barisnya untuk mengembalikan isi asli dari `src/iklan.json`.
- Kuncinya di `.intermoda-kurasi/kunci.txt` dalam folder pengguna Windows. Jangan dibagikan atau dimasukkan ke repo. Di laptop baru: salin berkas itu. Bila bocor: hapus, jalankan `node kurasi/server.mjs --sidik`, ganti `KELOLA` di `src/server.gs` dengan hasilnya, lalu pasang ulang skripnya.

## Ringkasan harian
Email ringkasan dikirim sekitar pukul 07.00 (zona waktu proyek Apps Script) bila ada iklan yang belum diperiksa, laporan, atau masukan baru. Di sheet `iklan`, kolom `status`: **Tayang otomatis** = iklan baru, sudah tampil tetapi belum Anda periksa; **Layak tayang** = sudah diperiksa dan tampil; **Tidak layak** atau **Menunggu** = tidak tampil. Klik tautan di kolom `pratinjau` untuk melihat iklan dan gambarnya persis seperti di game (jangan sebarkan tautan ini; isinya kode rahasia iklan). Periksa juga gambar dan link Shopee. Yang harus diturunkan: penipuan, judi, pinjaman ilegal, konten dewasa, nomor atau alamat milik orang lain. Ragu berarti `Tidak layak`.

## Tautan afiliasi Shopee milik pengelola (sheet `referal`)
Satu baris = satu produk. Wajib: `link` (tautan afiliasi, misalnya https://s.shopee.co.id/…) dan `produk`. Boleh kosong: `harga`, `toko`, `kategori` (sama dengan kategori iklan), `kota`, `gambar`, `status` (`Sembunyi` = tidak tampil).
- `kota`: bila termasuk Jabodetabek, titik ditempatkan di kota itu; selain itu titiknya acak di Jakarta. Pemain diberi tahu bahwa titiknya bukan alamat toko.
- `gambar`: klik kanan foto produk di Shopee > Salin alamat gambar (https://down-id.img.susercontent.com/file/…). Ukurannya diseragamkan otomatis menjadi 800x600. Shopee menolak pembacaan halaman produk secara otomatis, jadi alamat gambar harus diisi, atau diambil dari Shopee Affiliate Open API bila sudah punya akses.
- Iklan ini ditandai "Tautan afiliasi" dan tidak memberi voucher diskon.

## Berita otomatis (halaman Promo)
Setiap 6 jam `perbaruiInfo` membaca RSS resmi media (detikNews, CNN Indonesia, Antara, Media Indonesia, Medcom, Republika), menyaring yang tentang Jakarta (acara, jalan, angkutan, belanja, wisata), lalu mengisi sheet `info`. Baris yang tanggal `sampai`-nya sudah lewat dihapus otomatis.
- Menyembunyikan berita: ubah `status` menjadi `Sembunyi` (jangan hapus barisnya, nanti diambil lagi).
- Menambah sendiri: isi `jenis` (acara/jalan/angkutan/belanja/wisata), `judul`, `sampai`, `url` (https), `sumber`, dan `status` `Tayang`.
- Memperbarui sekarang juga: jalankan fungsi `perbaruiInfo` di Apps Script.
- Saringannya memakai kata kunci, jadi sesekali ada berita yang kurang pas. Tanggal `sampai` ditebak dari judul; bila tidak ada tanggal, dipakai beberapa hari sejak terbit.

## Jika skrip diubah
Jalankan `node src/test-server.js`, tempel isi baru ke Apps Script, simpan, jalankan `siapkan` sekali lagi (memperbarui judul kolom), lalu **Deploy → Manage deployments → Edit → Version: New version**, supaya URL tetap sama. Jangan membuat deployment baru.

## Sebelum disebarkan ke publik
- [ ] Cek ke sumber resmi: tarif KA Bandara, KRL, LRT Jabodebek, dan status integrasi LRT Jabodebek.
- [ ] Putuskan apakah 7 iklan contoh (`src/iklan.json`) dipertahankan; isinya fiktif.
