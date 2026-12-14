import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';

/**
 * Semua warna adalah CSS variable dari globals.css (palet PHM-ONE). Dilarang
 * menulis hex di className. Bagian bertanda "legacy" hanya dipakai modul lama
 * PHM One; nilainya didefinisikan di src/legacy/legacy.css (kelas .legacy).
 */
const status = (nama: string) => ({
  DEFAULT: `var(--status-${nama})`,
  strong: `var(--status-${nama}-strong)`,
  soft: `var(--status-${nama}-soft)`,
});

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      screens: { desktop: '1024px' },
      colors: {
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        card: 'var(--card)',
        muted: { DEFAULT: 'var(--muted)', foreground: 'var(--muted-foreground)' },
        // Teks meta sekunder (umur laporan). Bukan `meta` saja: nama itu sudah
        // dipakai ukuran huruf `text-meta`.
        'meta-fg': 'var(--text-meta)',
        border: 'var(--border)',
        'border-kuat': 'var(--border-kuat)',
        accent: 'var(--accent)',
        primary: {
          DEFAULT: 'var(--primary)',
          solid: 'var(--primary-solid)',
          hover: 'var(--primary-hover)',
          active: 'var(--primary-active)',
          foreground: 'var(--primary-foreground)',
        },
        ring: 'var(--ring)',
        overlay: 'var(--overlay)',
        sidebar: {
          DEFAULT: 'var(--sidebar)',
          2: 'var(--sidebar-2)',
          accent: 'var(--sidebar-accent)',
          foreground: 'var(--sidebar-foreground)',
          muted: 'var(--sidebar-muted)',
          nav: 'var(--sidebar-nav)',
        },
        demo: { DEFAULT: 'var(--demo)', foreground: 'var(--demo-foreground)' },
        // Bar bawah mobile (revisi tahap 2, 1b).
        nav: {
          DEFAULT: 'var(--nav-bg)',
          fg: 'var(--nav-fg)',
          'fg-active': 'var(--nav-fg-active)',
          indicator: 'var(--nav-indicator)',
          pill: 'var(--nav-pill)',
          border: 'var(--nav-border)',
          'new-ring': 'var(--nav-new-ring)',
        },
        header: {
          DEFAULT: 'var(--header)',
          2: 'var(--header-2)',
          hover: 'var(--header-hover)',
          chip: 'var(--header-chip)',
          foreground: 'var(--header-foreground)',
          border: 'var(--header-border)',
        },
        status: {
          open: status('open'),
          progress: status('progress'),
          waiting: status('waiting'),
          pending: status('pending'),
          completed: status('completed'),
          cancelled: status('cancelled'),
          rejected: status('rejected'),
          overdue: status('overdue'),
        },
        chart: {
          1: 'var(--chart-1)',
          2: 'var(--chart-2)',
          3: 'var(--chart-3)',
          4: 'var(--chart-4)',
          5: 'var(--chart-5)',
          6: 'var(--chart-6)',
          7: 'var(--chart-7)',
        },
        brand: {
          DEFAULT: 'var(--brand)',
          hover: 'var(--brand-hover)',
          strong: 'var(--brand-strong)',
          soft: 'var(--brand-soft)',
          coral: 'var(--brand-coral)',
          peach: 'var(--brand-peach)',
          // legacy
          pekat: 'var(--brand-pekat)',
          muda: 'var(--brand-muda)',
          redup: 'var(--brand-redup)',
          teks: 'var(--brand-teks)',
          aksen: 'var(--brand-aksen)',
        },
        // legacy
        latar: 'var(--latar)',
        kartu: 'var(--kartu)',
        'kartu-dalam': 'var(--kartu-dalam)',
        navy: 'var(--navy)',
        teks: 'var(--teks)',
        redup: 'var(--redup)',
        garis: 'var(--garis)',
        'garis-kuat': 'var(--garis-kuat)',
        aman: { DEFAULT: 'var(--aman)', latar: 'var(--aman-latar)', teks: 'var(--aman-teks)' },
        waspada: {
          DEFAULT: 'var(--waspada)',
          latar: 'var(--waspada-latar)',
          teks: 'var(--waspada-teks)',
        },
        kritis: { DEFAULT: 'var(--kritis)', latar: 'var(--kritis-latar)', teks: 'var(--kritis-teks)' },
        netral: { DEFAULT: 'var(--netral)', latar: 'var(--netral-latar)', teks: 'var(--netral-teks)' },
      },
      borderRadius: {
        DEFAULT: '0.5rem',
        kontrol: '10px',
        kartu: '18px',
        modal: '20px',
        sheet: '24px',
        pil: '999px',
      },
      boxShadow: {
        kartu: 'var(--shadow-card)',
        pop: 'var(--shadow-pop)',
        modal: 'var(--shadow-modal)',
        nav: 'var(--nav-shadow)',
        sidebar: 'var(--sidebar-bayang)',
      },
      spacing: {
        shell: 'var(--h-shell)',
        pita: 'var(--h-pita)',
        navbar: 'var(--h-navbar)',
        sidebar: 'var(--w-sidebar)',
        'sidebar-ciut': 'var(--w-sidebar-ciut)',
        header: 'var(--h-header)',
        bottomnav: 'var(--h-bottomnav)',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          '"Helvetica Neue"',
          '"Noto Sans"',
          'Arial',
          'sans-serif',
        ],
        mono: ['ui-monospace', '"SF Mono"', 'Menlo', 'Consolas', 'monospace'],
      },
      fontSize: {
        badge: ['0.8125rem', { lineHeight: '1' }],
        th: ['0.8125rem', { lineHeight: '1.4' }],
        meta: ['0.875rem', { lineHeight: '1.45' }],
        formlabel: ['0.9375rem', { lineHeight: '1.4' }],
        body: ['1rem', { lineHeight: '1.55' }],
        h3: ['1.0625rem', { lineHeight: '1.35' }],
        h2: ['1.25rem', { lineHeight: '1.3' }],
        'h1-hp': ['1.5rem', { lineHeight: '1.25' }],
        h1: ['1.75rem', { lineHeight: '1.25' }],
        angka: ['2rem', { lineHeight: '1.1' }],
        // legacy
        mini: ['0.75rem', { lineHeight: '1.35' }],
        label: ['0.8125rem', { lineHeight: '1.4' }],
        isi: ['0.9375rem', { lineHeight: '1.45' }],
        judul: ['1.375rem', { lineHeight: '1.25' }],
        kpi: ['1.75rem', { lineHeight: '1.1' }],
      },
      maxWidth: { konten: '80rem', form: '45rem', baca: '72ch' },
      transitionTimingFunction: { panel: 'cubic-bezier(.22,.61,.36,1)' },
      zIndex: { nav: '40', fab: '40', shell: '60', drawer: '70', toast: '90', tur: '100' },
    },
  },
  plugins: [
    plugin(({ addVariant }) => {
      // Cukup lebar untuk tabel penuh, memperhitungkan mode teks Besar.
      addVariant('lebar', [
        '@media (min-width: 1360px) { html:not([data-teks="besar"]) & }',
        '@media (min-width: 1640px) { & }',
      ]);
    }),
  ],
};

export default config;
