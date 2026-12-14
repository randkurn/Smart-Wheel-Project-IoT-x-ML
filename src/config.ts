import type { RoadClass } from './types/live';

/** Konstanta sistem V3.2 (sama dengan firmware/esp32_s3_v3_edge_ai/config.h dan web/config.js). */
export const CONFIG = {
  /** PWM maksimum motor (TB6612FNG, 8-bit dibatasi) */
  maxPwm: 185,
  /** uptime_ms tidak berubah selama ini = ESP32-S3 dianggap offline */
  offlineTimeoutMs: 4500,
  /** Firebase /live ditimpa 1 Hz; titik grafik disimpan 5 menit */
  historyPoints: 300,
  /** Baseline jarak ToF ke lantai (mm) */
  tofBaselineMm: 35,
  /** Panjang jendela fitur di ESP32-S3 (sampel @10 Hz) */
  windowSize: 10,
  /** Kapasitas buffer rekaman di RAM ESP32-S3 */
  recMaxRows: 2000,
  /** Guardrail confidence minimum sebelum limiter boleh turun kelas */
  minConfidence: 60,
} as const;

export const ROAD_META: Record<RoadClass, { label: string; color: string; bar: string; maxPwm: number; desc: string }> = {
  normal: { label: 'Normal', color: '#107441', bar: '#07e952', maxPwm: 185, desc: 'Permukaan rata, kecepatan penuh' },
  bergelombang: { label: 'Bergelombang', color: '#a87b00', bar: '#dba306', maxPwm: 130, desc: 'Getaran berulang, kecepatan dibatasi' },
  berlubang: { label: 'Berlubang', color: '#d92828', bar: '#d92828', maxPwm: 90, desc: 'Ada cekungan, kecepatan paling rendah' },
};

export const MOTOR_LABEL: Record<string, string> = {
  MAJU: 'Maju', MUNDUR: 'Mundur', KIRI: 'Belok kiri', KANAN: 'Belok kanan', STOP: 'Berhenti', REM_DINAMO: 'Rem dinamo',
};

export function controlSourceLabel(src: string) {
  if (!src) return '—';
  if (src === 'REMOTE') return 'Remote ESP32-C3';
  if (src === 'FISIK') return 'Tombol fisik';
  if (src === 'WEB') return 'Website (MQTT)';
  if (src === 'AUTO') return 'Mode otomatis';
  if (src === 'LOKAL') return 'Hotspot lokal';
  if (src === 'SIM') return 'Simulator';
  return src;
}
