// BAGIAN 3 (Anggota 3, branch feat/sewa-laporan): Pengembalian Sewa, Laporan, Program Utama
// File ini yang dijalankan (berisi main).

import type { Database, ItemKeranjang } from "./bagian1-inventaris";
import {
  formatRupiah,
  tanggalLokal,
  tanya,
  tanyaTeks,
  tanyaAngka,
  tanyaYaTidak,
  tutupInput,
  InputBerakhir,
  muatData,
  simpanData,
  cariItem,
  tampilkanItem,
  detailItem,
  pencarian,
  menuInventaris
} from "./bagian1-inventaris";
import { tambahKeKeranjang, menuKeranjang, checkout } from "./bagian2-transaksi";

// ===== PENGEMBALIAN SEWA =====
const DENDA_PER_JAM = 5000;

// Denda tidak melebihi deposit.
function hitungDenda(batas: Date, kembali: Date, depositPerUnit: number, rusak: number, deposit: number): number {
  const jamTerlambat = Math.max(0, Math.ceil((kembali.getTime() - batas.getTime()) / 3600000));
  return Math.min(deposit, jamTerlambat * DENDA_PER_JAM + rusak * depositPerUnit);
}

function statusWaktu(batas: Date, deposit: number): string {
  const sekarang = new Date();
  if (sekarang > batas) {
    const jam = Math.ceil((sekarang.getTime() - batas.getTime()) / 3600000);
    if (jam > 1) {
      if (jam * DENDA_PER_JAM >= deposit) {
        return "TERLAMBAT, deposit habis";
      }
      return `TERLAMBAT ${jam} jam`;
    }
    return "TERLAMBAT 1 jam";
  }
  return "dalam batas waktu";
}

async function pengembalian(db: Database): Promise<void> {
  const aktif = db.sewa.filter(s => s.status === "disewa");
  if (aktif.length === 0) {
    console.log("\nTidak ada barang yang sedang disewa.");
    return;
  }

  console.log("\n=== SEDANG DISEWA ===");
  for (const s of aktif) {
    const status = statusWaktu(new Date(s.batasKembali), s.deposit);
    console.log(`${s.id}  ${s.pembeli} - ${s.nama} x${s.jumlah} (${status})`);
  }

  const id = (await tanyaTeks("ID sewa yang dikembalikan: ")).toUpperCase();
  const sewa = aktif.find(s => s.id === id);
  if (!sewa) {
    console.log("ID sewa tidak ditemukan.");
    return;
  }

  const rusak = await tanyaAngka(`Jumlah rusak/hilang (0-${sewa.jumlah}): `, 0, sewa.jumlah);
  const sekarang = new Date();
  const denda = hitungDenda(new Date(sewa.batasKembali), sekarang, sewa.deposit / sewa.jumlah, rusak, sewa.deposit);

  console.log(`Denda            : ${formatRupiah(denda)}`);
  console.log(`Deposit kembali  : ${formatRupiah(sewa.deposit - denda)}`);
  if (!(await tanyaYaTidak("Proses pengembalian?"))) return;

  sewa.status = rusak > 0 ? "rusak" : "dikembalikan";
  sewa.denda = denda;
  sewa.tanggalKembali = tanggalLokal(sekarang);

  const item = cariItem(db, sewa.idItem);
  if (item) item.stok += sewa.jumlah - rusak;

  simpanData(db);
  console.log("Pengembalian berhasil.");
}

// ===== LAPORAN REKAP HARIAN =====
function rekapHarian(db: Database): void {
  const hariIni = tanggalLokal();
  const transaksi = db.transaksi.filter(t => t.tanggal === hariIni);

  let penjualan = 0;
  transaksi.forEach(t => { penjualan += t.subtotal - t.diskon; });

  let denda = 0;
  for (const s of db.sewa) {
    if (s.tanggalKembali === hariIni) denda += s.denda;
  }

  const depositDitahan = db.sewa
    .filter(s => s.status === "disewa")
    .reduce((total, s) => total + s.deposit, 0);

  console.log(`\n=== REKAP HARIAN ${hariIni} ===`);
  console.log(`Jumlah transaksi : ${transaksi.length}`);
  console.log(`Penjualan        : ${formatRupiah(penjualan)}`);
  console.log(`Denda            : ${formatRupiah(denda)}`);
  console.log(`Total omzet      : ${formatRupiah(penjualan + denda)}`);
  console.log(`Deposit ditahan  : ${formatRupiah(depositDitahan)} (bukan omzet)`);
  console.log("\nSisa stok:");
  for (const item of db.items) console.log(`- ${item.nama.padEnd(20)} ${item.stok}`);
}

// ===== PROGRAM UTAMA =====
async function main(): Promise<void> {
  const db = muatData();
  const keranjang: ItemKeranjang[] = [];
  let berjalan = true;

  while (berjalan) {
    console.log("\n=== KASIR KOLAM RENANG ===");
    console.log("1. Daftar item");
    console.log("2. Detail item");
    console.log("3. Cari item");
    console.log("4. Tambah ke keranjang");
    console.log("5. Kelola keranjang");
    console.log("6. Checkout");
    console.log("7. Pengembalian sewa");
    console.log("8. Kelola inventaris");
    console.log("9. Rekap harian");
    console.log("0. Keluar");

    switch (await tanya("Pilih menu (0-9): ")) {
      case "1": tampilkanItem(db); break;
      case "2": await detailItem(db); break;
      case "3": await pencarian(db); break;
      case "4": await tambahKeKeranjang(db, keranjang); break;
      case "5": await menuKeranjang(db, keranjang); break;
      case "6": await checkout(db, keranjang); break;
      case "7": await pengembalian(db); break;
      case "8": await menuInventaris(db, keranjang); break;
      case "9": rekapHarian(db); break;
      case "0":
        if (keranjang.length === 0 || await tanyaYaTidak("Keranjang belum dibayar. Yakin keluar?")) {
          berjalan = false;
        }
        break;
      default:
        console.log("Pilihan menu tidak valid.");
    }
  }

  simpanData(db);
  console.log("\nData tersimpan. Terima kasih.");
}

main()
  .catch((error: unknown) => {
    if (!(error instanceof InputBerakhir)) console.error("Terjadi kesalahan:", error);
  })
  .finally(tutupInput);
