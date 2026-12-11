'use client';

/**
 * State Bheesa untuk satu tab: panel terbuka/tertutup, utas aktif, riwayat.
 *
 * Riwayat disimpan di `sessionStorage`, bukan di server. Itu keputusan Fase 1
 * (`docs/discovery/PLAN.md`): kebijakan retensi, hak hapus dan isi yang boleh
 * disimpan belum ditetapkan pemilik data, jadi riwayat sengaja hanya hidup
 * selama tab ini terbuka dan diberi label demikian di UI. Kuncinya memuat ID
 * pengguna supaya riwayat tidak pernah tercampur antar akun pada satu peramban.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Jawaban, type Putaran } from '@/lib/asisten/jawaban';
import type { SessionUser } from '@/lib/types';

export interface Percakapan {
  id: string;
  judul: string;
  pada: string;
  utas: Putaran[];
}

interface Nilai {
  buka: boolean;
  bukaPanel: () => void;
  tutup: () => void;
  sibuk: boolean;
  utas: Putaran[];
  galat: string | null;
  /** Sesi habis (401): pengguna diminta masuk ulang lewat tautan, bukan dialihkan paksa. */
  sesiHabis: boolean;
  luring: boolean;
  /** `label` = teks chip yang diklik; tampil di gelembung bila berbeda dari prompt. */
  kirim: (teks: string, label?: string) => void;
  /** Mengirim ulang pertanyaan terakhir. Tidak melakukan apa-apa bila belum ada. */
  ulangi: () => void;
  batal: () => void;
  baru: () => void;
  riwayat: Percakapan[];
  muatPercakapan: (id: string) => void;
  hapusRiwayat: () => void;
  idAktif: string | null;
}

const Ctx = createContext<Nilai | null>(null);

export function useBheesa(): Nilai {
  const v = useContext(Ctx);
  if (!v) throw new Error('useBheesa dipakai di luar BheesaProvider');
  return v;
}

const MAKS_PERCAKAPAN = 20;
const kunci = (userId: string) => `bheesa:v1:${userId}`;

function bacaSimpanan(userId: string): Percakapan[] {
  try {
    const mentah = sessionStorage.getItem(kunci(userId));
    if (!mentah) return [];
    const j = JSON.parse(mentah) as unknown;
    if (!Array.isArray(j)) return [];
    // Isi lama dari versi sebelumnya dibuang daripada dirender separuh jadi.
    return j
      .filter((x): x is Percakapan => Boolean(x) && typeof (x as Percakapan).id === 'string' && Array.isArray((x as Percakapan).utas))
      .slice(0, MAKS_PERCAKAPAN);
  } catch {
    return [];
  }
}

function tulisSimpanan(userId: string, arr: Percakapan[]): void {
  try {
    sessionStorage.setItem(kunci(userId), JSON.stringify(arr.slice(0, MAKS_PERCAKAPAN)));
  } catch {
    /* kuota penuh atau penyimpanan diblokir: riwayat memang bukan data penting */
  }
}

const idBaru = () => `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const judulDari = (teks: string) => (teks.length > 48 ? `${teks.slice(0, 47)}…` : teks);

/**
 * Batas tunggu klien. Lebih lama dari batas server (`BATAS.timeoutMs`, 10 s)
 * supaya pesan yang muncul adalah penjelasan server bila server masih sempat
 * menjawab, dan batas ini hanya menangkap permintaan yang benar-benar
 * menggantung.
 */
const BATAS_TUNGGU_MS = 15_000;

export function BheesaProvider({ user, children }: { user: SessionUser; children: ReactNode }) {
  const path = usePathname();
  const [buka, setBuka] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [sesiHabis, setSesiHabis] = useState(false);
  const [luring, setLuring] = useState(false);
  const [utas, setUtas] = useState<Putaran[]>([]);
  const [riwayat, setRiwayat] = useState<Percakapan[]>([]);
  const [idAktif, setIdAktif] = useState<string | null>(null);
  const batalkan = useRef<AbortController | null>(null);
  // Konteks jawaban terakhir (modul, periode, departemen). Disimpan di ref,
  // bukan state: ia tidak pernah dirender, dan menaruhnya di state akan
  // memicu render ulang seluruh utas setiap kali satu jawaban tiba.
  const konteksTerakhir = useRef<Jawaban['konteks'] | null>(null);
  /** Pertanyaan terakhir, untuk tombol "Coba lagi". */
  const terakhir = useRef<{ teks: string; label?: string } | null>(null);
  /** Ditandai saat jawaban baru tiba; efek di bawah lalu menyimpannya ke riwayat. */
  const perluSimpan = useRef(false);
  /** Membedakan pembatalan oleh pengguna dari habis waktu. */
  const habisWaktu = useRef(false);

  useEffect(() => setRiwayat(bacaSimpanan(user.id)), [user.id]);

  useEffect(() => {
    const on = () => setLuring(false);
    const off = () => setLuring(true);
    setLuring(typeof navigator !== 'undefined' && navigator.onLine === false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  /*
   * Simpan utas aktif ke riwayat tab sesudah jawaban baru tiba.
   *
   * Sengaja di efek, bukan di dalam updater `setUtas`: updater harus murni.
   * Di Strict Mode React memanggil updater dua kali, dan efek samping di
   * dalamnya (menulis sessionStorage, mengubah state lain) ikut berjalan dua
   * kali.
   */
  useEffect(() => {
    if (!perluSimpan.current || !idAktif || utas.length === 0) return;
    perluSimpan.current = false;
    const tanpa = riwayat.filter((c) => c.id !== idAktif);
    const baru: Percakapan[] = [
      { id: idAktif, judul: judulDari(utas[0].label ?? utas[0].tanya), pada: utas[0].pada, utas },
      ...tanpa,
    ].slice(0, MAKS_PERCAKAPAN);
    tulisSimpanan(user.id, baru);
    setRiwayat(baru);
  }, [utas, idAktif, riwayat, user.id]);

  const kirim = useCallback(
    (teks: string, label?: string) => {
      const isi = teks.trim();
      if (!isi || sibuk) return;
      setGalat(null);
      setSesiHabis(false);
      const tampil = label && label.trim() !== isi ? label.trim() : undefined;
      terakhir.current = { teks: isi, label: tampil };
      const id = idAktif ?? idBaru();
      setIdAktif(id);
      const putaran: Putaran = {
        id: `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        tanya: isi,
        ...(tampil ? { label: tampil } : {}),
        pada: new Date().toISOString(),
        jawaban: null,
      };
      setUtas((u) => [...u, putaran]);
      setSibuk(true);

      const ac = new AbortController();
      batalkan.current = ac;
      // Batas waktu di sisi klien juga: tanpa ini permintaan yang menggantung
      // membuat indikator "sedang menyiapkan jawaban" berputar tanpa akhir,
      // dan pengguna tidak punya apa pun untuk diklik.
      habisWaktu.current = false;
      const jam = window.setTimeout(() => {
        habisWaktu.current = true;
        ac.abort();
      }, BATAS_TUNGGU_MS);
      const sp = new URLSearchParams(window.location.search);

      void (async () => {
        try {
          const res = await fetch('/api/bheesa', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              tanya: isi,
              konteks: {
                rute: window.location.pathname,
                periode: sp.get('periode') ?? undefined,
                // Konteks jawaban TERAKHIR di utas ini, supaya pertanyaan
                // susulan ("kalau bulan lalu?") tahu apa yang sedang dibahas.
                // Server memvalidasi ulang isinya; ini hanya petunjuk.
                lanjutan: konteksTerakhir.current ?? undefined,
              },
            }),
            signal: ac.signal,
            cache: 'no-store',
          });
          const j = (await res.json().catch(() => null)) as { ok?: boolean; jawaban?: unknown; error?: string } | null;
          if (res.status === 401) {
            // Bukan `location.assign`: pengalihan paksa memuat ulang halaman
            // dan membuang percakapan. Pengguna memilih sendiri kapan masuk ulang.
            setSesiHabis(true);
            setGalat('Sesi Anda sudah berakhir. Masuk ulang untuk melanjutkan; percakapan ini tetap tersimpan di tab ini.');
            setUtas((u) => u.filter((p) => p.id !== putaran.id));
            return;
          }
          if (!res.ok || !j?.ok) {
            setGalat(j?.error ?? 'Bheesa gagal menjawab. Coba lagi sebentar.');
            setUtas((u) => u.filter((p) => p.id !== putaran.id));
            return;
          }
          const sah = Jawaban.safeParse(j.jawaban);
          if (!sah.success) {
            setGalat('Jawaban tidak dikenali versi halaman ini. Muat ulang halaman, lalu coba lagi.');
            setUtas((u) => u.filter((p) => p.id !== putaran.id));
            return;
          }
          if (sah.data.konteks) konteksTerakhir.current = sah.data.konteks;
          perluSimpan.current = true;
          setUtas((u) => u.map((p) => (p.id === putaran.id ? { ...p, jawaban: sah.data } : p)));
        } catch (e) {
          if ((e as Error)?.name === 'AbortError') {
            setUtas((u) => u.filter((p) => p.id !== putaran.id));
            // Dibatalkan pengguna: diam saja. Habis waktu: harus dikatakan,
            // kalau tidak pertanyaannya hilang tanpa penjelasan.
            if (habisWaktu.current) setGalat('Jawabannya tidak datang dalam 15 detik. Coba lagi, atau persempit pertanyaannya.');
            return;
          }
          setGalat('Jaringan terputus. Periksa sambungan, lalu coba lagi.');
          setUtas((u) => u.filter((p) => p.id !== putaran.id));
        } finally {
          window.clearTimeout(jam);
          setSibuk(false);
          batalkan.current = null;
        }
      })();
    },
    [idAktif, sibuk],
  );

  const batal = useCallback(() => {
    habisWaktu.current = false;
    batalkan.current?.abort();
    batalkan.current = null;
    setSibuk(false);
  }, []);

  const ulangi = useCallback(() => {
    const t = terakhir.current;
    if (t) kirim(t.teks, t.label);
  }, [kirim]);

  const baru = useCallback(() => {
    batal();
    setUtas([]);
    setIdAktif(null);
    setGalat(null);
    // Percakapan baru berarti konteks lama tidak berlaku lagi; tanpa ini
    // "kalau bulan lalu?" di percakapan baru akan mewarisi modul yang salah.
    konteksTerakhir.current = null;
  }, [batal]);

  const muatPercakapan = useCallback(
    (id: string) => {
      const c = riwayat.find((x) => x.id === id);
      if (!c) return;
      batal();
      setUtas(c.utas);
      setIdAktif(c.id);
      setGalat(null);
      // Lanjutkan dari konteks jawaban terakhir percakapan yang dibuka.
      konteksTerakhir.current = [...c.utas].reverse().find((p) => p.jawaban?.konteks)?.jawaban?.konteks ?? null;
    },
    [batal, riwayat],
  );

  const hapusRiwayat = useCallback(() => {
    setRiwayat([]);
    tulisSimpanan(user.id, []);
    baru();
  }, [baru, user.id]);

  // Panel tertutup saat pindah halaman penuh /bheesa, supaya tidak dobel.
  useEffect(() => {
    if (path === '/bheesa') setBuka(false);
  }, [path]);

  const nilai = useMemo<Nilai>(
    () => ({
      buka,
      bukaPanel: () => setBuka(true),
      tutup: () => setBuka(false),
      sibuk,
      utas,
      galat,
      sesiHabis,
      luring,
      kirim,
      ulangi,
      batal,
      baru,
      riwayat,
      muatPercakapan,
      hapusRiwayat,
      idAktif,
    }),
    [buka, sibuk, utas, galat, sesiHabis, luring, kirim, ulangi, batal, baru, riwayat, muatPercakapan, hapusRiwayat, idAktif],
  );

  return <Ctx.Provider value={nilai}>{children}</Ctx.Provider>;
}
