# Proyek Kelompok

Repositori ini berisi proyek kelompok yang dikerjakan secara kolaboratif menggunakan GitHub (branch dan Pull Request). Berikut adalah daftar anggota tim beserta kontribusi masing-masing.

## Anggota Tim & Pembagian Tugas

| Nama & NIM | Akun GitHub | Fitur / Bagian Kode yang Dikerjakan | Tautan Pull Request Utama |
|------------|-------------|--------------------------------------|---------------------------|
| Amelia Dini Kusuma Ayu<br>NIM: 263140707111027 | [@diniayu130327-cmd](https://github.com/diniayu130327-cmd) | Setup repository dan struktur folder, struktur data dan variabel, menu utama, fitur Create dan validasi input, Laporan Bab I (1.1–1.5) | Belum ada |
| Anugerah Abiyatar Saputra<br>NIM: 263140707111029 | [@Abiyatar](https://github.com/Abiyatar) | Fitur Read, fitur Update, flowchart Bab II (2.1–2.2) | Belum ada |
| Zafira ata hayakana<br>NIM: 263140707111041 | [@atazafira8](https://github.com/atazafira8) | Fitur Delete, fitur Search, integrasi operator dan hitung total/diskon, README, Laporan Bab III (3.1 dan 3.3) | Belum ada |

## Identitas Proyek

- **Judul / Tema:** Kasir Kantin Kolam Renang
- **Mata Kuliah:** Pemrograman Dasar
- **Dosen Pengampu:** Salnan Ratih Asriningtias, ST., MT.
- **Kelas / Kelompok:** T1-F / 8
- **Program Studi:** Teknologi Informasi, Fakultas Vokasi, Universitas Brawijaya

## Deskripsi Proyek

**Kasir Terpadu Kolam Renang** adalah aplikasi terminal berbasis TypeScript yang menyatukan penjualan tiket masuk, penyewaan perlengkapan, dan penjualan makanan serta minuman kantin dalam satu keranjang dan satu pembayaran. Data disimpan di file `data/db.json`.

## Menu Program

| No. | Menu |
|-----|------|
| 1 | Daftar item |
| 2 | Detail item |
| 3 | Cari item |
| 4 | Tambah ke keranjang |
| 5 | Kelola keranjang |
| 6 | Checkout |
| 7 | Pengembalian sewa |
| 8 | Kelola inventaris (tambah, ubah, hapus) |
| 9 | Rekap harian |
| 0 | Keluar |

## Aturan Bisnis

- Harga tiket akhir pekan berlaku pada hari Sabtu dan Minggu.
- Hanya satu promo yang dipakai, yaitu yang terbesar: Rombongan 15% (10 tiket atau lebih), Paket Keluarga 12% (minimal 2 tiket dewasa dan 2 tiket anak), atau Member 10%.
- Total pembayaran = subtotal − diskon + deposit. Deposit bukan omzet dan dikembalikan saat barang sewa kembali.
- Lama sewa 3 jam. Denda keterlambatan Rp5.000 per jam. Barang rusak atau hilang dikenai sebesar deposit per unit. Denda tidak melebihi deposit.
- Member mendapat 1 poin untuk setiap Rp10.000 belanja setelah diskon.
- Kuota tiket diisi ulang setiap berganti hari.
