/** Galat layanan yang dipetakan ke status HTTP oleh /api/aksi. */
export class GalatLayanan extends Error {
  constructor(
    readonly status: number,
    pesan: string,
    readonly fields?: Record<string, string>,
  ) {
    super(pesan);
    this.name = 'GalatLayanan';
  }
}

export const tidakDitemukan = (apa: string) => new GalatLayanan(404, `${apa} tidak ditemukan.`);
export const tidakSah = (pesan: string, fields?: Record<string, string>) => new GalatLayanan(422, pesan, fields);
export const konflik = (pesan: string) => new GalatLayanan(409, pesan);
