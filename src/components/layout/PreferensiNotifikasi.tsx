'use client';

import { BellRing, Info, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { panggilAksi } from '@/lib/client/api';
import { NOTIF_LABEL } from '@/lib/constants';
import type { Notification as Notif } from '@/lib/types';
import { Button } from '../ui/Button';
import { Card, Catatan } from '../ui/Layout';
import { useToast } from '../ui/Toast';

/** NOTIF-03 & NOTIF-04 */
export function PreferensiNotifikasi({ awal, wajib, jenis }: { awal: Notif['type'][]; wajib: Notif['type'][]; jenis: Notif['type'][] }) {
  const toast = useToast();
  const [mati, setMati] = useState(new Set(awal));
  const [sibuk, setSibuk] = useState(false);
  const [browser, setBrowser] = useState<'memuat' | 'tidak-didukung' | 'mati' | 'aktif' | 'ditolak'>('memuat');

  useEffect(() => {
    if (typeof Notification === 'undefined') setBrowser('tidak-didukung');
    else if (Notification.permission === 'denied') setBrowser('ditolak');
    else setBrowser(Notification.permission === 'granted' && localStorage.getItem('phm-notif-browser') === '1' ? 'aktif' : 'mati');
  }, []);

  async function aktifkan() {
    const izin = await Notification.requestPermission();
    if (izin === 'granted') {
      localStorage.setItem('phm-notif-browser', '1');
      setBrowser('aktif');
      toast('Notifikasi browser aktif');
    } else setBrowser(izin === 'denied' ? 'ditolak' : 'mati');
  }

  async function simpan() {
    setSibuk(true);
    const h = await panggilAksi('notifikasi.preferensi', { disabled: [...mati] });
    setSibuk(false);
    toast(h.ok ? 'Preferensi disimpan' : h.error, h.ok ? 'sukses' : 'galat');
  }

  return (
    <div className="space-y-4">
      <Card title="Notifikasi browser" desc="Hanya notifikasi milik Anda, selama aplikasi terbuka.">
        {browser === 'aktif' ? (
          <Button
            variant="secondary"
            icon={BellRing}
            onClick={() => {
              localStorage.removeItem('phm-notif-browser');
              setBrowser('mati');
            }}
          >
            Matikan notifikasi browser
          </Button>
        ) : browser === 'ditolak' ? (
          <Catatan icon={Info}>Izin ditolak oleh browser. Ubah lewat pengaturan situs di browser Anda.</Catatan>
        ) : browser === 'tidak-didukung' ? (
          <Catatan icon={Info}>Browser ini tidak mendukung notifikasi.</Catatan>
        ) : (
          <Button variant="outline-primary" icon={BellRing} disabled={browser === 'memuat'} onClick={aktifkan}>
            Aktifkan notifikasi
          </Button>
        )}
      </Card>
      <Card title="Jenis notifikasi" desc="Validasi dan Ditugaskan tidak bisa dimatikan.">
        <ul className="mb-4 divide-y divide-border">
          {jenis.map((t) => {
            const kunci = wajib.includes(t);
            return (
              <li key={t}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 py-1 text-body">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-[var(--primary-solid)]"
                    checked={kunci || !mati.has(t)}
                    disabled={kunci}
                    onChange={(e) =>
                      setMati((m) => {
                        const n = new Set(m);
                        if (e.target.checked) n.delete(t);
                        else n.add(t);
                        return n;
                      })
                    }
                  />
                  <span>
                    {NOTIF_LABEL[t]} {kunci && <span className="text-meta text-muted-foreground">(selalu aktif)</span>}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <Button icon={Save} loading={sibuk} loadingText="Menyimpan…" onClick={simpan}>
          Simpan Preferensi
        </Button>
      </Card>
    </div>
  );
}
