import type { TerrainClass, ToFZone } from './types/contract';

/** Ambang dari proposal (nilai awal — disesuaikan hasil uji). */
export const CONFIG = {
  /** Data / prediksi lebih tua dari ini ditandai STALE (SW-11) */
  staleMs: 1500,
  /** Buffer grafik accelerometer (SW-05: >= 30 s) */
  accelBufferS: 30,
  /** Rate tampilan dari bridge */
  displayHz: 10,
  maxRpm: 120,
  /** ToF zona (mm): > 500 aman, 250–500 waspada, <= 250 berhenti */
  tof: { safeMm: 500, stopMm: 250, maxRangeMm: 2000 },
  /** Jendela perhitungan fitur (std/mean) untuk panel Data Fitur */
  featureWindowMs: 1000,
  /** MPU6050 rentang ±2 g: 16384 LSB = 1 g. Dipakai mengubah m/s² -> LSB. */
  imuLsbPerG: 16384,
  speedCapPct: { NORMAL: 100, BERGELOMBANG: 60, BERLUBANG: 40, INVALID: 30, STOP: 0 },
} as const;

export const TERRAIN_META: Record<TerrainClass, { label: string; color: string; bar: string; desc: string }> = {
  NORMAL: { label: 'Normal', color: '#107441', bar: '#07e952', desc: 'Permukaan relatif rata' },
  BERGELOMBANG: { label: 'Bergelombang', color: '#dba306', bar: '#dba306', desc: 'Relief berulang' },
  BERLUBANG: { label: 'Berlubang', color: '#d92828', bar: '#d92828', desc: 'Cekungan terkontrol' },
};

/** Keterangan model di halaman Evaluasi ML (sesuai desain; sesuaikan bila model berubah). */
export const MODEL_SPEC = {
  name: 'Random Forest Edge AI',
  desc: 'Algoritma klasifikasi berbasis ensemble decision trees yang dioptimalkan untuk perangkat edge.',
  trees: 25,
  platform: 'ESP32-S3',
  /** Batas PWM per kelas jalan */
  maxPwm: { NORMAL: 185, BERGELOMBANG: 130, BERLUBANG: 90 } as Record<TerrainClass, number>,
} as const;

export const ZONE_META: Record<ToFZone, { label: string; color: string }> = {
  AMAN: { label: 'Aman', color: '#107441' },
  WASPADA: { label: 'Waspada', color: '#dba306' },
  BERHENTI: { label: 'Berhenti', color: '#d92828' },
  INVALID: { label: 'Tidak valid', color: '#94a3b8' },
};

export function zoneFromMm(mm: number | null, ok: boolean): ToFZone {
  if (!ok || mm == null) return 'INVALID';
  if (mm <= CONFIG.tof.stopMm) return 'BERHENTI';
  if (mm <= CONFIG.tof.safeMm) return 'WASPADA';
  return 'AMAN';
}
