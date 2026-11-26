import type { z } from 'zod';
import type { SessionUser } from '../types';

export interface DefAksi {
  skema: z.ZodType;
  jalan: (user: SessionUser, isi: unknown) => unknown | Promise<unknown>;
}

/** Mengikat skema dengan pelaksana bertipe; isi sudah lolos skema sebelum `jalan`. */
export function aksi<S extends z.ZodType>(skema: S, jalan: (user: SessionUser, isi: z.output<S>) => unknown | Promise<unknown>): DefAksi {
  return { skema, jalan: jalan as DefAksi['jalan'] };
}
