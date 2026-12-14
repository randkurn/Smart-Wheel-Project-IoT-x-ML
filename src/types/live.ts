/**
 * Skema data Smart Wheelchair V3.2 di Firebase Realtime Database.
 * ESP32-S3 menimpa /wheelchair/live tiap 1 detik (35 field) dan mengunggah
 * rekaman dataset ke /wheelchair/recordings/<session_id>.
 * Prediksi kelas jalan dihitung di ESP32-S3 (Edge AI); website hanya membaca hasilnya.
 */

export type RoadClass = 'normal' | 'bergelombang' | 'berlubang';
export const ROAD_CLASSES: RoadClass[] = ['normal', 'bergelombang', 'berlubang'];

export type DriveCmd = 'MAJU' | 'MUNDUR' | 'KIRI' | 'KANAN' | 'STOP';

export interface LiveData {
  device_id: string;
  uno_online: boolean;
  tof_valid: boolean;
  is_moving: boolean;
  adaptive_enabled: boolean;
  brake_manual: boolean;
  rec_active: boolean;
  rec_count: number;
  rec_uploading: boolean;
  rec_status: string;
  road_class: RoadClass;
  /** 0..100 (%) */
  confidence: number;
  target_max_pwm: number;
  max_pwm: number;
  user_pwm: number;
  final_pwm: number;
  motor_status: string;
  control_source: string;
  tof_kiri_mean: number;
  tof_kanan_mean: number;
  /** Isi jendela fitur (0..10 sampel) */
  window_fill: number;
  // 5 fitur input model (F12)
  f_tof_std_max: number;
  f_tof_std_mean: number;
  f_acc_std_mag: number;
  f_ori_mag: number;
  f_acc_per_speed: number;
  // 8 metrik sensor mentah
  raw_tof_kiri_std: number;
  raw_tof_kanan_std: number;
  raw_ax_std: number;
  raw_ay_std: number;
  raw_az_std: number;
  raw_pitch_mean: number;
  raw_roll_mean: number;
  raw_enc_speed_avg: number;
  uptime_ms: number;
}

export interface RecordingMeta {
  label: string;
  total_samples: number;
  chunks: number;
  uptime_ms: number;
}

export type Severity = 'info' | 'warning' | 'critical';

export interface DeviceEvent {
  id: string;
  /** epoch ms (jam browser saat event terdeteksi) */
  t: number;
  type: string;
  severity: Severity;
  message: string;
}

const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || d);
const bool = (v: unknown) => v === true || v === 'true' || v === 1;
const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));

/** Rapikan snapshot mentah dari Firebase. Mengembalikan null bila bukan objek. */
export function normalizeLive(raw: unknown): LiveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const cls = str(r.road_class).toLowerCase();
  return {
    device_id: str(r.device_id),
    uno_online: bool(r.uno_online),
    tof_valid: bool(r.tof_valid),
    is_moving: bool(r.is_moving),
    adaptive_enabled: bool(r.adaptive_enabled),
    brake_manual: bool(r.brake_manual),
    rec_active: bool(r.rec_active),
    rec_count: num(r.rec_count),
    rec_uploading: bool(r.rec_uploading),
    rec_status: str(r.rec_status),
    road_class: (ROAD_CLASSES as string[]).includes(cls) ? (cls as RoadClass) : 'normal',
    confidence: num(r.confidence),
    target_max_pwm: num(r.target_max_pwm),
    max_pwm: num(r.max_pwm),
    user_pwm: num(r.user_pwm),
    final_pwm: num(r.final_pwm),
    motor_status: str(r.motor_status).toUpperCase(),
    control_source: str(r.control_source).toUpperCase(),
    tof_kiri_mean: num(r.tof_kiri_mean),
    tof_kanan_mean: num(r.tof_kanan_mean),
    window_fill: num(r.window_fill),
    f_tof_std_max: num(r.f_tof_std_max),
    f_tof_std_mean: num(r.f_tof_std_mean),
    f_acc_std_mag: num(r.f_acc_std_mag),
    f_ori_mag: num(r.f_ori_mag),
    f_acc_per_speed: num(r.f_acc_per_speed),
    raw_tof_kiri_std: num(r.raw_tof_kiri_std),
    raw_tof_kanan_std: num(r.raw_tof_kanan_std),
    raw_ax_std: num(r.raw_ax_std),
    raw_ay_std: num(r.raw_ay_std),
    raw_az_std: num(r.raw_az_std),
    raw_pitch_mean: num(r.raw_pitch_mean),
    raw_roll_mean: num(r.raw_roll_mean),
    raw_enc_speed_avg: num(r.raw_enc_speed_avg),
    uptime_ms: num(r.uptime_ms),
  };
}
