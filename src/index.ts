
// Program Kasir Terpadu Kolam Renang
// Seluruh modul digabung dalam satu file.

const fs = require("fs");
const path = require("path");
const readline = require("readline");

// ===== TIPE DATA =====
export type TipeItem = "tiket" | "sewa" | "kantin";
type StatusSewa = "disewa" | "dikembalikan" | "rusak";

interface Item {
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

interface ItemKeranjang {
  idItem: string;
  nama: string;
  tipe: TipeItem;
  kategori: string;
  harga: number;
  deposit: number;
  jumlah: number;
}

interface Member {
  id: string;
  nama: string;
  poin: number;
}

interface Transaksi {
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

interface Sewa {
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

interface Database {
  tanggalKuota: string;
  items: Item[];
  members: Member[];
  transaksi: Transaksi[];
  sewa: Sewa[];
}

// ===== FUNGSI BANTU =====
function formatRupiah(angka: number): string {
  return "Rp" + angka.toLocaleString("id-ID");
}

// Tanggal lokal dalam format YYYY-MM-DD.
function tanggalLokal(waktu: Date = new Date()): string {
  const bulan = String(waktu.getMonth() + 1).padStart(2, "0");
  const hari = String(waktu.getDate()).padStart(2, "0");
  return `${waktu.getFullYear()}-${bulan}-${hari}`;
}

function akhirPekan(waktu: Date = new Date()): boolean {
  return waktu.getDay() === 0 || waktu.getDay() === 6;
}

// ===== INPUT PENGGUNA =====
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const barisMasuk = rl[Symbol.asyncIterator]();

class InputBerakhir extends Error {}

// Menerima satu baris input dari pengguna.
async function tanya(pesan: string): Promise<string> {
  rl.setPrompt(pesan);
  rl.prompt();
  const hasil = await barisMasuk.next();
  if (hasil.done) throw new InputBerakhir();
  return String(hasil.value).trim();
}

// Mengulang pertanyaan sampai teks tidak kosong.
async function tanyaTeks(pesan: string): Promise<string> {
  let teks = await tanya(pesan);
  while (teks === "") {
    console.log("Input tidak boleh kosong.");
    teks = await tanya(pesan);
  }
  return teks;
}

// Mengulang pertanyaan sampai input berupa bilangan bulat dalam rentang.
async function tanyaAngka(pesan: string, min: number, maks: number): Promise<number> {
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

async function tanyaYaTidak(pesan: string): Promise<boolean> {
  while (true) {
    const jawab = (await tanya(`${pesan} (y/n): `)).toLowerCase();
    if (jawab === "y") return true;
    if (jawab === "n") return false;
    console.log("Jawab dengan y atau n.");
  }
}

function tutupInput(): void {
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

function muatData(): Database {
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

function simpanData(db: Database): void {
  fs.mkdirSync(path.dirname(LOKASI), { recursive: true });
  fs.writeFileSync(LOKASI, JSON.stringify(db, null, 2));
}

// ===== INVENTARIS (Read, Search, Create, Update, Delete) =====
export const DAFTAR_TIPE: TipeItem[] = ["tiket", "sewa", "kantin"];

function cariItem(db: Database, id: string): Item | undefined {
  return db.items.find(item => item.id === id.toUpperCase());
}

// Harga tiket mengikuti hari biasa atau akhir pekan.
function hargaBerlaku(item: Item): number {
  return item.tipe === "tiket" && akhirPekan() ? item.hargaAkhirPekan ?? item.harga : item.harga;
}

function cetakBaris(item: Item): void {
  const stok = item.stok > 0 ? `stok ${item.stok}` : "HABIS";
  console.log(`${item.id}  ${item.nama.padEnd(20)} ${formatRupiah(hargaBerlaku(item)).padStart(10)}  (${stok})`);
}

// READ: seluruh item dikelompokkan per tipe.
function tampilkanItem(db: Database): void {
  console.log(`\n=== DAFTAR ITEM (${akhirPekan() ? "Akhir Pekan" : "Hari Biasa"}) ===`);
  DAFTAR_TIPE.forEach(tipe => {
    console.log(`\n[${tipe.toUpperCase()}]`);
    for (const item of db.items) {
      if (item.tipe === tipe) cetakBaris(item);
    }
  });
}

// READ: detail berdasarkan ID.
async function detailItem(db: Database): Promise<void> {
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
async function pencarian(db: Database): Promise<void> {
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
  const hasilItem = validasiItemInventaris(db, await tanya("ID item yang diubah: "));
  if (!hasilItem.valid) {
    console.log(hasilItem.pesan);
    return;
  }
  const item = hasilItem.nilai;
  if (sedangDipakai(db, keranjang, item.id)) return;

  const angkaBaru = async (label: string, lama: number, min: number, maks: number): Promise<number> => {
    while (true) {
      const teks = await tanya(`${label} [${lama}]: `);
      const hasil = validasiAngkaUpdate(teks, min, maks);
      if (hasil.valid) return hasil.nilai ?? lama;
      console.log(hasil.pesan);
    }
  };

  item.nama = (await tanya(`Nama [${item.nama}]: `)) || item.nama;
  item.kategori = (await tanya(`Kategori [${item.kategori}]: `)) || item.kategori;
  item.harga = await angkaBaru("Harga", item.harga, 1, 10000000);
  item.stok = await angkaBaru("Stok", item.stok, 0, 10000);

  if (item.tipe === "tiket") {
    item.hargaAkhirPekan = await angkaBaru("Harga akhir pekan", item.hargaAkhirPekan ?? item.harga, 1, 10000000);
    item.kuota = await angkaBaru("Kuota harian", item.kuota ?? item.stok, 0, 10000);
  } else if (item.tipe === "sewa") {
    item.deposit = await angkaBaru("Deposit", item.deposit ?? 0, 0, 10000000);
  }

  simpanData(db);
  console.log("Item berhasil diubah.");
}

// DELETE dengan konfirmasi Y/N.
async function hapusItem(db: Database, keranjang: ItemKeranjang[]): Promise<void> {
  const hasilItem = validasiItemInventaris(db, await tanya("ID item yang dihapus: "));
  if (!hasilItem.valid) {
    console.log(hasilItem.pesan);
    return;
  }
  const indeks = db.items.findIndex(item => item.id === hasilItem.nilai.id);
  if (sedangDipakai(db, keranjang, hasilItem.nilai.id)) return;

  if (await tanyaYaTidak(`Yakin menghapus ${db.items[indeks]!.nama}?`)) {
    db.items.splice(indeks, 1);
    simpanData(db);
    console.log("Item berhasil dihapus.");
  } else {
    console.log("Penghapusan dibatalkan.");
  }
}

async function menuInventaris(db: Database, keranjang: ItemKeranjang[]): Promise<void> {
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

// ===== KERANJANG =====
async function tambahKeKeranjang(db: Database, keranjang: ItemKeranjang[]): Promise<void> {
  tampilkanItem(db);
  let lanjut = true;

  // Pembeli bisa menambah banyak item sekaligus.
  while (lanjut) {
    const id = (await tanya("\nID item (Enter untuk selesai): ")).toUpperCase();
    if (id === "") {
      lanjut = false;
      continue;
    }

    const item = cariItem(db, id);
    if (!item) {
      console.log("Item tidak ditemukan.");
      continue;
    }

    const ada = keranjang.find(k => k.idItem === item.id);
    const sisa = item.stok - (ada ? ada.jumlah : 0);
    if (sisa <= 0) {
      console.log("Stok habis.");
      continue;
    }

    const jumlah = await tanyaAngka(`Jumlah ${item.nama} (1-${sisa}): `, 1, sisa);
    if (ada) {
      ada.jumlah += jumlah;
    } else {
      keranjang.push({
        idItem: item.id,
        nama: item.nama,
        tipe: item.tipe,
        kategori: item.kategori,
        harga: hargaBerlaku(item),
        deposit: item.deposit ?? 0,
        jumlah
      });
    }
    console.log(`${jumlah} x ${item.nama} masuk keranjang.`);
  }
}

function tampilkanKeranjang(keranjang: ItemKeranjang[]): boolean {
  if (keranjang.length === 0) {
    console.log("\nKeranjang masih kosong.");
    return false;
  }
  console.log("\n=== KERANJANG ===");
  for (let i = 0; i < keranjang.length; i++) {
    const k = keranjang[i]!;
    console.log(`${i + 1}. [${k.idItem}] ${k.nama} ${k.jumlah} x ${formatRupiah(k.harga)} = ${formatRupiah(k.jumlah * k.harga)}`);
  }
  return true;
}

async function menuKeranjang(db: Database, keranjang: ItemKeranjang[]): Promise<void> {
  if (!tampilkanKeranjang(keranjang)) return;

  console.log("\n1. Ubah jumlah  2. Hapus item  0. Kembali");
  const pilihan = await tanya("Pilih: ");
  if (pilihan === "0") return;
  if (pilihan !== "1" && pilihan !== "2") {
    console.log("Pilihan tidak valid.");
    return;
  }

  const id = (await tanyaTeks("ID item: ")).toUpperCase();
  const indeks = keranjang.findIndex(k => k.idItem === id);
  if (indeks === -1) {
    console.log("Item tidak ada di keranjang.");
    return;
  }

  if (pilihan === "1") {
    const stok = cariItem(db, id)?.stok ?? 0;
    keranjang[indeks]!.jumlah = await tanyaAngka(`Jumlah baru (1-${stok}): `, 1, stok);
    console.log("Jumlah diubah.");
  } else {
    keranjang.splice(indeks, 1);
    console.log("Item dihapus dari keranjang.");
  }
}

// ===== TRANSAKSI (Checkout) =====
const LAMA_SEWA_JAM = 3;

function hitungSubtotal(keranjang: ItemKeranjang[]): number {
  let subtotal = 0;
  for (const k of keranjang) subtotal += k.harga * k.jumlah;
  return subtotal;
}

function hitungDeposit(keranjang: ItemKeranjang[]): number {
  let deposit = 0;
  for (const k of keranjang) deposit += k.deposit * k.jumlah;
  return deposit;
}

function jumlahTiket(keranjang: ItemKeranjang[], kategori?: string): number {
  return keranjang
    .filter(k => k.tipe === "tiket" && (!kategori || k.kategori === kategori))
    .reduce((total, k) => total + k.jumlah, 0);
}

// Hanya diskon terbesar yang berlaku.
function tentukanPromo(keranjang: ItemKeranjang[], member: boolean): { nama: string; persen: number } {
  if (jumlahTiket(keranjang) >= 10) return { nama: "Rombongan", persen: 15 };
  if (jumlahTiket(keranjang, "Dewasa") >= 2 && jumlahTiket(keranjang, "Anak") >= 2) {
    return { nama: "Paket Keluarga", persen: 12 };
  }
  if (member) return { nama: "Member", persen: 10 };
  return { nama: "Tanpa promo", persen: 0 };
}

function hitungDiskon(subtotal: number, persen: number): number {
  let diskon = subtotal;
  diskon *= persen;
  diskon /= 100;
  return Math.round(diskon);
}

// 1 poin setiap Rp10.000 belanja.
function hitungPoin(belanja: number): number {
  return (belanja - (belanja % 10000)) / 10000;
}

async function pilihMember(db: Database): Promise<Member | undefined> {
  while (true) {
    const id = (await tanya("ID member (Enter jika bukan, 'baru' untuk daftar): ")).toUpperCase();
    if (id === "") return undefined;

    if (id === "BARU") {
      const nomor = db.members.length + 1;
      const member: Member = { id: "M" + String(nomor).padStart(3, "0"), nama: await tanyaTeks("Nama member: "), poin: 0 };
      db.members.push(member);
      simpanData(db);
      console.log(`Terdaftar dengan ID ${member.id}.`);
      return member;
    }

    const member = db.members.find(m => m.id === id);
    if (member) return member;
    console.log("Member tidak ditemukan.");
  }
}

function cetakStruk(t: Transaksi): void {
  console.log("\n========== STRUK PEMBAYARAN ==========");
  console.log(`No      : ${t.id}`);
  console.log(`Waktu   : ${new Date().toLocaleString("id-ID")}`);
  console.log(`Pembeli : ${t.pembeli}${t.idMember ? ` (${t.idMember})` : ""}`);
  console.log("--------------------------------------");
  for (const k of t.items) {
    console.log(`${k.nama} ${k.jumlah} x ${formatRupiah(k.harga)} = ${formatRupiah(k.jumlah * k.harga)}`);
  }
  console.log("--------------------------------------");
  console.log(`Subtotal  : ${formatRupiah(t.subtotal)}`);
  console.log(`Diskon    : -${formatRupiah(t.diskon)} (${t.namaPromo})`);
  console.log(`Deposit   : ${formatRupiah(t.deposit)}`);
  console.log(`TOTAL     : ${formatRupiah(t.total)}`);
  console.log(`Bayar     : ${formatRupiah(t.uangBayar)}`);
  console.log(`Kembalian : ${formatRupiah(t.kembalian)}`);
  console.log("======================================");
}

async function checkout(db: Database, keranjang: ItemKeranjang[]): Promise<void> {
  if (!tampilkanKeranjang(keranjang)) return;

  const pembeli = await tanyaTeks("\nNama pembeli: ");
  const member = await pilihMember(db);
  const subtotal = hitungSubtotal(keranjang);
  const promo = tentukanPromo(keranjang, member !== undefined);
  const diskon = hitungDiskon(subtotal, promo.persen);
  const deposit = hitungDeposit(keranjang);
  const total = subtotal - diskon + deposit;

  console.log(`\nSubtotal : ${formatRupiah(subtotal)}`);
  console.log(`Diskon   : -${formatRupiah(diskon)} (${promo.nama} ${promo.persen}%)`);
  console.log(`Deposit  : ${formatRupiah(deposit)}`);
  console.log(`TOTAL    : ${formatRupiah(total)}`);

  if (!(await tanyaYaTidak("Lanjut bayar?"))) return;

  let uangBayar = await tanyaAngka("Uang bayar (0 untuk batal): ", 0, 100000000);
  while (uangBayar !== 0 && uangBayar < total) {
    console.log(`Uang kurang ${formatRupiah(total - uangBayar)}.`);
    uangBayar = await tanyaAngka("Uang bayar (0 untuk batal): ", 0, 100000000);
  }
  if (uangBayar === 0) {
    console.log("Pembayaran dibatalkan. Keranjang tetap tersimpan.");
    return;
  }

  const sekarang = new Date();
  const transaksi: Transaksi = {
    id: "TRX" + String(db.transaksi.length + 1).padStart(4, "0"),
    tanggal: tanggalLokal(sekarang),
    pembeli,
    items: keranjang.map(k => ({ ...k })),
    subtotal,
    namaPromo: promo.nama,
    diskon,
    deposit,
    total,
    uangBayar,
    kembalian: uangBayar - total,
    ...(member ? { idMember: member.id } : {})
  };

  // Kurangi stok dan catat barang yang disewa.
  const batas = new Date(sekarang.getTime() + LAMA_SEWA_JAM * 3600000);
  for (const k of keranjang) {
    const item = cariItem(db, k.idItem);
    if (item) item.stok -= k.jumlah;

    if (k.tipe === "sewa") {
      db.sewa.push({
        id: "SW" + String(db.sewa.length + 1).padStart(4, "0"),
        idTransaksi: transaksi.id,
        pembeli,
        idItem: k.idItem,
        nama: k.nama,
        jumlah: k.jumlah,
        deposit: k.deposit * k.jumlah,
        batasKembali: batas.toISOString(),
        status: "disewa",
        denda: 0
      });
    }
  }

  if (member) member.poin += hitungPoin(subtotal - diskon);
  db.transaksi.push(transaksi);
  keranjang.length = 0;
  simpanData(db);

  cetakStruk(transaksi);
  if (member) console.log(`Total poin ${member.nama}: ${member.poin}`);
  if (deposit > 0) console.log(`Kembalikan barang sewa sebelum ${batas.toLocaleString("id-ID")}.`);
}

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
// BAGIAN 1 - VALIDASI READ (Anggota 1, branch: feat/validasi-read)
// Isi: tipe data minimal untuk fitur read dan fungsi validasi input.
// Semua fungsi validasi bersifat murni (tanpa input/output), jadi mudah diuji.
// File ini tidak mengimpor file lain.

// ===== TIPE DATA (sama bentuknya dengan Item dan Database di index.ts) =====
export interface ItemBaca {
  id: string;
  nama: string;
  kategori: string;
  tipe: TipeItem;
  harga: number;
  stok: number;
  hargaAkhirPekan?: number; // khusus tiket
  kuota?: number;           // khusus tiket
  deposit?: number;         // khusus sewa
}

export interface DatabaseBaca {
  items: ItemBaca[];
}

// Fungsi input dari index.ts dikirim lewat parameter supaya tidak ada import melingkar.
export type FungsiTanya = (pesan: string) => Promise<string>;
export type FungsiTanyaAngka = (pesan: string, min: number, maks: number) => Promise<number>;

// ===== HASIL VALIDASI =====
export type HasilValidasi<T> =
  | { valid: true; nilai: T }
  | { valid: false; pesan: string };

export type FilterTipe = TipeItem | "semua";

// ===== VALIDASI =====

// ID item: 1 huruf diikuti 2-3 angka (contoh T01, K09). Huruf kecil diubah jadi besar.
export function validasiIdItem(teks: string): HasilValidasi<string> {
  const id = teks.trim().toUpperCase();
  if (id === "") {
    return { valid: false, pesan: "ID tidak boleh kosong." };
  }
  if (!/^[A-Z]\d{2,3}$/.test(id)) {
    return { valid: false, pesan: "Format ID: 1 huruf diikuti 2-3 angka (contoh T01)." };
  }
  return { valid: true, nilai: id };
}

// Kata kunci pencarian: tidak kosong dan maksimal 50 karakter.
export function validasiKataKunci(teks: string): HasilValidasi<string> {
  const kunci = teks.trim();
  if (kunci === "") {
    return { valid: false, pesan: "Kata kunci tidak boleh kosong." };
  }
  if (kunci.length > 50) {
    return { valid: false, pesan: "Kata kunci maksimal 50 karakter." };
  }
  return { valid: true, nilai: kunci };
}

// Pilihan filter: 0 = semua, 1 = tiket, 2 = sewa, 3 = kantin.
export function validasiFilterTipe(pilih: number): HasilValidasi<FilterTipe> {
  const salah: HasilValidasi<FilterTipe> = {
    valid: false,
    pesan: `Pilihan filter harus angka 0 sampai ${DAFTAR_TIPE.length}.`
  };

  if (!Number.isInteger(pilih) || pilih < 0 || pilih > DAFTAR_TIPE.length) return salah;
  if (pilih === 0) return { valid: true, nilai: "semua" };

  const tipe = DAFTAR_TIPE[pilih - 1];
  if (tipe === undefined) return salah;
  return { valid: true, nilai: tipe };
}

// Data inventaris harus ada dan tidak kosong sebelum ditampilkan.
export function validasiDatabase(db: DatabaseBaca | null | undefined): HasilValidasi<DatabaseBaca> {
  if (!db || !Array.isArray(db.items)) {
    return { valid: false, pesan: "Data inventaris tidak tersedia." };
  }
  if (db.items.length === 0) {
    return { valid: false, pesan: "Belum ada item di inventaris." };
  }
  return { valid: true, nilai: db };
}

export function validasiItemInventaris(
  db: DatabaseBaca | null | undefined,
  teks: string
): HasilValidasi<ItemBaca> {
  const hasilId = validasiIdItem(teks);
  if (!hasilId.valid) return hasilId;

  if (!db || !Array.isArray(db.items)) {
    return { valid: false, pesan: "Data inventaris tidak tersedia." };
  }
  const item = db.items.find(item => item.id.toUpperCase() === hasilId.nilai);
  if (!item) return { valid: false, pesan: "Item tidak ditemukan." };
  return { valid: true, nilai: item };
}

export function validasiAngkaUpdate(
  teks: string,
  min: number,
  maks: number
): HasilValidasi<number | undefined> {
  const input = teks.trim();
  if (input === "") return { valid: true, nilai: undefined };
  if (!/^\d+$/.test(input)) {
    return { valid: false, pesan: "Masukkan angka bulat tanpa titik atau huruf." };
  }

  const angka = Number(input);
  if (!Number.isSafeInteger(angka) || angka < min || angka > maks) {
    return { valid: false, pesan: `Masukkan angka bulat ${min} sampai ${maks}.` };
  }
  return { valid: true, nilai: angka };
}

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

  const angkaBaru = async (
    label: string,
    lama: number,
    min: number,
    maks: number
  ): Promise<number> => {
    while (true) {
      const teks = await tanya(`${label} [${lama}]: `);
      if (teks === "") return lama;
      if (/^\d+$/.test(teks) && Number(teks) >= min && Number(teks) <= maks) {
        return Number(teks);
      }
      console.log(`Masukkan angka bulat ${min} sampai ${maks}.`);
    }
  };

  item.nama = (await tanya(`Nama [${item.nama}]: `)) || item.nama;
  item.kategori = (await tanya(`Kategori [${item.kategori}]: `)) || item.kategori;
  item.harga = await angkaBaru("Harga", item.harga, 1, 10000000);
  item.stok = await angkaBaru("Stok", item.stok, 0, 10000);

  if (item.tipe === "tiket") {
    item.hargaAkhirPekan = await angkaBaru(
      "Harga akhir pekan",
      item.hargaAkhirPekan ?? item.harga,
      1,
      10000000
    );
    item.kuota = await angkaBaru("Kuota harian", item.kuota ?? item.stok, 0, 10000);
  } else if (item.tipe === "sewa") {
    item.deposit = await angkaBaru("Deposit", item.deposit ?? 0, 0, 10000000);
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

async function menuInventaris(db: Database, keranjang: ItemKeranjang[]): Promise<void> {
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

// ===== KERANJANG =====
async function tambahKeKeranjang(db: Database, keranjang: ItemKeranjang[]): Promise<void> {
  tampilkanItem(db);
  let lanjut = true;

  // Pembeli bisa menambah banyak item sekaligus.
  while (lanjut) {
    const id = (await tanya("\nID item (Enter untuk selesai): ")).toUpperCase();
    if (id === "") {
      lanjut = false;
      continue;
    }

    const item = cariItem(db, id);
    if (!item) {
      console.log("Item tidak ditemukan.");
      continue;
    }

    const ada = keranjang.find(k => k.idItem === item.id);
    const sisa = item.stok - (ada ? ada.jumlah : 0);
    if (sisa <= 0) {
      console.log("Stok habis.");
      continue;
    }

    const jumlah = await tanyaAngka(`Jumlah ${item.nama} (1-${sisa}): `, 1, sisa);
    if (ada) {
      ada.jumlah += jumlah;
    } else {
      keranjang.push({
        idItem: item.id,
        nama: item.nama,
        tipe: item.tipe,
        kategori: item.kategori,
        harga: hargaBerlaku(item),
        deposit: item.deposit ?? 0,
        jumlah
      });
    }
    console.log(`${jumlah} x ${item.nama} masuk keranjang.`);
  }
}

function tampilkanKeranjang(keranjang: ItemKeranjang[]): boolean {
  if (keranjang.length === 0) {
    console.log("\nKeranjang masih kosong.");
    return false;
  }
  console.log("\n=== KERANJANG ===");
  for (let i = 0; i < keranjang.length; i++) {
    const k = keranjang[i]!;
    console.log(`${i + 1}. [${k.idItem}] ${k.nama} ${k.jumlah} x ${formatRupiah(k.harga)} = ${formatRupiah(k.jumlah * k.harga)}`);
  }
  return true;
}

async function menuKeranjang(db: Database, keranjang: ItemKeranjang[]): Promise<void> {
  if (!tampilkanKeranjang(keranjang)) return;

  console.log("\n1. Ubah jumlah  2. Hapus item  0. Kembali");
  const pilihan = await tanya("Pilih: ");
  if (pilihan === "0") return;
  if (pilihan !== "1" && pilihan !== "2") {
    console.log("Pilihan tidak valid.");
    return;
  }

  const id = (await tanyaTeks("ID item: ")).toUpperCase();
  const indeks = keranjang.findIndex(k => k.idItem === id);
  if (indeks === -1) {
    console.log("Item tidak ada di keranjang.");
    return;
  }

  if (pilihan === "1") {
    const stok = cariItem(db, id)?.stok ?? 0;
    keranjang[indeks]!.jumlah = await tanyaAngka(`Jumlah baru (1-${stok}): `, 1, stok);
    console.log("Jumlah diubah.");
  } else {
    keranjang.splice(indeks, 1);
    console.log("Item dihapus dari keranjang.");
  }
}

// ===== TRANSAKSI (Checkout) =====
const LAMA_SEWA_JAM = 3;

function hitungSubtotal(keranjang: ItemKeranjang[]): number {
  let subtotal = 0;
  for (const k of keranjang) subtotal += k.harga * k.jumlah;
  return subtotal;
}

function hitungDeposit(keranjang: ItemKeranjang[]): number {
  let deposit = 0;
  for (const k of keranjang) deposit += k.deposit * k.jumlah;
  return deposit;
}

function jumlahTiket(keranjang: ItemKeranjang[], kategori?: string): number {
  return keranjang
    .filter(k => k.tipe === "tiket" && (!kategori || k.kategori === kategori))
    .reduce((total, k) => total + k.jumlah, 0);
}

// Hanya diskon terbesar yang berlaku.
function tentukanPromo(keranjang: ItemKeranjang[], member: boolean): { nama: string; persen: number } {
  if (jumlahTiket(keranjang) >= 10) return { nama: "Rombongan", persen: 15 };
  if (jumlahTiket(keranjang, "Dewasa") >= 2 && jumlahTiket(keranjang, "Anak") >= 2) {
    return { nama: "Paket Keluarga", persen: 12 };
  }
  if (member) return { nama: "Member", persen: 10 };
  return { nama: "Tanpa promo", persen: 0 };
}

function hitungDiskon(subtotal: number, persen: number): number {
  let diskon = subtotal;
  diskon *= persen;
  diskon /= 100;
  return Math.round(diskon);
}

// 1 poin setiap Rp10.000 belanja.
function hitungPoin(belanja: number): number {
  return (belanja - (belanja % 10000)) / 10000;
}

// CREATE member baru. ID dibuat otomatis dari nomor terbesar yang ada
// (M001, M002, ...) sehingga tidak bentrok walaupun jumlah member berubah.
async function buatMember(db: Database): Promise<Member> {
  let terbesar = 0;
  for (const m of db.members) {
    const nomor = Number(m.id.slice(1));
    if (!Number.isNaN(nomor) && nomor > terbesar) terbesar = nomor;
  }

  const member: Member = {
    id: "M" + String(terbesar + 1).padStart(3, "0"),
    nama: await tanyaTeks("Nama member: "),
    poin: 0
  };

  db.members.push(member);
  simpanData(db);
  console.log(`Terdaftar dengan ID ${member.id}.`);
  return member;
}

async function pilihMember(db: Database): Promise<Member | undefined> {
  while (true) {
    const id = (await tanya("ID member (Enter jika bukan, 'baru' untuk daftar): ")).toUpperCase();
    if (id === "") return undefined;

    if (id === "BARU") return await buatMember(db);

    const member = db.members.find(m => m.id === id);
    if (member) return member;
    console.log("Member tidak ditemukan.");
  }
}

function cetakStruk(t: Transaksi): void {
  console.log("\n========== STRUK PEMBAYARAN ==========");
  console.log(`No      : ${t.id}`);
  console.log(`Waktu   : ${new Date().toLocaleString("id-ID")}`);
  console.log(`Pembeli : ${t.pembeli}${t.idMember ? ` (${t.idMember})` : ""}`);
  console.log("--------------------------------------");
  for (const k of t.items) {
    console.log(`${k.nama} ${k.jumlah} x ${formatRupiah(k.harga)} = ${formatRupiah(k.jumlah * k.harga)}`);
  }
  console.log("--------------------------------------");
  console.log(`Subtotal  : ${formatRupiah(t.subtotal)}`);
  console.log(`Diskon    : -${formatRupiah(t.diskon)} (${t.namaPromo})`);
  console.log(`Deposit   : ${formatRupiah(t.deposit)}`);
  console.log(`TOTAL     : ${formatRupiah(t.total)}`);
  console.log(`Bayar     : ${formatRupiah(t.uangBayar)}`);
  console.log(`Kembalian : ${formatRupiah(t.kembalian)}`);
  console.log("======================================");
}

async function checkout(db: Database, keranjang: ItemKeranjang[]): Promise<void> {
  if (!tampilkanKeranjang(keranjang)) return;

  const pembeli = await tanyaTeks("\nNama pembeli: ");
  const member = await pilihMember(db);
  const subtotal = hitungSubtotal(keranjang);
  const promo = tentukanPromo(keranjang, member !== undefined);
  const diskon = hitungDiskon(subtotal, promo.persen);
  const deposit = hitungDeposit(keranjang);
  const total = subtotal - diskon + deposit;

  console.log(`\nSubtotal : ${formatRupiah(subtotal)}`);
  console.log(`Diskon   : -${formatRupiah(diskon)} (${promo.nama} ${promo.persen}%)`);
  console.log(`Deposit  : ${formatRupiah(deposit)}`);
  console.log(`TOTAL    : ${formatRupiah(total)}`);

  if (!(await tanyaYaTidak("Lanjut bayar?"))) return;

  let uangBayar = await tanyaAngka("Uang bayar (0 untuk batal): ", 0, 100000000);
  while (uangBayar !== 0 && uangBayar < total) {
    console.log(`Uang kurang ${formatRupiah(total - uangBayar)}.`);
    uangBayar = await tanyaAngka("Uang bayar (0 untuk batal): ", 0, 100000000);
  }
  if (uangBayar === 0) {
    console.log("Pembayaran dibatalkan. Keranjang tetap tersimpan.");
    return;
  }

  const sekarang = new Date();
  const transaksi: Transaksi = {
    id: "TRX" + String(db.transaksi.length + 1).padStart(4, "0"),
    tanggal: tanggalLokal(sekarang),
    pembeli,
    items: keranjang.map(k => ({ ...k })),
    subtotal,
    namaPromo: promo.nama,
    diskon,
    deposit,
    total,
    uangBayar,
    kembalian: uangBayar - total,
    ...(member ? { idMember: member.id } : {})
  };

  // Kurangi stok dan catat barang yang disewa.
  const batas = new Date(sekarang.getTime() + LAMA_SEWA_JAM * 3600000);
  for (const k of keranjang) {
    const item = cariItem(db, k.idItem);
    if (item) item.stok -= k.jumlah;

    if (k.tipe === "sewa") {
      db.sewa.push({
        id: "SW" + String(db.sewa.length + 1).padStart(4, "0"),
        idTransaksi: transaksi.id,
        pembeli,
        idItem: k.idItem,
        nama: k.nama,
        jumlah: k.jumlah,
        deposit: k.deposit * k.jumlah,
        batasKembali: batas.toISOString(),
        status: "disewa",
        denda: 0
      });
    }
  }

  if (member) member.poin += hitungPoin(subtotal - diskon);
  db.transaksi.push(transaksi);
  keranjang.length = 0;
  simpanData(db);

  cetakStruk(transaksi);
  if (member) console.log(`Total poin ${member.nama}: ${member.poin}`);
  if (deposit > 0) console.log(`Kembalikan barang sewa sebelum ${batas.toLocaleString("id-ID")}.`);
}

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

