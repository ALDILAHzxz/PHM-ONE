import 'server-only';
import { ROLE_LABEL } from '@/lib/constants';
import {
  anggotaDepartemen, namaDepartemen, opsiDepartemen, opsiKategori, opsiLokasi, opsiMesin, opsiPic, opsiSection,
} from '@/lib/data/repositories/master';
import type { SessionUser } from '@/lib/types';
import type { DataForm } from './FormLaporan';

/**
 * `pelaporId` diisi bila pengguna boleh melapor atas nama anggota tim (DPR-FORM-02).
 * `pelapor` mengisi blok identitas terlipat di form (FRM-02).
 */
export function dataForm(user: SessionUser, departmentId: string, pelaporId?: string): DataForm {
  return {
    departemen: { id: departmentId, name: namaDepartemen(departmentId) },
    pelapor: { nama: user.name, nik: user.nik, peran: ROLE_LABEL[user.role] },
    section: opsiSection().filter((s) => s.induk === departmentId),
    lokasi: opsiLokasi(),
    mesin: opsiMesin(),
    kategori: opsiKategori(),
    departemenPic: opsiDepartemen(),
    pic: opsiPic(),
    anggota: pelaporId
      ? anggotaDepartemen(departmentId)
          .filter((u) => u.id !== pelaporId)
          .map((u) => ({ value: u.id, label: u.name }))
      : null,
  };
}
