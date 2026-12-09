import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'PHM-ONE · PT Putra Hatim Mandiri', template: '%s · PHM-ONE' },
  description: 'Daily/Monthly Problem Report PT Putra Hatim Mandiri (prototipe).',
  applicationName: 'PHM-ONE',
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

/**
 * Membuang atribut yang disuntikkan ekstensi pengisi formulir sebelum React
 * hidrasi. **Hanya di development.**
 *
 * Gejalanya: indikator Dev Tools Next.js menunjukkan "1 Issue" berisi
 * "A tree hydrated but some attributes of the server rendered HTML didn't
 * match the client properties". Penyebabnya bukan aplikasi ini — ekstensi
 * seperti pengelola kata sandi dan pengisi formulir menambahkan
 * `fdprocessedid` ke `<button>`/`<input>` sesudah HTML sampai tapi sebelum
 * bundel React jalan, lalu React melihat atribut yang tidak ada di HTML
 * servernya. Di profil browser tanpa ekstensi aplikasinya bersih; itu dijaga
 * oleh `tests/e2e/hidrasi.spec.ts`.
 *
 * Dipilih dibanding menyebar `suppressHydrationWarning`: tidak ada satu
 * komponen input bersama di proyek ini, sehingga menekan peringatannya berarti
 * menambah prop itu di ~70 tempat render — dan penekanan yang tidak lengkap
 * tidak menghilangkan peringatannya sama sekali, karena React melaporkan satu
 * galat untuk seluruh pohon. Satu berkas ini menyelesaikannya utuh.
 *
 * Pengamatnya dilepas sesudah halaman selesai memuat supaya tidak terus
 * berebut atribut dengan ekstensinya sepanjang sesi; sesudah hidrasi, atribut
 * itu tidak lagi menimbulkan apa pun. Build produksi tidak memuat skrip ini:
 * React tidak membandingkan atribut di luar development.
 */
const SKRIP_BERSIH_EKSTENSI = `
(function(){try{
var A='fdprocessedid';
function buang(n){if(n&&n.nodeType===1&&n.hasAttribute(A))n.removeAttribute(A);}
/* Satu sapuan per batch mutasi, bukan satu per rekaman: selama hidrasi
   rekamannya ratusan, dan querySelectorAll penuh untuk tiap rekaman terasa. */
function sapu(){var s=document.querySelectorAll('['+A+']');for(var i=0;i<s.length;i++)buang(s[i]);}
var o=new MutationObserver(function(m){var p=false;for(var i=0;i<m.length;i++){if(m[i].type==='attributes')buang(m[i].target);else p=true;}if(p)sapu();});
o.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:[A]});
addEventListener('load',function(){setTimeout(function(){o.disconnect();},2000);});
}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SKRIP_TAMPILAN }} />
        {process.env.NODE_ENV !== 'production' && <script dangerouslySetInnerHTML={{ __html: SKRIP_BERSIH_EKSTENSI }} />}
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
