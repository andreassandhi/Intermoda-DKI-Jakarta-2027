# Panduan memasang server iklan & masukan (sekali saja, di komputer)

## Pasang
1. Buka Google Sheet **"Iklan & Masukan - Intermoda DKI 2027"** (atau buat Sheet baru).
2. Menu **Ekstensi → Apps Script**. Hapus isi editor, tempel seluruh isi `src/server.gs`, simpan.
3. Di daftar fungsi pilih **siapkan**, klik **Run**, lalu izinkan akses. Google akan memperingatkan "aplikasi belum diverifikasi" karena skrip ini milik Anda sendiri: **Advanced → Go to … (unsafe)**. Lanjutkan hanya jika isi editor memang skrip dari repo ini.
4. **Deploy → New deployment → Web app**. Execute as: **Me**. Who has access: **Anyone**. Salin URL yang berakhiran `/exec`.
5. Buka URL itu di jendela penyamaran. Harus muncul `{"ads":[]}`.
6. Pasang URL itu di `server` pada `src/kontak.json`, lalu jalankan `python3 src/assemble.py` dan unggah.

## Uji (dari HP)
- [ ] Pasang satu iklan uji; muncul di sheet `iklan` dengan status `Menunggu`, dan belum terlihat di perangkat lain.
- [ ] Pilih status `Layak tayang`; buka game di perangkat lain; iklan uji terlihat di peta.
- [ ] Pilih status `Tidak layak`; muat ulang; iklan hilang.
- [ ] Kirim satu masukan; muncul di sheet `masukan`.
- [ ] Tombol Laporkan; muncul di sheet `lapor`.

## Kurasi harian
Email ringkasan dikirim sekitar pukul 07.00 (zona waktu proyek Apps Script) bila ada iklan menunggu, laporan, atau masukan baru. Di sheet `iklan`, kolom `status`: **Layak tayang** = tampil untuk semua pemain, **Tidak layak** = tidak tampil. Iklan `Menunggu` tidak pernah tampil. Klik tautan di kolom `pratinjau` untuk melihat iklan dan gambarnya persis seperti di game (jangan sebarkan tautan ini; isinya kode rahasia iklan). Periksa juga gambar dan link Shopee. Yang harus ditolak: penipuan, judi, pinjaman ilegal, konten dewasa, nomor atau alamat milik orang lain. Ragu berarti `Tidak layak`.

## Jika skrip diubah
Jalankan `node src/test-server.js`, tempel isi baru ke Apps Script, simpan, jalankan `siapkan` sekali lagi (memperbarui judul kolom), lalu **Deploy → Manage deployments → Edit → Version: New version**, supaya URL tetap sama. Jangan membuat deployment baru.

## Sebelum disebarkan ke publik
- [ ] Cek ke sumber resmi: tarif KA Bandara, KRL, LRT Jabodebek, dan status integrasi LRT Jabodebek.
- [ ] Putuskan apakah 7 iklan contoh (`src/iklan.json`) dipertahankan; isinya fiktif.
