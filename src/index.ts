// BAGIAN 1 ( amelia dini kusuma ayu, branch feat/inventaris): Fondasi + Inventaris
// Isi: tipe data, fungsi bantu, input pengguna dan validasi, data awal,
// penyimpanan, serta CRUD dan Search inventaris.

const fs = require("fs");
const path = require("path");
const readline = require("readline");

// ===== TIPE DATA =====
export type TipeItem = "tiket" | "sewa" | "kantin";
export type StatusSewa = "disewa" | "dikembalikan" | "rusak";

export interface Item {
  id: string;
  nama: string;
  kategori: string;
  tipe: TipeItem;
  harga: number;
  stok: number;
  hargaAkhirPekan?: number; // khusus tiket
  kuota?: number;           // khusus tiket (kuota harian)
  deposit?: number;         // khusus sewa
}

export interface ItemKeranjang {
  idItem: string;
  nama: string;
  tipe: TipeItem;
  kategori: string;
  harga: number;
  deposit: number;
  jumlah: number;
}

export interface Member {
  id: string;
  nama: string;
  poin: number;
}

export interface Transaksi {
  id: string;
  tanggal: string;
  pembeli: string;
  items: ItemKeranjang[];
  subtotal: number;
  namaPromo: string;
  diskon: number;
  deposit: number;
  total: number;
  uangBayar: number;
  kembalian: number;
  idMember?: string;
}

export interface Sewa {
  id: string;
  idTransaksi: string;
  pembeli: string;
  idItem: string;
  nama: string;
  jumlah: number;
  deposit: number;
  batasKembali: string;
  status: StatusSewa;
  denda: number;
  tanggalKembali?: string;
}

export interface Database {
  tanggalKuota: string;
  items: Item[];
  members: Member[];
  transaksi: Transaksi[];
  sewa: Sewa[];
}

// ===== FUNGSI BANTU =====
export function formatRupiah(angka: number): string {
  return "Rp" + angka.toLocaleString("id-ID");
}

// Tanggal lokal dalam format YYYY-MM-DD.
export function tanggalLokal(waktu: Date = new Date()): string {
  const bulan = String(waktu.getMonth() + 1).padStart(2, "0");
  const hari = String(waktu.getDate()).padStart(2, "0");
  return `${waktu.getFullYear()}-${bulan}-${hari}`;
}

export function akhirPekan(waktu: Date = new Date()): boolean {
  return waktu.getDay() === 0 || waktu.getDay() === 6;
}

// ===== INPUT PENGGUNA =====
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const barisMasuk = rl[Symbol.asyncIterator]();

export class InputBerakhir extends Error {}

// Menerima satu baris input dari pengguna.
export async function tanya(pesan: string): Promise<string> {
  rl.setPrompt(pesan);
  rl.prompt();
  const hasil = await barisMasuk.next();
  if (hasil.done) throw new InputBerakhir();
  return String(hasil.value).trim();
}

// Mengulang pertanyaan sampai teks tidak kosong.
export async function tanyaTeks(pesan: string): Promise<string> {
  let teks = await tanya(pesan);
  while (teks === "") {
    console.log("Input tidak boleh kosong.");
    teks = await tanya(pesan);
  }
  return teks;
}

// Mengulang pertanyaan sampai input berupa bilangan bulat dalam rentang.
export async function tanyaAngka(pesan: string, min: number, maks: number): Promise<number> {
  let angka = 0;
  let valid = false;

  do {
    const teks = await tanya(pesan);
    angka = Number(teks);
    valid = /^\d+$/.test(teks) && angka >= min && angka <= maks;
    if (!valid) console.log(`Masukkan angka bulat ${min} sampai ${maks} (tanpa titik).`);
  } while (!valid);

  return angka;
}

export async function tanyaYaTidak(pesan: string): Promise<boolean> {
  while (true) {
    const jawab = (await tanya(`${pesan} (y/n): `)).toLowerCase();
    if (jawab === "y") return true;
    if (jawab === "n") return false;
    console.log("Jawab dengan y atau n.");
  }
}

export function tutupInput(): void {
  rl.close();
}

// ===== DATA AWAL =====
// Data awal. Menu kantin berasal dari versi UTS.
const itemAwal: Item[] = [
  { id: "T01", nama: "Tiket Dewasa", kategori: "Dewasa", tipe: "tiket", harga: 20000, hargaAkhirPekan: 25000, stok: 100, kuota: 100 },
  { id: "T02", nama: "Tiket Anak", kategori: "Anak", tipe: "tiket", harga: 15000, hargaAkhirPekan: 20000, stok: 100, kuota: 100 },
  { id: "S01", nama: "Ban Renang", kategori: "Perlengkapan", tipe: "sewa", harga: 10000, deposit: 20000, stok: 15 },
  { id: "S02", nama: "Pelampung", kategori: "Perlengkapan", tipe: "sewa", harga: 10000, deposit: 20000, stok: 15 },
  { id: "S03", nama: "Loker", kategori: "Loker", tipe: "sewa", harga: 5000, deposit: 20000, stok: 20 },
  { id: "S04", nama: "Kacamata Renang", kategori: "Perlengkapan", tipe: "sewa", harga: 8000, deposit: 15000, stok: 10 },
  { id: "K01", nama: "Mie Sempol", kategori: "Makanan", tipe: "kantin", harga: 5000, stok: 10 },
  { id: "K02", nama: "Sosis", kategori: "Makanan", tipe: "kantin", harga: 5000, stok: 10 },
  { id: "K03", nama: "Kentang Goreng", kategori: "Makanan", tipe: "kantin", harga: 8000, stok: 10 },
  { id: "K04", nama: "Pop Mie", kategori: "Makanan", tipe: "kantin", harga: 8000, stok: 10 },
  { id: "K05", nama: "Keripik", kategori: "Makanan", tipe: "kantin", harga: 5000, stok: 10 },
  { id: "K06", nama: "Es Teh", kategori: "Minuman", tipe: "kantin", harga: 4000, stok: 15 },
  { id: "K07", nama: "Air Mineral", kategori: "Minuman", tipe: "kantin", harga: 3000, stok: 20 },
  { id: "K08", nama: "Es Marimas", kategori: "Minuman", tipe: "kantin", harga: 3000, stok: 15 }
];

function buatDataAwal(tanggal: string): Database {
  return {
    tanggalKuota: tanggal,
    items: itemAwal,
    members: [
      { id: "M001", nama: "Budi", poin: 0 },
      { id: "M002", nama: "Sari", poin: 0 }
    ],
    transaksi: [],
    sewa: []
  };
}

// ===== PENYIMPANAN DATA =====
const LOKASI = path.join(process.cwd(), "data", "db.json");

export function muatData(): Database {
  const hariIni = tanggalLokal();
  if (!fs.existsSync(LOKASI)) return buatDataAwal(hariIni);

  // Jika file rusak, JSON.parse gagal dan file lama tidak ditimpa.
  const db: Database = JSON.parse(fs.readFileSync(LOKASI, "utf-8"));

  // Kuota tiket diisi ulang saat berganti hari.
  if (db.tanggalKuota !== hariIni) {
    for (const item of db.items) {
      if (item.tipe === "tiket") item.stok = item.kuota ?? item.stok;
    }
    db.tanggalKuota = hariIni;
  }
  return db;
}

export function simpanData(db: Database): void {
  fs.mkdirSync(path.dirname(LOKASI), { recursive: true });
  fs.writeFileSync(LOKASI, JSON.stringify(db, null, 2));
}

// ===== INVENTARIS (Read, Search, Create, Update, Delete) =====
const DAFTAR_TIPE: TipeItem[] = ["tiket", "sewa", "kantin"];

export function cariItem(db: Database, id: string): Item | undefined {
  return db.items.find(item => item.id === id.toUpperCase());
}

// Harga tiket mengikuti hari biasa atau akhir pekan.
export function hargaBerlaku(item: Item): number {
  return item.tipe === "tiket" && akhirPekan() ? item.hargaAkhirPekan ?? item.harga : item.harga;
}

function cetakBaris(item: Item): void {
  const stok = item.stok > 0 ? `stok ${item.stok}` : "HABIS";
  console.log(`${item.id}  ${item.nama.padEnd(20)} ${formatRupiah(hargaBerlaku(item)).padStart(10)}  (${stok})`);
}

// READ: seluruh item dikelompokkan per tipe.
export function tampilkanItem(db: Database): void {
  console.log(`\n=== DAFTAR ITEM (${akhirPekan() ? "Akhir Pekan" : "Hari Biasa"}) ===`);
  DAFTAR_TIPE.forEach(tipe => {
    console.log(`\n[${tipe.toUpperCase()}]`);
    for (const item of db.items) {
      if (item.tipe === tipe) cetakBaris(item);
    }
  });
}

// READ: detail berdasarkan ID.
export async function detailItem(db: Database): Promise<void> {
  const item = cariItem(db, await tanyaTeks("ID item: "));
  if (!item) {
    console.log("Item tidak ditemukan.");
    return;
  }
  console.log(`\nID       : ${item.id}`);
  console.log(`Nama     : ${item.nama}`);
  console.log(`Tipe     : ${item.tipe}`);
  console.log(`Kategori : ${item.kategori}`);
  console.log(`Harga    : ${formatRupiah(item.harga)}`);
  if (item.tipe === "tiket") console.log(`Akhir pekan : ${formatRupiah(item.hargaAkhirPekan ?? item.harga)}`);
  if (item.tipe === "sewa") console.log(`Deposit  : ${formatRupiah(item.deposit ?? 0)}`);
  console.log(`Stok     : ${item.stok}`);
}

// SEARCH: kata kunci nama + filter tipe.
export async function pencarian(db: Database): Promise<void> {
  const kunci = (await tanyaTeks("Kata kunci nama: ")).toLowerCase();
  console.log("Filter tipe: 0. Semua  1. Tiket  2. Sewa  3. Kantin");
  const pilih = await tanyaAngka("Pilih filter: ", 0, 3);

  const hasil = db.items.filter(item =>
    item.nama.toLowerCase().includes(kunci) && (pilih === 0 || item.tipe === DAFTAR_TIPE[pilih - 1])
  );

  if (hasil.length === 0) console.log("Item tidak ditemukan.");
  else hasil.forEach(cetakBaris);
}

// CREATE
async function tambahItem(db: Database): Promise<void> {
  console.log("Tipe: 1. Tiket  2. Sewa  3. Kantin");
  const tipe = DAFTAR_TIPE[(await tanyaAngka("Pilih tipe: ", 1, 3)) - 1]!;
  const id = (await tanyaTeks("ID baru (contoh K09): ")).toUpperCase();

  if (!/^[A-Z]\d{2,3}$/.test(id)) {
    console.log("Format ID: 1 huruf diikuti 2-3 angka.");
    return;
  }
  if (cariItem(db, id)) {
    console.log("ID sudah dipakai.");
    return;
  }

  const item: Item = {
    id,
    tipe,
    nama: await tanyaTeks("Nama: "),
    kategori: await tanyaTeks("Kategori: "),
    harga: await tanyaAngka("Harga: ", 1, 10000000),
    stok: await tanyaAngka("Stok: ", 0, 10000)
  };

  if (tipe === "tiket") {
    item.hargaAkhirPekan = await tanyaAngka("Harga akhir pekan: ", 1, 10000000);
    item.kuota = item.stok;
  } else if (tipe === "sewa") {
    item.deposit = await tanyaAngka("Deposit: ", 0, 10000000);
  }

  db.items.push(item);
  simpanData(db);
  console.log("Item berhasil ditambahkan.");
}

// Item yang sedang dipakai tidak boleh diubah atau dihapus.
function sedangDipakai(db: Database, keranjang: ItemKeranjang[], id: string): boolean {
  const diKeranjang = keranjang.some(k => k.idItem === id);
  const disewa = db.sewa.some(s => s.idItem === id && s.status === "disewa");
  if (diKeranjang) console.log("Item masih ada di keranjang.");
  if (disewa) console.log("Item masih disewa.");
  return diKeranjang || disewa;
}

// UPDATE: tekan Enter untuk mempertahankan nilai lama.
async function ubahItem(db: Database, keranjang: ItemKeranjang[]): Promise<void> {
  const item = cariItem(db, await tanyaTeks("ID item yang diubah: "));
  if (!item) {
    console.log("Item tidak ditemukan.");
    return;
  }
  if (sedangDipakai(db, keranjang, item.id)) return;

  const angkaBaru = async (label: string, lama: number, min: number): Promise<number> => {
    while (true) {
      const teks = await tanya(`${label} [${lama}]: `);
      if (teks === "") return lama;
      if (/^\d+$/.test(teks) && Number(teks) >= min) return Number(teks);
      console.log(`Masukkan angka bulat minimal ${min}.`);
    }
  };

  item.nama = (await tanya(`Nama [${item.nama}]: `)) || item.nama;
  item.kategori = (await tanya(`Kategori [${item.kategori}]: `)) || item.kategori;
  item.harga = await angkaBaru("Harga", item.harga, 1);
  item.stok = await angkaBaru("Stok", item.stok, 0);

  if (item.tipe === "tiket") {
    item.hargaAkhirPekan = await angkaBaru("Harga akhir pekan", item.hargaAkhirPekan ?? item.harga, 1);
    item.kuota = await angkaBaru("Kuota harian", item.kuota ?? item.stok, 0);
  } else if (item.tipe === "sewa") {
    item.deposit = await angkaBaru("Deposit", item.deposit ?? 0, 0);
  }

  simpanData(db);
  console.log("Item berhasil diubah.");
}

// DELETE dengan konfirmasi Y/N.
async function hapusItem(db: Database, keranjang: ItemKeranjang[]): Promise<void> {
  const id = (await tanyaTeks("ID item yang dihapus: ")).toUpperCase();
  const indeks = db.items.findIndex(item => item.id === id);

  if (indeks === -1) {
    console.log("Item tidak ditemukan.");
    return;
  }
  if (sedangDipakai(db, keranjang, id)) return;

  if (await tanyaYaTidak(`Yakin menghapus ${db.items[indeks]!.nama}?`)) {
    db.items.splice(indeks, 1);
    simpanData(db);
    console.log("Item berhasil dihapus.");
  } else {
    console.log("Penghapusan dibatalkan.");
  }
}

export async function menuInventaris(db: Database, keranjang: ItemKeranjang[]): Promise<void> {
  let kembali = false;
  while (!kembali) {
    console.log("\n--- Kelola Inventaris ---\n1. Tambah  2. Ubah  3. Hapus  0. Kembali");
    switch (await tanya("Pilih: ")) {
      case "1": await tambahItem(db); break;
      case "2": await ubahItem(db, keranjang); break;
      case "3": await hapusItem(db, keranjang); break;
      case "0": kembali = true; break;
      default: console.log("Pilihan tidak valid.");
    }
  }
}
