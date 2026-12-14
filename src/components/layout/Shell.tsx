'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, CirclePlus, LogOut, Menu as MenuIcon, PanelLeftClose, ShieldQuestion, TriangleAlert } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { PERISTIWA_SEGARKAN } from '@/lib/client/api';
import { ROLE_LABEL } from '@/lib/constants';
import { inisial } from '@/lib/format';
import type { SessionUser } from '@/lib/types';
import { AngkaBadge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Dialog, DialogKonfirmasi } from '../ui/Dialog';
import { PERISTIWA_TUR_DRAWER } from '../ui/Tour';
import { IsiHalaman } from './IsiHalaman';
import { PhmLogo } from '../brand/PhmLogo';
import { menuAktif, menuUntuk, type ItemMenu } from './menu';
import { PengaturanTampilan } from './PengaturanTampilan';
import { TombolTema } from './TombolTema';
import { bukaBheesaPenuh } from '../asisten/ModePenuh';
import { HeaderAtas } from './HeaderAtas';
import { DrawerProfil } from './DrawerProfil';
import { PenjagaDiam } from './PenjagaDiam';
import { useTergulir } from './gulir';

export interface Ringkasan {
  notifikasi: number;
  validasi: number;
}

const RingkasanCtx = createContext<Ringkasan>({ notifikasi: 0, validasi: 0 });
export const useRingkasan = () => useContext(RingkasanCtx);

export function Shell({ user, departemen, peringatanPenyimpanan, ringkasan: awal, ingat, children }: {
  user: SessionUser;
  departemen: string;
  peringatanPenyimpanan?: boolean;
  ringkasan: Ringkasan;
  ingat: boolean;
  children: ReactNode;
}) {
  const path = usePathname();
  const menu = useMemo(() => menuUntuk(user), [user]);
  const aktif = menuAktif(menu, path);
  const [drawer, setDrawer] = useState(false);
  const [keluar, setKeluar] = useState(false);
  const [profil, setProfil] = useState(false);
  // REV-A3: status ciut sidebar bertahan antar halaman.
  const [ciut, setCiut] = useState(false);
  const [ringkasan, setRingkasan] = useState(awal);
  const terakhir = useRef(awal.notifikasi);
  // Hitungan notifikasi hanya diterima dari permintaan yang dimulai SETELAH
  // penandaan dibaca terakhir. Jawaban yang sudah dalam perjalanan membawa
  // angka lama dan akan membalik lencana; ini bukan soal penyimpanan, jadi
  // penjaganya memakai nomor urut permintaan, bukan tenggat waktu.
  const bacaKe = useRef(0);

  useEffect(() => {
    try {
      setCiut(localStorage.getItem('phm-sidebar') === 'ciut');
    } catch {
      /* penyimpanan diblokir: sidebar tetap terbuka */
    }
  }, []);

  const toggleSidebar = useCallback(() => {
    setCiut((v) => {
      const next = !v;
      try {
        localStorage.setItem('phm-sidebar', next ? 'ciut' : 'buka');
      } catch {
        /* abaikan */
      }
      return next;
    });
  }, []);

  const segarkan = useCallback(async () => {
    try {
      const sejak = bacaKe.current;
      const r = await fetch('/api/ringkasan', { cache: 'no-store' });
      if (!r.ok) return;
      const j = (await r.json()) as Ringkasan & { terbaru?: { id: string; title: string; reason: string }[] };
      if (bacaKe.current !== sejak) {
        // Ada penandaan dibaca selagi permintaan ini berjalan: angkanya sudah basi.
        setRingkasan((prev) => ({ ...j, notifikasi: prev.notifikasi }));
        return;
      }
      setRingkasan(j);
      // NOTIF-03: hanya notifikasi milik pengguna ini yang dimunculkan.
      if (j.notifikasi > terakhir.current && typeof Notification !== 'undefined' && Notification.permission === 'granted' && localStorage.getItem('phm-notif-browser') === '1')
        for (const n of (j.terbaru ?? []).slice(0, j.notifikasi - terakhir.current)) new Notification(n.title, { body: n.reason, tag: n.id });
      terakhir.current = j.notifikasi;
    } catch {
      /* jaringan putus: angka lama tetap dipakai */
    }
  }, []);

  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') void segarkan();
    }, 45_000);
    const aturDrawer = (e: Event) => {
      const detail = (e as CustomEvent<{ open?: boolean }>).detail;
      if (typeof detail?.open === 'boolean') setDrawer(detail.open);
    };
    const aturNotif = (e: Event) => {
      const n = (e as CustomEvent<{ notifikasi?: number }>).detail?.notifikasi;
      if (typeof n === 'number') {
        bacaKe.current += 1;
        terakhir.current = n;
        setRingkasan((r) => ({ ...r, notifikasi: n }));
      }
    };
    window.addEventListener(PERISTIWA_SEGARKAN, segarkan);
    window.addEventListener(PERISTIWA_TUR_DRAWER, aturDrawer);
    window.addEventListener('phm:notif-dibaca', aturNotif);
    return () => {
      clearInterval(t);
      window.removeEventListener(PERISTIWA_SEGARKAN, segarkan);
      window.removeEventListener(PERISTIWA_TUR_DRAWER, aturDrawer);
      window.removeEventListener('phm:notif-dibaca', aturNotif);
    };
  }, [segarkan]);

  // Cetak selalu memakai tema terang, apa pun tema layar.
  useEffect(() => {
    const el = document.documentElement;
    let gelap = false;
    const awal = () => {
      gelap = el.classList.contains('dark');
      el.classList.remove('dark');
    };
    const akhir = () => el.classList.toggle('dark', gelap);
    window.addEventListener('beforeprint', awal);
    window.addEventListener('afterprint', akhir);
    return () => {
      window.removeEventListener('beforeprint', awal);
      window.removeEventListener('afterprint', akhir);
    };
  }, []);

  const pathAwal = useRef(path);
  useEffect(() => {
    if (pathAwal.current === path) return;
    pathAwal.current = path;
    setDrawer(false);
    setProfil(false);
    void segarkan();
  }, [path, segarkan]);

  const bawah = menuBawah(menu, user);
  const badge = (x: ItemMenu) => (x.badge === 'validasi' ? ringkasan.validasi : 0);
  const melayang = useTergulir();

  return (
    <RingkasanCtx.Provider value={ringkasan}>
      <a
        href="#konten"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-tur focus:rounded-kontrol focus:bg-card focus:px-4 focus:py-3 focus:font-semibold focus:text-primary focus:shadow-pop"
      >
        Lewati ke konten utama
      </a>

      {/* ---------- Sidebar desktop ---------- */}
      <aside
        className={cn(
          'tanpa-cetak grad-sidebar-nav fixed inset-y-0 left-0 z-nav hidden flex-col bg-sidebar-nav text-sidebar-foreground shadow-sidebar desktop:flex',
          'transition-[width] duration-300 ease-out motion-reduce:transition-none',
          ciut ? 'w-sidebar-ciut' : 'w-sidebar',
        )}
      >
        {/*
          Blok logo setinggi header (h-header) supaya garis bawah blok ini dan
          garis bawah header sejajar. Tombol sembunyikan/tampilkan sidebar ada
          di sini, bukan di header. Saat ciut, blok ini hanya berisi logo dan
          logo itulah tombolnya — satu-satunya cara membuka kembali.
        */}
        <div className={cn('flex h-header shrink-0 items-center border-b border-sidebar-accent', ciut ? 'justify-center px-2' : 'gap-3 px-4')}>
          {ciut ? (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-expanded={false}
              aria-label="Tampilkan menu samping"
              title="Tampilkan menu"
              className="inline-flex size-12 items-center justify-center rounded-kontrol transition-colors hover:bg-sidebar-accent focus-visible:outline-sidebar-foreground"
            >
              <PhmLogo className="size-10" tile />
            </button>
          ) : (
            <>
              <Link href="/dashboard" className="flex min-w-0 flex-1 items-center gap-3">
                <PhmLogo className="size-10" tile />
                <span className="min-w-0 leading-tight">
                  <span className="block text-h3 font-bold">PHM-ONE</span>
                  <span className="block text-badge text-sidebar-muted">Putra Hatim Mandiri</span>
                </span>
              </Link>
              <button
                type="button"
                onClick={toggleSidebar}
                aria-expanded
                aria-label="Sembunyikan menu samping"
                title="Sembunyikan menu"
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-kontrol text-sidebar-muted transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-sidebar-foreground"
              >
                <PanelLeftClose className="size-4" aria-hidden />
              </button>
            </>
          )}
        </div>
        <nav aria-label="Menu utama" className="min-h-0 flex-1 overflow-y-auto px-2 py-1" data-tour="menu">
          <ul className="space-y-1">
            {menu.map((x) => (
              <li key={x.key}>
                <TautanMenu item={x} aktif={aktif === x.key} badge={badge(x)} ciut={ciut} />
                {x.anak && aktif === x.key && !ciut && (
                  <ul className="mt-1 space-y-1 pl-8">
                    {x.anak.map((a) => (
                      <li key={a.href}>
                        <Link
                          href={a.href}
                          aria-current={path === a.href ? 'page' : undefined}
                          className={cn(
                            'flex min-h-11 items-center rounded-kontrol px-3 text-meta hover:bg-sidebar-accent',
                            path === a.href ? 'font-semibold' : 'text-sidebar-muted',
                          )}
                        >
                          {a.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}

          </ul>
        </nav>
      </aside>

      {/* ---------- Header mobile ---------- */}
      <header
        data-melayang={melayang ? '1' : '0'}
        className="tanpa-cetak grad-header header-melayang sticky top-0 z-nav flex h-14 items-center justify-between gap-2 border-b border-header-border bg-header px-3 text-header-foreground desktop:hidden"
      >
        <Link href="/dashboard" className="flex min-h-11 min-w-0 items-center gap-2">
          <PhmLogo className="size-8" tile />
          <span className="text-h3 font-bold">PHM-ONE</span>
        </Link>
        <div className="flex items-center gap-1">
          {/*
            Urutannya sama dengan header desktop: tema, lonceng, profil. Dulu
            tombol ini hanya ada di desktop dan di HP temanya tersembunyi di
            laci Menu, sehingga pengguna HP menyimpulkan fiturnya tidak ada.
          */}
          <TombolTema className="hover:bg-header-hover focus-visible:outline-header-foreground" />
          <Link
            href="/notifikasi"
            data-tour="notifikasi"
            aria-label={`Notifikasi${ringkasan.notifikasi ? `, ${ringkasan.notifikasi} belum dibaca` : ''}`}
            className="relative inline-flex size-11 items-center justify-center rounded-kontrol hover:bg-header-hover"
          >
            <Bell className="size-5" aria-hidden />
            <AngkaBadge n={ringkasan.notifikasi} className="absolute -right-0.5 top-0.5" />
          </Link>
          <button
            type="button"
            onClick={() => setDrawer(true)}
            className="inline-flex size-11 items-center justify-center rounded-pil transition-colors hover:bg-header-hover"
          >
            <span
              aria-hidden
              className="inline-flex size-9 items-center justify-center rounded-pil bg-header-chip text-meta font-bold ring-1 ring-header-foreground/30"
            >
              {inisial(user.name)}
            </span>
            <span className="sr-only">Profil {user.name}</span>
          </button>
        </div>
      </header>

      <div
        className={cn(
          'transition-[padding] duration-300 ease-out motion-reduce:transition-none',
          ciut ? 'desktop:pl-sidebar-ciut' : 'desktop:pl-sidebar',
        )}
      >
        <HeaderAtas
          user={user}
          judul={judulHalaman(menu, aktif)}
          notifikasi={ringkasan.notifikasi}
          onBukaProfil={() => setProfil(true)}
        />
        {peringatanPenyimpanan && (
          <div role="alert" className="tanpa-cetak flex items-center justify-center gap-2 bg-brand px-4 py-2 text-center text-meta font-semibold text-primary-foreground">
            <TriangleAlert className="size-[18px] shrink-0" aria-hidden />
            Penyimpanan bersama belum dikonfigurasi. Data bisa hilang atau tidak sinkron antar pengguna.
          </div>
        )}
        {/*
          ALR-03: antrean validasi disebut di tempat yang tidak bisa dilewatkan.
          Lencana kecil di menu samping terlalu mudah terlewat, sementara panel
          yang mengapung akan menutupi kontrol. Spanduk ini ikut mengalir
          bersama halaman, dan bisa ditekan langsung ke antreannya.
        */}
        {ringkasan.validasi > 0 && !path.startsWith('/validasi') && (
          <Link
            href="/validasi"
            data-spanduk-validasi
            className="tanpa-cetak flex min-h-11 items-center justify-center gap-2 bg-status-pending-soft px-4 text-center text-meta font-semibold text-status-pending-strong hover:underline"
          >
            <ShieldQuestion className="size-[18px] shrink-0" aria-hidden />
            {ringkasan.validasi} laporan menunggu validasi Anda
            <span className="font-normal">· buka antrean</span>
          </Link>
        )}
        <main
          id="konten"
          tabIndex={-1}
          className="mx-auto w-full max-w-konten px-4 pb-[calc(var(--h-bottomnav)+5.5rem+env(safe-area-inset-bottom))] pt-4 outline-none desktop:px-8 desktop:pb-12 desktop:pt-6"
        >
          <IsiHalaman>{children}</IsiHalaman>
        </main>
      </div>

      {/* ---------- Bar bawah mobile ---------- */}
      <nav
        aria-label="Menu bawah"
        data-tour="menu"
        className="nav-bawah tanpa-cetak fixed inset-x-0 bottom-0 z-nav border-t border-nav-border bg-nav shadow-nav aman-bawah desktop:hidden"
      >
        <ul className="grid h-bottomnav grid-cols-5">
          {bawah.map((x) => {
            const on = aktif === x.key;
            if (x.key === 'new')
              return (
                <li key={x.key} className="flex justify-center">
                  <Link
                    href={x.href}
                    data-tour="new-problem"
                    aria-label="New Problem"
                    aria-current={on ? 'page' : undefined}
                    className="-mt-4 flex flex-col items-center"
                  >
                    <span className="inline-flex size-14 items-center justify-center rounded-pil border-4 border-nav-new-ring bg-primary-solid text-primary-foreground shadow-pop">
                      <CirclePlus className="size-7" aria-hidden />
                    </span>
                    {/* Labelnya kini di atas latar bar, jadi ikut warna teks bar (≥ 4.5:1). */}
                    <span className={cn('text-th font-bold', on ? 'text-nav-fg-active' : 'text-nav-fg')}>New</span>
                  </Link>
                </li>
              );
            return (
              <li key={x.key}>
                <Link
                  href={x.href}
                  data-tour={x.key === 'my' ? 'my-problem' : x.key === 'validasi' ? 'validasi' : x.key === 'mpr' ? 'mpr' : undefined}
                  aria-current={on ? 'page' : undefined}
                  className={cn(
                    'relative flex h-full flex-col items-center justify-center gap-0.5 text-th font-semibold',
                    on ? 'text-nav-fg-active' : 'text-nav-fg',
                  )}
                >
                  {/* Aktif tidak hanya lewat warna: garis 3 px di atas + pil di sekitar ikon. */}
                  {on && <span className="absolute inset-x-4 top-0 h-[3px] rounded-b-pil bg-nav-indicator" aria-hidden />}
                  <span className={cn('inline-flex items-center justify-center rounded-pil px-3 py-0.5', on && 'bg-nav-pill')}>
                    <x.icon className="size-6" aria-hidden />
                  </span>
                  <span className="whitespace-nowrap tracking-tight">{x.pendek ?? x.label}</span>
                  <AngkaBadge n={badge(x)} className="absolute left-1/2 top-1 ml-2" />
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setDrawer(true)}
              aria-expanded={drawer}
              data-tour="menu-lainnya"
              className="flex h-full w-full flex-col items-center justify-center gap-0.5 text-th font-semibold text-nav-fg"
            >
              <span className="inline-flex items-center justify-center rounded-pil px-3 py-0.5">
                <MenuIcon className="size-6" aria-hidden />
              </span>
              Menu
            </button>
          </li>
        </ul>
      </nav>

      {/* ---------- Drawer menu mobile ---------- */}
      <Dialog open={drawer} onClose={() => setDrawer(false)} title="Menu">
        <KartuUser user={user} departemen={departemen} terang />
        <ul className="mt-3 space-y-1">
          {menu.map((x) => (
            <li key={x.key}>
              {x.key === 'bheesa' ? (
                /*
                  Sama seperti entri Bheesa di sidebar desktop (REV-F2): splash
                  lalu layar penuh, bukan pindah ke halaman /bheesa. Sebelumnya
                  laci ini memakai <Link> biasa seperti menu lain, sehingga di
                  HP Bheesa terbuka tanpa splash sama sekali — perilakunya
                  berbeda dari desktop hanya karena pintu masuknya berbeda.
                  Halaman /bheesa tetap ada untuk akses langsung lewat URL.
                */
                <button
                  type="button"
                  onClick={() => {
                    setDrawer(false);
                    bukaBheesaPenuh();
                  }}
                  className={cn(
                    'flex min-h-12 w-full items-center gap-3 rounded-kontrol px-3 text-left text-body font-medium hover:bg-accent',
                    aktif === x.key && 'bg-accent font-semibold text-primary',
                  )}
                >
                  <x.icon className="size-5 shrink-0" aria-hidden />
                  <span className="flex-1">{x.label}</span>
                  <AngkaBadge n={badge(x)} />
                </button>
              ) : (
              <Link
                href={x.href}
                onClick={() => setDrawer(false)}
                aria-current={aktif === x.key ? 'page' : undefined}
                className={cn(
                  'flex min-h-12 items-center gap-3 rounded-kontrol px-3 text-body font-medium hover:bg-accent',
                  aktif === x.key && 'bg-accent font-semibold text-primary',
                )}
              >
                <x.icon className="size-5 shrink-0" aria-hidden />
                <span className="flex-1">{x.label}</span>
                <AngkaBadge n={badge(x)} />
              </Link>
              )}
              {x.anak && (
                <ul className="pl-11">
                  {x.anak.map((a) => (
                    <li key={a.href}>
                      <Link href={a.href} onClick={() => setDrawer(false)} className="flex min-h-11 items-center rounded-kontrol px-2 text-body hover:bg-accent">
                        {a.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-4 border-t border-border pt-4">
          <PengaturanTampilan onSandi={() => setDrawer(false)} />
          <Button
            variant="secondary"
            full
            icon={LogOut}
            className="mt-4"
            onClick={() => {
              setDrawer(false);
              setKeluar(true);
            }}
          >
            Keluar
          </Button>
        </div>
      </Dialog>

      <DrawerProfil
        open={profil}
        onClose={() => setProfil(false)}
        onKeluar={() => setKeluar(true)}
        user={user}
        departemen={departemen}
      />

      <DialogKonfirmasi
        open={keluar}
        onClose={() => setKeluar(false)}
        title="Keluar dari PHM-ONE?"
        aksi={
          <form action="/api/auth/keluar" method="post">
            <Button type="submit" icon={LogOut} full>
              Keluar
            </Button>
          </form>
        }
      >
        <p>Anda perlu memasukkan NIK dan kata sandi lagi untuk masuk.</p>
      </DialogKonfirmasi>

      {!ingat && <PenjagaDiam />}
    </RingkasanCtx.Provider>
  );
}

/** Judul yang tampil di header merah: label menu yang sedang aktif. */
function judulHalaman(menu: ItemMenu[], aktif: string | null) {
  return menu.find((x) => x.key === aktif)?.label ?? 'PHM-ONE';
}

function kelasMenu(on: boolean, ciut = false) {
  return cn(
    // `text-left` wajib: elemen <button> (mis. item Bheesa) memusatkan teksnya
    // sendiri, sehingga labelnya menjorok dibanding item <a> lain.
    'relative flex min-h-11 w-full items-center rounded-kontrol text-left text-formlabel transition-colors hover:bg-sidebar-accent',
    'focus-visible:outline-sidebar-foreground',
    ciut ? 'justify-center px-0' : 'gap-3 px-3',
    on && 'bg-sidebar-accent font-semibold',
  );
}

function TautanMenu({ item, aktif, badge, ciut }: { item: ItemMenu; aktif: boolean; badge: number; ciut: boolean }) {
  const isi = (
    <>
      {aktif && <span className="absolute inset-y-1 left-0 w-1 rounded-r-pil bg-brand-coral" aria-hidden />}
      <span className="relative shrink-0">
        <item.icon className="size-5" aria-hidden />
        {ciut && badge > 0 && <span className="absolute -right-1 -top-1 size-2 rounded-pil bg-brand" aria-hidden />}
      </span>
      {!ciut && (
        <>
          <span className="flex-1">{item.label}</span>
          <AngkaBadge n={badge} />
        </>
      )}
    </>
  );

  // REV-F2: Bheesa dari sidebar membuka splash lalu layar penuh, bukan
  // berpindah ke halaman /bheesa. Halaman itu tetap ada untuk akses langsung.
  if (item.key === 'bheesa')
    return (
      <button
        type="button"
        onClick={bukaBheesaPenuh}
        title={ciut ? item.label : undefined}
        aria-label={ciut ? item.label : undefined}
        className={kelasMenu(aktif, ciut)}
      >
        {isi}
      </button>
    );

  return (
    <Link
      href={item.href}
      aria-current={aktif ? 'page' : undefined}
      title={ciut ? item.label : undefined}
      aria-label={ciut ? item.label : undefined}
      data-tour={
        { new: 'new-problem', my: 'my-problem', validasi: 'validasi', mpr: 'mpr', admin: 'admin' }[item.key]
      }
      className={kelasMenu(aktif, ciut)}
    >
      {isi}
    </Link>
  );
}

function KartuUser({ user, departemen, terang }: { user: SessionUser; departemen: string; terang?: boolean }) {
  return (
    <div className={cn('flex items-center gap-3 rounded-kontrol px-3 py-2', terang && 'bg-muted')} data-testid="kartu-user">
      <span
        className={cn(
          'inline-flex size-10 shrink-0 items-center justify-center rounded-pil text-meta font-bold',
          terang ? 'bg-accent text-primary' : 'bg-sidebar-accent',
        )}
        aria-hidden
      >
        {inisial(user.name)}
      </span>
      <div className="min-w-0 leading-snug">
        <p className="truncate text-formlabel font-semibold">{user.name}</p>
        <p className={cn('truncate text-badge uppercase tracking-wide', terang ? 'text-muted-foreground' : 'text-sidebar-muted')}>{ROLE_LABEL[user.role]}</p>
        <p className={cn('truncate text-badge leading-normal', terang ? 'text-muted-foreground' : 'text-sidebar-muted')}>{departemen}</p>
      </div>
    </div>
  );
}

/** Slot bar bawah: Dashboard · Problem · (＋ New | MPR) · My Problem/Validasi · Menu. */
function menuBawah(menu: ItemMenu[], u: SessionUser): ItemMenu[] {
  const ambil = (k: string) => menu.find((x) => x.key === k);
  const tengah = u.role === 'PIMPINAN' ? ambil('mpr') : ambil('new');
  const keempat = u.role === 'KADEPT' || u.role === 'PIMPINAN' ? ambil('validasi') : (ambil('my') ?? ambil('jarwo'));
  return [ambil('dashboard'), ambil('reports'), tengah, keempat].filter((x): x is ItemMenu => Boolean(x));
}


