/**
 * Fitur untuk panel "Data Fitur".
 * Nilai yang dikirim perangkat (`telemetry.features`) selalu dipakai lebih dulu. Sisanya dihitung dari
 * riwayat telemetri 10 Hz dalam jendela CONFIG.featureWindowMs, jadi hanya perkiraan untuk tampilan —
 * bukan pengganti fitur 100 Hz yang dipakai model.
 */
import { CONFIG } from '../config';
import type { RawFeatures, Telemetry } from '../types/contract';

export type FeatureValues = { [K in keyof RawFeatures]: number | null };
export type FeaturePoint = FeatureValues & { t: number };

const G = 9.81;
const MS2_TO_LSB = CONFIG.imuLsbPerG / G;
const DEG = 180 / Math.PI;

const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const std = (a: number[]) => {
  const m = mean(a);
  return Math.sqrt(mean(a.map((v) => (v - m) ** 2)));
};

export function computeRawFeatures(
  accel: { t: number; ax: number; ay: number; az: number }[],
  rpm: { t: number; left: number; right: number }[],
  tel: Telemetry,
): FeatureValues {
  const from = tel.timestamp_ms - CONFIG.featureWindowMs;
  const a = accel.filter((p) => p.t > from);
  const w = rpm.filter((p) => p.t > from);
  const f = tel.features ?? {};
  const lsb = (k: 'ax' | 'ay' | 'az') => (a.length > 1 ? std(a.map((p) => p[k])) * MS2_TO_LSB : null);
  const avg = (v: number[]) => (v.length ? mean(v) : null);
  return {
    tof_kiri_std: f.tof_kiri_std ?? null,
    tof_kanan_std: f.tof_kanan_std ?? null,
    ax_std: f.ax_std ?? lsb('ax'),
    ay_std: f.ay_std ?? lsb('ay'),
    az_std: f.az_std ?? lsb('az'),
    pitch_mean: f.pitch_mean ?? avg(a.map((p) => Math.atan2(-p.ax, Math.hypot(p.ay, p.az)) * DEG)),
    roll_mean: f.roll_mean ?? avg(a.map((p) => Math.atan2(p.ay, p.az) * DEG)),
    enc_speed_avg: f.enc_speed_avg ?? avg(w.map((p) => (Math.abs(p.left) + Math.abs(p.right)) / 2)),
  };
}

export interface ModelFeatures {
  tof_std_max: number | null;
  tof_std_mean: number | null;
  acc_std_magnitude: number | null;
  orientation_magnitude: number | null;
  acc_std_per_speed: number | null;
}

/** Lima fitur input model, diturunkan dari fitur mentah dengan rumus yang tertulis di kartu. */
export function toModelFeatures(p: FeatureValues): ModelFeatures {
  const tof = p.tof_kiri_std != null && p.tof_kanan_std != null ? [p.tof_kiri_std, p.tof_kanan_std] : null;
  const acc = p.ax_std != null && p.ay_std != null && p.az_std != null ? Math.hypot(p.ax_std, p.ay_std, p.az_std) : null;
  return {
    tof_std_max: tof && Math.max(...tof),
    tof_std_mean: tof && mean(tof),
    acc_std_magnitude: acc,
    orientation_magnitude: p.pitch_mean != null && p.roll_mean != null ? Math.hypot(p.pitch_mean, p.roll_mean) : null,
    acc_std_per_speed: acc != null && p.enc_speed_avg != null ? acc / Math.max(p.enc_speed_avg, 50) : null,
  };
}
