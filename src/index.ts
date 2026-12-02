// BAGIAN 2 - SEMUA READ (Zafira Ata Hayakana, branch: feat/read-semua)
// Isi: menampilkan seluruh item per tipe, dan pencarian (kata kunci + filter tipe).
// Bergantung pada: ./validasi-read (Bagian 1).

import { DAFTAR_TIPE, validasiDatabase, validasiFilterTipe, validasiKataKunci } from "./validasi-read";
import type { DatabaseBaca, FungsiTanya, FungsiTanyaAngka, ItemBaca } from "./validasi-read";

// ===== FUNGSI BANTU (dipakai juga oleh Bagian 3) =====
export function formatRupiah(angka: number): string {
  return "Rp" + angka.toLocaleString("id-ID");
}

export function akhirPekan(waktu: Date = new Date()): boolean {
  return waktu.getDay() === 0 || waktu.getDay() === 6;
}

// Harga tiket mengikuti hari biasa atau akhir pekan.
export function hargaBerlaku(item: ItemBaca): number {
  return item.tipe === "tiket" && akhirPekan() ? item.hargaAkhirPekan ?? item.harga : item.harga;
}

export function cetakBaris(item: ItemBaca): void {
  const stok = item.stok > 0 ? `stok ${item.stok}` : "HABIS";
  console.log(`${item.id}  ${item.nama.padEnd(20)} ${formatRupiah(hargaBerlaku(item)).padStart(10)}  (${stok})`);
}

// ===== READ: SEMUA ITEM, DIKELOMPOKKAN PER TIPE =====
export function tampilkanItem(db: DatabaseBaca): void {
  const cek = validasiDatabase(db);
  if (!cek.valid) {
    console.log(cek.pesan);
    return;
  }

  console.log(`\n=== DAFTAR ITEM (${akhirPekan() ? "Akhir Pekan" : "Hari Biasa"}) ===`);
  DAFTAR_TIPE.forEach(tipe => {
    console.log(`\n[${tipe.toUpperCase()}]`);
    const kelompok = db.items.filter(item => item.tipe === tipe);
    if (kelompok.length === 0) console.log("(kosong)");
    else kelompok.forEach(cetakBaris);
  });
}

// ===== READ: PENCARIAN (kata kunci nama + filter tipe) =====
export async function pencarian(
  db: DatabaseBaca,
  tanya: FungsiTanya,
  tanyaAngka: FungsiTanyaAngka
): Promise<void> {
  const cek = validasiDatabase(db);
  if (!cek.valid) {
    console.log(cek.pesan);
    return;
  }

  // Ulangi sampai kata kunci valid.
  let kunci = "";
  while (kunci === "") {
    const hasil = validasiKataKunci(await tanya("Kata kunci nama: "));
    if (hasil.valid) kunci = hasil.nilai.toLowerCase();
    else console.log(hasil.pesan);
  }

  console.log("Filter tipe: 0. Semua  1. Tiket  2. Sewa  3. Kantin");
  const filter = validasiFilterTipe(await tanyaAngka("Pilih filter: ", 0, DAFTAR_TIPE.length));
  if (!filter.valid) {
    console.log(filter.pesan);
    return;
  }

  const hasil = db.items.filter(item =>
    item.nama.toLowerCase().includes(kunci) && (filter.nilai === "semua" || item.tipe === filter.nilai)
  );

  if (hasil.length === 0) console.log("Item tidak ditemukan.");
  else hasil.forEach(cetakBaris);
}
