// BAGIAN 2 (Anugerah Abiyatar Saputra, branch feat/transaksi-member): Keranjang, Member, Transaksi
// Isi: keranjang belanja, perhitungan (subtotal, deposit, promo, diskon, poin),
// CREATE member baru (progress 3), struk, dan checkout.

import type { Database, ItemKeranjang, Member, Transaksi } from "./bagian1-inventaris";
import {
  formatRupiah,
  tanggalLokal,
  tanya,
  tanyaTeks,
  tanyaAngka,
  tanyaYaTidak,
  simpanData,
  cariItem,
  hargaBerlaku,
  tampilkanItem
} from "./bagian1-inventaris";

// ===== KERANJANG =====
export async function tambahKeKeranjang(db: Database, keranjang: ItemKeranjang[]): Promise<void> {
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

export async function menuKeranjang(db: Database, keranjang: ItemKeranjang[]): Promise<void> {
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

export async function checkout(db: Database, keranjang: ItemKeranjang[]): Promise<void> {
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
    idMember: member?.id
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
