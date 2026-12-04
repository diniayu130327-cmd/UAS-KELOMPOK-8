export type TipeItem = "tiket" | "sewa" | "kantin";
export declare const DAFTAR_TIPE: TipeItem[];
export interface ItemBaca {
    id: string;
    nama: string;
    kategori: string;
    tipe: TipeItem;
    harga: number;
    stok: number;
    hargaAkhirPekan?: number;
    kuota?: number;
    deposit?: number;
}
export interface DatabaseBaca {
    items: ItemBaca[];
}
export type FungsiTanya = (pesan: string) => Promise<string>;
export type FungsiTanyaAngka = (pesan: string, min: number, maks: number) => Promise<number>;
export type HasilValidasi<T> = {
    valid: true;
    nilai: T;
} | {
    valid: false;
    pesan: string;
};
export type FilterTipe = TipeItem | "semua";
export declare function validasiIdItem(teks: string): HasilValidasi<string>;
export declare function validasiKataKunci(teks: string): HasilValidasi<string>;
export declare function validasiFilterTipe(pilih: number): HasilValidasi<FilterTipe>;
export declare function validasiDatabase(db: DatabaseBaca | null | undefined): HasilValidasi<DatabaseBaca>;
export declare function validasiItemInventaris(db: DatabaseBaca | null | undefined, teks: string): HasilValidasi<ItemBaca>;
export declare function validasiAngkaUpdate(teks: string, min: number, maks: number): HasilValidasi<number | undefined>;
//# sourceMappingURL=index.d.ts.map