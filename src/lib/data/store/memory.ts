import { KOLEKSI, kosong, type DataMentah, type DataStore, type KoleksiTulis, type Operasi } from './driver';

/** Driver memori: untuk pengembangan lokal dan uji otomatis (satu proses). */
export class StoreMemory implements DataStore {
  readonly jenis = 'memory' as const;
  private data = new Map<KoleksiTulis, Map<string, string>>();
  private rev = 0;
  private seed: string | null = null;
  private kunciAktif = new Map<string, number>();
  private urut = new Map<string, number>();
  private unik = new Map<string, Map<string, string>>();

  private koleksi(k: KoleksiTulis): Map<string, string> {
    let m = this.data.get(k);
    if (!m) this.data.set(k, (m = new Map()));
    return m;
  }

  async bacaRev() {
    return this.rev;
  }

  async bacaSemua() {
    const data = kosong();
    for (const k of KOLEKSI) data[k] = Object.fromEntries(this.koleksi(k));
    return { rev: this.rev, data };
  }

  async tulis(ops: Operasi[]) {
    for (const o of ops) {
      if (o.nilai === null) this.koleksi(o.koleksi).delete(o.id);
      else this.koleksi(o.koleksi).set(o.id, o.nilai);
    }
    return ++this.rev;
  }

  async versiSeed() {
    return this.seed;
  }

  async isiUlang(data: DataMentah, versi: string) {
    this.data.clear();
    // Klaim unik milik entitas lama tidak boleh bertahan setelah reset.
    this.unik.clear();
    for (const k of KOLEKSI) for (const [id, v] of Object.entries(data[k])) this.koleksi(k).set(id, v);
    this.seed = versi;
    return ++this.rev;
  }

  async kunci(nama: string, detik: number) {
    const sampai = this.kunciAktif.get(nama);
    if (sampai && sampai > Date.now()) return false;
    this.kunciAktif.set(nama, Date.now() + detik * 1000);
    return true;
  }

  async lepas(nama: string) {
    this.kunciAktif.delete(nama);
  }

  async bacaThumb(id: string) {
    return this.koleksi('thumbs').get(id) ?? null;
  }

  async nomorUrut(nama: string, mulai = 0) {
    const n = (this.urut.get(nama) ?? mulai) + 1;
    this.urut.set(nama, n);
    return n;
  }

  async klaimUnik(ruang: string, kunci: string, nilai: string) {
    const m = this.unik.get(ruang) ?? this.unik.set(ruang, new Map()).get(ruang)!;
    const lama = m.get(kunci);
    if (lama !== undefined) return lama === nilai ? null : lama;
    m.set(kunci, nilai);
    return null;
  }

  async lepasUnik(ruang: string, kunci: string) {
    this.unik.get(ruang)?.delete(kunci);
  }
}
