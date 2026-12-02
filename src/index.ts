// BAGIAN 3 - READ BY ID (Anugerah Abiyatar Saputra, branch: feat/read-by-id)
// Isi: mencari satu item berdasarkan ID dan menampilkan detailnya.
// Bergantung pada: ./validasi-read (Bagian 1) dan ./read-semua (Bagian 2).

import { validasiDatabase, validasiIdItem } from "./validasi-read";
import type { DatabaseBaca, FungsiTanya, ItemBaca } from "./validasi-read";
import { formatRupiah, hargaBerlaku } from "./read-semua";

export function cariItemById(db: DatabaseBaca, id: string): ItemBaca | undefined {
  return db.items.find(item => item.id === id.toUpperCase());
}

function cetakDetail(item: ItemBaca): void {
  console.log(`\nID       : ${item.id}`);
  console.log(`Nama     : ${item.nama}`);
  console.log(`Tipe     : ${item.tipe}`);
  console.log(`Kategori : ${item.kategori}`);
  console.log(`Harga    : ${formatRupiah(item.harga)}`);
  if (item.tipe === "tiket") {
    console.log(`Akhir pekan : ${formatRupiah(item.hargaAkhirPekan ?? item.harga)}`);
    console.log(`Harga hari ini : ${formatRupiah(hargaBerlaku(item))}`);
  }
  if (item.tipe === "sewa") console.log(`Deposit  : ${formatRupiah(item.deposit ?? 0)}`);
  console.log(`Stok     : ${item.stok}${item.stok > 0 ? "" : " (HABIS)"}`);
}

// READ BY ID: ulangi sampai ID valid dan ditemukan. Enter kosong = batal.
export async function detailItem(db: DatabaseBaca, tanya: FungsiTanya): Promise<void> {
  const cek = validasiDatabase(db);
  if (!cek.valid) {
    console.log(cek.pesan);
    return;
  }

  while (true) {
    const masukan = await tanya("ID item (Enter untuk batal): ");
    if (masukan.trim() === "") {
      console.log("Dibatalkan.");
      return;
    }

    const hasil = validasiIdItem(masukan);
    if (!hasil.valid) {
      console.log(hasil.pesan);
      continue;
    }

    const item = cariItemById(db, hasil.nilai);
    if (!item) {
      console.log(`Item dengan ID ${hasil.nilai} tidak ditemukan.`);
      continue;
    }

    cetakDetail(item);
    return;
  }
}
