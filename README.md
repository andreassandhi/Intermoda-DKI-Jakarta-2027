# Integrasi Intermoda DKI Jakarta 2027

Game edukasi tarif integrasi angkutan umum Jakarta yang berlaku 2 Januari 2027. **Bukan aplikasi resmi Pemprov DKI.**

Buka `index.html` di browser. Daftar rute, nomor rute, dan titik henti per daerah: `daftar-halte-transum-jakarta.xlsx`.

## Data dan status verifikasi (27 Desember 2026)
| Data | Sumber | Status |
|---|---|---|
| Halte dan jadwal bus | GTFS PT Transjakarta (CC BY 4.0), feed 30 Okt 2026, lewat olahan [fikrizki/tije-live-tracker](https://github.com/fikrizki/tije-live-tracker) | Kode rute dicocokkan ke situs resmi. Royaltrans, rusun, dan bus wisata dari GTFS resmi feed 20 Nov 2026 (`src/tambahan.py`); jarak antar-bus 10C dan JAK110B serta sebagian titik JAK110B adalah perkiraan. Urutan halte belum diverifikasi |
| Nomor dan nama rute | [transjakarta.co.id/rute](https://transjakarta.co.id/rute) | Sesuai situs |
| Stasiun LRT Jakarta | [lrtjakarta.co.id](https://www.lrtjakarta.co.id) | Nama dan urutan sesuai; titik dan lintasan dari OpenStreetMap, waktu perkiraan |
| Stasiun MRT Jakarta | Disusun manual | **Belum diverifikasi** |
| Daerah halte | Batas wilayah © kontributor OpenStreetMap (ODbL) | Dihitung dari koordinat |
| Tarif baru | Infografik haijakarta.id dan pemberitaan | Teks Pergub 31/2026 belum diperiksa |

## LRT Jabodebek
Stasiun dan lintasan lin Cibubur dan Bekasi dari relasi OpenStreetMap (ODbL), dibuat dengan `src/lrtjabodebek.py`; waktu tempuh perkiraan. Tarif Rp5.000 + Rp700/km dari rilis Kementerian Perhubungan (KM 67/2023), termasuk jarak resmi 10 pasangan stasiun (`JBD_KM` di `src/engine.js`). Batas maksimal Rp20.000 pada jam sibuk hari kerja (06.00-08.59, 16.00-19.59) dan Rp10.000 selain itu; jamnya dari indonesiabaik.id dan detikFinance (Maret 2026). Dibayar terpisah dari tarif integrasi DKI.

## Stasiun rel di peta
Titik stasiun KRL, KA Bandara, dan LRT memakai node stasiun OpenStreetMap (`src/stasiun.py`, sudah dijalankan sekali). Ketuk titik untuk melihat semua lin yang berhenti, arah, jam, stasiun berikutnya, dan angkutan dekatnya (`rincianStn()`); stasiun dengan beberapa lin bergaris hitam. Warna lin ada di `LIN`.

## KRL Commuter Line
Stasiun dan lintasan lin Bogor, Cikarang, Rangkasbitung, Tangerang, dan Tanjung Priok dari relasi OpenStreetMap (`src/krl.py`); waktu tempuh perkiraan. KA Bandara Soekarno-Hatta (`src/bandara.py`) hanya ditawarkan untuk perjalanan ke/dari bandara; tarif ketujuh stasiun dicek 27 Desember 2026 di airport-train.kci.id (Bogor dan Depok Baru masih harga promo). Rumus tarif KRL: Kemenhub PM 21/2020 (sudah diganti) dan pernyataan Kemenhub Juni 2026 bahwa tarif tidak naik; tabel per stasiun KAI Commuter belum bisa dibuka.

## Jam operasi
Tiap jalur di `data.json` punya kolom `j` (hari, jam mulai, jam selesai, jarak antar-kendaraan), dibuat `src/jadwal.py`. Bus: `frequencies.txt` GTFS lewat tije-live-tracker; satu angka jarak per pola. Jam macet, libur nasional, dan perpanjangan jam malam Tahun Baru dihitung di `src/engine.js` (`macet`, `hariLayanan`, `tambahanMalam`): hari kerja 06.00–08.00 dan 17.00–20.00 semua bus 2 kali lebih lama, kereta tetap. Kereta: diketik di `src/jadwal.py` dari pemberitaan; yang bertanda `~` di sana perkiraan sendiri. Waktu tunggu = setengah jarak antar-kendaraan, paling lama 60 menit. Belum ada: pola khusus subuh/malam yang urutan haltenya berbeda, libur nasional, dan perpanjangan jam malam Tahun Baru.

## Integrasi atau tidak
Termasuk: Mikrotrans, TransJakarta, Transjabodetabek, MRT, LRT Jakarta. Di luar (bayar terpisah): LRT Jabodebek (asumsi), KRL, dan KA Bandara.

## Iklan self-service & masukan
Halaman **Iklan**: etalase kotak berhalaman menggantikan peta (jumlah kotak mengikuti ukuran layar), urut abjad dengan diskon aktif di depan, saringan kategori, trayek (berhenti dalam 800 m dari toko), kota, dan kecamatan. "Rute ke sini" memunculkan peta dengan angkutan menuju toko. Form pasang iklan di kanan (di bawah pada layar sempit). Iklan langsung tayang setelah pemasang menyetujui Syarat dan Ketentuan (`BAB.syarat`); pemilik game menurunkannya lewat Google Sheet. Halaman **Masukan** menggantikan peta. Di tab Iklan, Masukan, Aturan, dan Promo, pencarian rute dan voucher disembunyikan (kelas `sendiri`); "Rute ke sini" memunculkannya kembali bersama peta.

- Iklan dibuka satu per satu di jendela tersendiri; harus ditutup sebelum membuka yang lain.
- Gambar: JPG/PNG/WebP, maksimal 15 MB, minimal 400×300. Otomatis menjadi 800×600 (4:3) di perangkat pemasang: rasio yang mirip dipotong tipis, yang lain ditampilkan utuh di atas latar buram. Disimpan di lembar `gambar`.
- Link hanya diterima dari `shopee.co.id`, `shope.ee`, dan `shp.ee`.
- Daftar kategori ada di `src/page.html` dan `src/server.gs`; keduanya harus sama (diperiksa `src/test-server.js`).

**Agar terlihat oleh semua pemain:** pasang `src/server.gs` di Google Sheet Anda (petunjuk di kepala file), isi URL `/exec` ke `server` di `src/kontak.json`, lalu `python3 src/assemble.py`. Tanpa itu iklan hanya tersimpan di perangkat pembuatnya.

Pengaman: kolom `status` (`Tayang otomatis` dan `Layak tayang` tampil, lainnya tidak), batas panjang, daftar kata terlarang, maksimal 30 iklan baru per jam, tayang 30 hari, tombol Laporkan. Daftar kata mudah diakali, jadi baca iklan baru secara berkala, dan periksa sheet `lapor` secara berkala; ubah status ke `Tidak layak` untuk menurunkan iklan.

## Aturan, Promo, Rute & Halte
Aturan (cara bermain, tarif, pasang iklan, sumber data, hak cipta & tanggal pembuatan) dan Promo (tarif Rp1 serta acara, sale mal, jalan ditutup, dan jam angkutan akhir tahun dari `src/info.json`; tiap butir punya tautan sumber dan hilang sendiri setelah tanggal `sampai`; `r` = rencana / tahun lalu; tanpa iklan toko) tampil di tengah menggantikan peta; di bawahnya ada berita terbaru yang dicari `perbaruiInfo` di `src/server.gs` tiap 6 jam (hanya judul, sumber, tanggal, dan tautan; isi berita tidak disalin); isinya di `BAB` dan `promo()` dalam `src/page.html`. Tanggal "Terakhir diperbarui" diisi `assemble.py`. Tab Rute & Halte (`jelajah()`) ada di samping: satu kotak cari untuk rute dan halte; ketuk halte untuk melihat lokasinya, ketuk rute untuk melihat lintasannya. Logo kendaraan menyaring daftar sekaligus jaringan di peta; tidak ada saringan di atas peta.

## Progres pemain
Level, hari main (libur sehari tidak memutus), tantangan harian (sama untuk semua pemain, dari tanggal WIB), koleksi rute, dan lencana: `PG`, `LEVEL`, `LENCANA`, `MISI` di `src/page.html`. Hanya di localStorage `intermoda-progres`.

## Berjalan tanpa dijaga
Iklan tayang otomatis dan hilang setelah 30 hari. Info/promo bisa dikirim warga (`kirimInfo` di `src/server.gs`): tautan media/situs resmi (`TEPERCAYA`) langsung tampil, lainnya menunggu; hilang setelah tanggal berakhir. Tiap kiriman memicu email dengan tautan `#kurasi=` untuk menayangkan atau menurunkan. Tiga laporan menurunkan sementara iklan yang belum diperiksa. Pilihan tanggal mengikuti hari ini. Pengunjung dihitung di sheet `kunjungan` (hanya jumlah). Rute, jadwal, dan tarif TIDAK memperbarui diri: perlu data baru dan rilis ulang.

## Peta
Leaflet 1.9.4 (BSD-2-Clause, `src/vendor`), ubin peta dan garis batas © kontributor OpenStreetMap. Garis bus mengikuti GTFS shapes; garis MRT hanya menghubungkan titik stasiun (perkiraan).

## Slot iklan UMKM
Di akhir perjalanan ada 3 bendera sepanjang rute. Isinya diatur di `src/iklan.json` (`daerah` dan `rute` menentukan kapan muncul), lalu `python3 src/assemble.py`. Semua data saat ini **contoh fiktif**.

Voucher hanya berupa status "aktif" dengan hitung mundur (`jam` di `iklan.json`, bawaan 24), disimpan di HP pemain (beserta rute tempat didapat dan `alamat` toko dari `iklan.json`), ditunjukkan ke kasir, dan divalidasi oleh pemasang iklan (tanpa server).

## Wilayah halte
Kecamatan: batas BPS (2020) via HDX, CC BY 3.0 IGO, dari paket `@nusawilayah/geo-data`. Kelurahan: titik pusat terdekat dari paket `geografis` (MIT), jadi **perkiraan**. Dibuat ulang dengan `src/wilayah.py`.

## Asumsi simulasi
MRT/LRT tanpa ganti moda memakai tarif normal; tarif MRT diperkirakan dari jarak; TransJakarta lalu Transjabodetabek menjadi Rp10.000; tarif jam pagi dan golongan gratis belum dihitung.

## Pengembangan
- Ubah tampilan (`src/page.html`) atau aturan tarif (`src/engine.js`), lalu `python3 src/assemble.py`.
- Tes tarif dan rute: `node src/test.js`.
- Simulasi kendaraan (tab Rute & Halte): `armada()` di `src/engine.js` menghitung kendaraan yang sedang berjalan dari jadwal; `mulaiArmada()` di `src/page.html` menggerakkannya (1 detik = 1 menit, sekitar 16 ikon per rute). Bukan GPS: belum ditemukan data posisi yang terbuka untuk umum.
- Tantangan level: daftar `TAHAP` di `src/engine.js`. Satu level terbuka per hari setelah 3 tantangan hari itu selesai dan level sebelumnya berhasil (`bukaLevel` di `src/page.html`). Tes memastikan setiap target bisa dicapai.
- Keamanan: `assemble.py` memasang Content-Security-Policy dengan sidik tiap skrip. Mengubah `index.html` langsung akan membuat permainan tidak berjalan; selalu ubah `src/` lalu rakit ulang. Alamat server atau gambar baru harus ditambahkan di `assemble.py`.
- `extract.py`, `build.py`, `region.py`, `official.py`, `shapes.py` mencatat cara data dibuat. Skrip ini butuh unduhan mentah yang tidak disertakan dan path-nya perlu disesuaikan.

## Kartu, cashback, dan Transbandara

Cashback terkumpul di `PG.cb` setiap sampai tujuan; pencairan butuh kartu aktif (`PG.kartu`) dan minimal Rp10.000 (pernyataan JakLingko, detikcom 27 Desember 2026). Transjabodetabek yang naik dan turun di halte BRT dihitung Rp5.000. Transbandara (SH2) di luar integrasi, Rp15.000 (Kepgub 685/2026). Asumsi: SH1 dihitung Transjabodetabek; Transbandara tidak ikut promo Rp1.
