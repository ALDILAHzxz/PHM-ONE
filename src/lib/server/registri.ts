import 'server-only';
import { z } from 'zod';
import { mulaiSesi, klaimSesi } from '../auth/session';
import { skemaGantiSandi } from '../auth/sandi-aturan';
import { simpanPreferensi, tandaiDibaca } from '../data/repositories/notifications';
import { db } from '../data/store';
import * as V from '../report/validation';
import * as A from '../admin/validation';
import * as D from '../services/admin';
import * as P from '../po/validation';
import { gantiSandi } from '../services/auth';
import { petakan } from '../services/jarwo';
import * as S from '../services/lain';
import * as O from '../services/po';
import * as L from '../services/reports';
import type { Notification } from '../types';
import { NOTIF_LABEL } from '../constants';
import { aksi, type DefAksi } from './def';
import { tidakSah } from './galat';
import type { NamaAksi } from './nama-aksi';

const url = z.string().trim().max(300).regex(/^https?:\/\/[^\s]+$/, 'URL harus diawali http:// atau https://.');
const skemaPengaturan = z.object({
  webhookUrl: url.or(z.literal('')),
  groupTarget: z.string().trim().max(100),
  baseUrl: url.or(z.literal('')),
  kritisH2Jarwo: z.boolean(),
});

/**
 * Semua aksi tulis. Setiap layanan memanggil assertCan() dan mengambil pelaku
 * dari `user` (sesi), tidak pernah dari isi permintaan.
 */
export const REGISTRI: Record<NamaAksi, DefAksi> = {
  'notifikasi.baca': aksi(z.object({ id: z.string().optional() }), (u, i) => tandaiDibaca(u, i.id)),
  'notifikasi.preferensi': aksi(z.object({ disabled: z.array(z.enum(Object.keys(NOTIF_LABEL) as [Notification['type']])) }), (u, i) =>
    simpanPreferensi(u, i.disabled),
  ),
  'sandi.ganti': aksi(skemaGantiSandi, async (u, i) => {
    const galat = gantiSandi(u.id, i.lama, i.baru);
    if (galat) throw tidakSah(galat, { lama: galat });
    // Versi sesi naik: terbitkan token baru untuk perangkat ini.
    await mulaiSesi(db().users.find((x) => x.id === u.id)!, (await klaimSesi())?.ingat ?? false);
  }),
  // Dicatat saat tur terbuka sendiri, bukan saat ditutup. Pengguna yang
  // mengabaikannya (muat ulang, pindah halaman, tutup tab) tetap terhitung
  // sudah ditawari, jadi tur tidak menyapanya lagi di login berikutnya.
  'tur.ditampilkan': aksi(z.object({}), (u) => {
    const x = db().users.find((y) => y.id === u.id);
    if (x && !x.onboardingShownAt) x.onboardingShownAt = new Date().toISOString();
  }),
  'tur.selesai': aksi(z.object({}), (u) => {
    const x = db().users.find((y) => y.id === u.id);
    if (!x) return;
    const t = new Date().toISOString();
    x.onboardingShownAt ??= t;
    x.onboardingCompletedAt = t;
  }),

  'report.create': aksi(V.skemaLaporanBaru, (u, i) => L.buatLaporan(u, i)),
  'report.update': aksi(V.skemaLaporanUbah, (u, i) => L.ubahLaporan(u, i)),
  'report.start': aksi(V.skemaId, (u, i) => L.mulaiTangani(u, i.id, i.versi)),
  'report.wait': aksi(V.skemaTunggu, (u, i) => L.tandaiMenunggu(u, i.id, i.waitingReason, i.versi)),
  'report.resume': aksi(V.skemaId, (u, i) => L.lanjutkan(u, i.id, i.versi)),
  'report.saveHandling': aksi(V.skemaPenanganan, (u, i) => L.simpanPenanganan(u, i)),
  'report.submit': aksi(V.skemaPenanganan, (u, i) => L.ajukanSelesai(u, i)),
  'report.validate': aksi(V.skemaValidasi, (u, i) => L.validasi(u, i.id, i.komentar, i.versi)),
  'report.reject': aksi(V.skemaTolak, (u, i) => L.tolak(u, i.id, i.komentar, i.versi)),
  'report.cancel': aksi(V.skemaBatal, (u, i) => L.batalkan(u, i.id, i.alasan, i.versi)),
  'report.archive': aksi(V.skemaId, (u, i) => L.arsipkan(u, i.id, i.versi)),
  'report.correct': aksi(V.skemaKoreksi, (u, i) => L.koreksi(u, i)),
  'media.add': aksi(V.skemaTambahMedia, (u, i) => L.tambahMedia(u, i.reportId, i.media)),
  'jarwo.map': aksi(z.object({ id: z.string(), departmentId: z.string().min(1, 'Pilih departemen.') }), (u, i) => petakan(u, i.id, i.departmentId)),
  'admin.master.save': aksi(A.skemaMaster, (u, i) => D.simpanMaster(u, i)),
  'admin.master.status': aksi(A.skemaMasterStatus, (u, i) => D.statusMaster(u, i.tipe, i.id, i.status)),
  'admin.master.delete': aksi(A.skemaMasterHapus, (u, i) => D.hapusMaster(u, i.tipe, i.id)),
  'admin.user.save': aksi(A.skemaPengguna, (u, i) => D.simpanPengguna(u, i)),
  'admin.user.status': aksi(z.object({ id: z.string(), status: z.enum(['ACTIVE', 'INACTIVE']) }), (u, i) => D.statusPengguna(u, i.id, i.status)),
  'admin.user.unlock': aksi(z.object({ id: z.string() }), (u, i) => D.bukaKunci(u, i.id)),
  'admin.user.reset': aksi(z.object({ id: z.string() }), (u, i) => D.resetSandi(u, i.id)),
  'admin.settings.save': aksi(skemaPengaturan, (u, i) => S.simpanPengaturan(u, i)),
  'admin.data.reset': aksi(z.object({ konfirmasi: z.literal('RESET') }), (u) => S.resetDataDemo(u)),
  'admin.settings.test': aksi(skemaPengaturan, (u, i) => S.ujiPengaturan(u, i)),
  'reaction.toggle': aksi(V.skemaId, (u, i) => S.apresiasi(u, i.id)),
  'subscription.toggle': aksi(V.skemaId.extend({ picUserId: z.string().max(60) }), (u, i) => S.langganan(u, i.id, i.picUserId)),
  'po.create': aksi(P.skemaPoBaru, (u, i) => O.buatPo(u, i)),
  'po.update': aksi(P.skemaPoUbah, (u, i) => O.ubahPo(u, i)),
  'po.status': aksi(P.skemaPoStatus, (u, i) => O.statusPo(u, i.id, i.status)),
  'media.remove': aksi(z.object({ reportId: z.string(), mediaId: z.string() }), (u, i) => L.hapusMedia(u, i.reportId, i.mediaId)),
};
