/**
 * State global dashboard. Satu-satunya input adalah snapshot /wheelchair/live
 * (dari Firebase atau simulator). Event dibuat dari perubahan antar-snapshot.
 */
import { useSyncExternalStore } from 'react';
import { CONFIG, ROAD_META } from '../config';
import { getSettings, type DataSourceKind } from '../settings';
import type { DeviceEvent, LiveData, RoadClass, Severity } from '../types/live';
import { recordPrediction } from './mlLog';

export type LinkState = 'off' | 'connecting' | 'ok' | 'error';

export interface LivePoint {
  t: number;
  cls: RoadClass;
  conf: number;
  moving: boolean;
  maxPwm: number;
  finalPwm: number;
  tofMax: number;
  tofMean: number;
  acc: number;
  ori: number;
  accSpd: number;
  tofL: number;
  tofR: number;
  tofLStd: number;
  tofRStd: number;
  ax: number;
  ay: number;
  az: number;
  pitch: number;
  roll: number;
  enc: number;
}

/** Status cepat dari topik MQTT {prefix}/state, bila firmware mengirimnya. */
export interface FastState {
  /** Jam browser saat pesan diterima */
  at: number;
  cmd?: string;
  pwm?: number;
  maxPwm?: number;
  cls?: RoadClass;
  conf?: number;
  brake?: boolean;
  src?: string;
  /** Pulang-pergi perintah drive terakhir (ms), dari ack_t */
  latency?: number;
}

export interface DashboardState {
  source: DataSourceKind;
  live: LiveData | null;
  /** Jam browser saat snapshot terakhir diterima */
  lastRxAt: number | null;
  /** Jam browser saat uptime_ms terakhir berubah (data benar-benar baru) */
  lastFreshAt: number | null;
  /** true selama uptime_ms terus berubah */
  online: boolean;
  history: LivePoint[];
  events: DeviceEvent[];
  /** Jumlah snapshot bergerak per kelas sejak halaman dibuka */
  sessionCounts: Record<RoadClass, number>;
  link: { firebase: LinkState; mqtt: LinkState; firebaseError?: string; mqttError?: string };
  fast: FastState | null;
}

const MAX_EVENTS = 200;

const initialState = (): DashboardState => ({
  source: getSettings().source,
  live: null,
  lastRxAt: null,
  lastFreshAt: null,
  online: false,
  history: [],
  events: [],
  sessionCounts: { normal: 0, bergelombang: 0, berlubang: 0 },
  link: { firebase: 'off', mqtt: 'off' },
  fast: null,
});

let state: DashboardState = initialState();
const listeners = new Set<() => void>();

function set(patch: Partial<DashboardState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function getState() {
  return state;
}

/** Kosongkan data (saat berganti sumber). Status MQTT dipertahankan. */
export function resetStore(source: DataSourceKind) {
  const { mqtt, mqttError } = state.link;
  state = { ...initialState(), source, link: { firebase: 'off', mqtt, mqttError } };
  listeners.forEach((l) => l());
}

let seq = 0;
export function addEvent(type: string, severity: Severity, message: string) {
  const e: DeviceEvent = { id: `${Date.now()}-${seq++}`, t: Date.now(), type, severity, message };
  set({ events: [e, ...state.events].slice(0, MAX_EVENTS) });
}

export function setFast(f: Omit<FastState, 'latency'> & { latency?: number }) {
  set({ fast: { ...f, latency: f.latency ?? state.fast?.latency } });
}

export function setLink(kind: 'firebase' | 'mqtt', value: LinkState, error?: string) {
  set({ link: { ...state.link, [kind]: value, [`${kind}Error`]: error } });
}

const toPoint = (d: LiveData, t: number): LivePoint => ({
  t,
  cls: d.road_class,
  conf: d.confidence,
  moving: d.is_moving,
  maxPwm: d.max_pwm,
  finalPwm: d.final_pwm,
  tofMax: d.f_tof_std_max,
  tofMean: d.f_tof_std_mean,
  acc: d.f_acc_std_mag,
  ori: d.f_ori_mag,
  accSpd: d.f_acc_per_speed,
  tofL: d.tof_kiri_mean,
  tofR: d.tof_kanan_mean,
  tofLStd: d.raw_tof_kiri_std,
  tofRStd: d.raw_tof_kanan_std,
  ax: d.raw_ax_std,
  ay: d.raw_ay_std,
  az: d.raw_az_std,
  pitch: d.raw_pitch_mean,
  roll: d.raw_roll_mean,
  enc: d.raw_enc_speed_avg,
});

/** Bandingkan snapshot lama & baru, catat yang penting sebagai event. */
function diffEvents(prev: LiveData, d: LiveData) {
  if (d.uptime_ms < prev.uptime_ms) addEvent('ESP32-S3 restart', 'warning', 'uptime_ms kembali ke awal: perangkat baru saja menyala ulang.');
  if (d.road_class !== prev.road_class) {
    const sev: Severity = d.road_class === 'berlubang' ? 'critical' : d.road_class === 'bergelombang' ? 'warning' : 'info';
    addEvent('Kondisi jalan', sev, `${ROAD_META[prev.road_class].label} → ${ROAD_META[d.road_class].label} (${d.confidence.toFixed(0)}%), batas PWM ${ROAD_META[d.road_class].maxPwm}.`);
  }
  if (d.brake_manual !== prev.brake_manual) {
    addEvent('Rem dinamo', d.brake_manual ? 'warning' : 'info', d.brake_manual ? 'Rem short-brake aktif, motor ditahan.' : 'Rem dilepas.');
  }
  if (d.adaptive_enabled !== prev.adaptive_enabled) {
    addEvent('Adaptive limiter', d.adaptive_enabled ? 'info' : 'warning', d.adaptive_enabled ? 'Pembatas kecepatan Edge AI aktif.' : 'Pembatas kecepatan Edge AI dimatikan (bypass).');
  }
  if (d.uno_online !== prev.uno_online) {
    addEvent('Arduino UNO', d.uno_online ? 'info' : 'critical', d.uno_online ? 'Sensor UNO kembali mengirim data 10 Hz.' : 'Sensor UNO tidak mengirim data. Cek kabel serial ke GPIO 18.');
  }
  if (d.tof_valid !== prev.tof_valid && !d.tof_valid) addEvent('Sensor ToF', 'warning', 'Pembacaan ToF tidak valid (glitch), sampel dilewati.');
  if (d.control_source !== prev.control_source && (d.control_source === 'REMOTE' || d.control_source === 'FISIK')) {
    addEvent('Kendali', 'info', 'Remote ESP32-C3 mengambil alih kendali (prioritas 1,5 s di atas website).');
  }
  if (d.rec_active && !prev.rec_active) addEvent('Rekam dataset', 'info', 'Perekaman 10 Hz ke RAM ESP32-S3 dimulai.');
  if (!d.rec_uploading && prev.rec_uploading) addEvent('Rekam dataset', 'info', d.rec_status || 'Unggahan rekaman selesai.');
}

export const sink = {
  live(d: LiveData) {
    const now = Date.now();
    const prev = state.live;
    // Snapshot pertama bisa saja data lama yang tertinggal di Firebase saat alat mati.
    // Status online baru dinyalakan setelah uptime_ms terlihat berubah.
    if (!prev) {
      set({ live: d, lastRxAt: now });
      return;
    }
    if (d.uptime_ms === prev.uptime_ms) {
      set({ live: d, lastRxAt: now });
      return;
    }
    diffEvents(prev, d);
    const sessionCounts = d.is_moving ? { ...state.sessionCounts, [d.road_class]: state.sessionCounts[d.road_class] + 1 } : state.sessionCounts;
    const history = state.history.length >= CONFIG.historyPoints ? state.history.slice(1) : state.history.slice();
    history.push(toPoint(d, now));
    if (!state.online) addEvent('Koneksi alat', 'info', `${d.device_id || 'ESP32-S3'} online, data baru masuk tiap ±1 detik.`);
    set({ live: d, lastRxAt: now, lastFreshAt: now, online: true, history, sessionCounts });
    recordPrediction(d, state.source, now);
  },
};

// uptime_ms yang tidak berubah > 4,5 s berarti ESP32-S3 berhenti mengirim.
setInterval(() => {
  if (!state.online || state.lastFreshAt == null) return;
  if (Date.now() - state.lastFreshAt > CONFIG.offlineTimeoutMs) {
    set({ online: false });
    addEvent('Koneksi alat', 'critical', `ESP32-S3 offline: tidak ada data baru selama ${(CONFIG.offlineTimeoutMs / 1000).toFixed(1)} s.`);
  }
}, 1000);

export function useDashboard<T>(selector: (s: DashboardState) => T): T {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => selector(state),
  );
}
