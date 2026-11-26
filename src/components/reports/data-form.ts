import 'server-only';
import {
  anggotaDepartemen, namaDepartemen, opsiDepartemen, opsiKategori, opsiLokasi, opsiMesin, opsiPic, opsiSection,
} from '@/lib/data/repositories/master';
import type { DataForm } from './FormLaporan';

/** `pelaporId` diisi bila pengguna boleh melapor atas nama anggota tim (DPR-FORM-02). */
export function dataForm(departmentId: string, pelaporId?: string): DataForm {
  return {
    departemen: { id: departmentId, name: namaDepartemen(departmentId) },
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
