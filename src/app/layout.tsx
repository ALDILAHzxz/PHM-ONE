import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'DPR-MPR · PT Putra Hatim Mandiri', template: '%s · DPR-MPR' },
  description: 'Daily/Monthly Problem Report PT Putra Hatim Mandiri (prototipe).',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

/** Diterapkan sebelum render pertama agar tidak berkedip (UI-06). */
const SKRIP_TAMPILAN = `
(function(){try{
var t=localStorage.getItem('phm-tema')||'terang';
if(t==='gelap'||(t==='sistem'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark');
document.documentElement.dataset.teks=localStorage.getItem('phm-teks')||'normal';
}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SKRIP_TAMPILAN }} />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
