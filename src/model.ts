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

/**
 * Hasil evaluasi model V3.2. Disalin dari output notebook
 * training/Smart_Wheelchair_IoT_ML_V3_2_Lengkap.ipynb (Bab 5, 6, 8, 9, 10).
 * Angka test memakai prediksi C++ hard vote yang sama persis dengan model_jalan.h.
 */
export const EVAL = {
  dataset: {
    rows: 4176,
    train: 2411,
    trainSmote: 2829,
    val: 745,
    test: 840,
    split: 'Blocked chronological split + gap 10 baris (anti data leakage), SMOTE 1:1:1 hanya di train',
    sources: '9 file CSV rekaman nyata (3 kelas × 3 kecepatan PWM 105/135/165)',
  },
  /** Test set, macro average */
  test: { accuracy: 0.9798, precision: 0.9822, recall: 0.9789, f1: 0.9804, support: 840 },
  f1: { train: 0.9866, val: 0.9492, test: 0.9804, lopo: 0.9651 },
  /** Baris = label aktual, kolom = prediksi; urutan normal, bergelombang, berlubang */
  confusion: [
    [232, 3, 2],
    [0, 324, 2],
    [0, 10, 267],
  ],
  perClass: {
    normal: { precision: 1.0, recall: 0.9789, f1: 0.9893, support: 237 },
    bergelombang: { precision: 0.9614, recall: 0.9939, f1: 0.9774, support: 326 },
    berlubang: { precision: 0.9852, recall: 0.9639, f1: 0.9745, support: 277 },
  },
  /** Leave-one-PWM-out: latih di 2 kecepatan, uji di kecepatan yang tidak pernah dilihat */
  lopo: [
    { speed: 'PWM 105', f1: 0.9494 },
    { speed: 'PWM 135', f1: 0.9883 },
    { speed: 'PWM 165', f1: 0.9577 },
  ],
  benchmark: [
    { model: 'Dummy baseline', train: 0.1667, val: 0.1439, test: 0.1467, lopo: 0.1466, acc: 0.2821, edge: 'Sedang' },
    { model: 'Logistic Regression (scaled)', train: 0.96, val: 0.9242, test: 0.957, lopo: 0.9375, acc: 0.9583, edge: 'Sedang' },
    { model: 'SVM RBF (scaled)', train: 0.9802, val: 0.9158, test: 0.9761, lopo: 0.9568, acc: 0.9762, edge: 'Berat, perlu scaler' },
    { model: 'KNN k=7 (scaled)', train: 0.9791, val: 0.9039, test: 0.9526, lopo: 0.9397, acc: 0.9512, edge: 'Berat, perlu scaler' },
    { model: 'MLP Neural Net (scaled)', train: 0.9965, val: 0.9142, test: 0.9794, lopo: 0.9592, acc: 0.9786, edge: 'Berat, perlu scaler' },
    { model: 'Decision Tree (d=6)', train: 0.9876, val: 0.9244, test: 0.9685, lopo: 0.9593, acc: 0.9679, edge: 'Ya (< 5 KB)' },
    { model: 'ExtraTrees (30, d=7)', train: 0.9728, val: 0.91, test: 0.9671, lopo: 0.9489, acc: 0.9679, edge: 'Sedang' },
    { model: 'HistGradientBoosting', train: 1.0, val: 0.9512, test: 0.978, lopo: 0.964, acc: 0.9774, edge: 'Sedang' },
    { model: 'RF Edge V3.2 (30, d=6)', train: 0.9866, val: 0.9492, test: 0.9826, lopo: 0.9685, acc: 0.9821, edge: 'Ya (54 KB)', chosen: true },
  ],
  featureSets: [
    { name: 'F12: 5 fitur simetris (dipakai)', n: 5, val: 0.9492, test: 0.9826, lopo: 0.9685, chosen: true },
    { name: 'Tanpa orientasi', n: 4, val: 0.9459, test: 0.9827, lopo: 0.9666 },
    { name: 'Fisika + rasio', n: 5, val: 0.9428, test: 0.9873, lopo: 0.9643 },
    { name: 'Murni fisika + P2P', n: 4, val: 0.8938, test: 0.9591, lopo: 0.9327 },
    { name: 'Tanpa rasio kecepatan', n: 4, val: 0.8927, test: 0.9667, lopo: 0.9318 },
    { name: '3 fitur inti', n: 3, val: 0.8902, test: 0.9692, lopo: 0.9297 },
  ],
  stress: {
    raw: { passed: 11, total: 12 },
    system: { passed: 12, total: 12 },
    note: 'Satu skenario (start awal stabil) terbaca bergelombang oleh model mentah dengan confidence 53%; guardrail confidence 60% di ESP32-S3 menahannya tetap Normal.',
  },
  hysteresis: 'Batas kecepatan baru turun setelah 4 prediksi berturut-turut (±0,4 s, confidence ≥ 60%) dan naik lagi setelah 15 prediksi Normal (±1,5 s). PWM berubah bertahap -15/+4 tiap 50 ms.',
} as const;

export const NOTEBOOK_URL = 'https://colab.research.google.com/drive/1Q4uPFf-HIfhhcroqPcl_CnibUmRvBvVI';
