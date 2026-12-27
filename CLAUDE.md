# Catatan kerja proyek

Game edukasi tarif integrasi DKI Jakarta 2027. Satu file `index.html`, tayang lewat GitHub Pages (branch `main`, root).
Jawab pemilik proyek dalam Bahasa Indonesia.

## Alur kerja
1. Ubah sumber di `src/` (JANGAN ubah `index.html` langsung; ia hasil rakitan).
2. `python src/assemble.py` (rakit `index.html`)
3. `node src/test.js` (baris pertama harus `tarif OK`)
4. Buka `index.html` di browser, lalu commit dan push ke `main`.

## Berkas
- `src/page.html` tampilan; `src/engine.js` tarif & pencarian rute; `src/data.json` halte, jalur, wilayah
- `src/iklan.json` iklan contoh (fiktif); `src/kontak.json` URL server & saluran masukan (tampil publik)
- `kurasi/` + `Buka-Kurasi.cmd` halaman kurasi lokal (127.0.0.1:8790); kuncinya di luar repo, jangan pernah ditampilkan atau di-commit
- `src/server.gs` Google Apps Script; pasang mengikuti `PANDUAN-SERVER.md`

## Jangan jalankan sembarangan
`src/build.py` butuh data mentah yang tidak ada di repo, dan akan menimpa `data.json` (hilang: LRT Jabodebek, KRL, KA Bandara, lintasan, wilayah, jam operasi).
`tambahan.py` (Royaltrans, rusun, bus wisata, 10C, JAK110B) sudah dijalankan pada `data.json`; menjalankannya lagi akan menggandakan rute.
`jadwal.py` aman dijalankan ulang (hanya mengisi kolom `j`), tetapi butuh unduhan `routes-index.js` dan folder `routes` dari tije-live-tracker.
`lrtjabodebek.py`, `krl.py`, `bandara.py`, `region.py`, `wilayah.py` juga butuh unduhan batas wilayah; hanya untuk menambah data.

## Belum selesai
- [x] Server iklan & masukan terpasang (27 Des 2026), iklan langsung tayang (keputusan pemilik 27 Des 2026), disaring belakangan lewat kolom `status`. Bila `src/server.gs` diubah: `node src/test-server.js`, tempel ke Apps Script, lalu Manage deployments > New version supaya URL tetap.
- [ ] Verifikasi ke sumber resmi: tarif KA Bandara, KRL, LRT Jabodebek; status integrasi LRT Jabodebek; stasiun MRT.
- [ ] Waktu tempuh kereta dan kelurahan masih perkiraan.
