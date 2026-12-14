/**
 * Identitas model Edge AI yang sedang terpasang di ESP32-S3.
 * Sumber: firmware/esp32_s3_v3_edge_ai/model_jalan.h (header hasil ekspor notebook V3.2).
 * Firebase /live tidak membawa versi model, jadi histori prediksi diberi label dari sini.
 * Ganti nilai ini setiap kali model_jalan.h baru di-upload ke ESP32-S3.
 */
export const ACTIVE_MODEL = {
  id: 'rf-edge-v3.2',
  name: 'Random Forest Edge AI',
  version: 'V3.2',
  trees: 30,
  maxDepth: 6,
  minSamplesLeaf: 8,
  sizeKb: 56.4,
  platform: 'ESP32-S3',
  features: ['tof_std_max', 'tof_std_mean', 'acc_std_magnitude', 'orientation_magnitude', 'acc_std_per_speed'],
} as const;

/** Label singkat untuk id model yang pernah dipakai (dipakai halaman Histori). */
export const MODEL_LABELS: Record<string, string> = {
  'rf-edge-v3.2': 'RF Edge V3.2 · 30 trees, depth 6',
};
