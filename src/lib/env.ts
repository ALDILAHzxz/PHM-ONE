/** Dibaca saat dipanggil (bukan saat modul dimuat) agar uji bisa mengubahnya. */
export const isDemoMode = () => process.env.DEMO_MODE === 'true';

/** Modul lama PHM One (AGENTS.md §3.6). */
export const isFeatureManufaktur = () => process.env.NEXT_PUBLIC_FEATURE_MANUFAKTUR === 'true';
