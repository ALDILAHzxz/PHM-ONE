import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'DPR-MPR · PT Putra Hatim Mandiri', template: '%s · DPR-MPR' },
  description: 'Daily/Monthly Problem Report PT Putra Hatim Mandiri (prototipe).',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

/**
 * Diterapkan sebelum render pertama agar tidak berkedip (UI-06). Nilai lama di
 * luar terang/gelap (mis. 'sistem') dinormalkan ke 'terang' dan disimpan (FIX-13).
 */
const SKRIP_TAMPILAN = `
(function(){try{
var t=localStorage.getItem('phm-tema');
if(t!=='terang'&&t!=='gelap'){t='terang';localStorage.setItem('phm-tema',t);}
if(t==='gelap')document.documentElement.classList.add('dark');
var u=localStorage.getItem('phm-teks');
if(u!=='normal'&&u!=='besar'){u='normal';localStorage.setItem('phm-teks',u);}
document.documentElement.dataset.teks=u;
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
