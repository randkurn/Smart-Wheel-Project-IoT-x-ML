/**
 * Pengaturan koneksi (halaman Pengaturan). Disimpan di localStorage browser.
 * Nilai awal: variabel VITE_* saat build, lalu konfigurasi bawaan proyek V3.2.
 *
 * Konfigurasi web Firebase (apiKey dst.) memang bersifat publik dan ikut terkirim ke browser;
 * keamanan data diatur lewat Firebase Security Rules, bukan dengan menyembunyikan apiKey.
 */
import { useSyncExternalStore } from 'react';

export type DataSourceKind = 'firebase' | 'simulator';

export interface MqttSettings {
  /** MQTT over WebSocket. Halaman HTTPS (GitHub Pages) wajib wss:// */
  url: string;
  username: string;
  password: string;
  topicPrefix: string;
}

export interface FirebaseSettings {
  apiKey: string;
  authDomain: string;
  databaseURL: string;
  projectId: string;
  appId: string;
  livePath: string;
  recordingsPath: string;
}

export interface AppSettings {
  source: DataSourceKind;
  mqtt: MqttSettings;
  firebase: FirebaseSettings;
}

const KEY = 'wheelcare.settings.v2';
const env = import.meta.env;
const pick = (v: string | undefined, d: string) => (v && v.trim() ? v.trim() : d);

export const DEFAULT_SETTINGS: AppSettings = {
  source: env.VITE_DATA_SOURCE === 'simulator' ? 'simulator' : 'firebase',
  mqtt: {
    url: pick(env.VITE_MQTT_URL, 'wss://broker.emqx.io:8084/mqtt'),
    username: pick(env.VITE_MQTT_USERNAME, ''),
    password: pick(env.VITE_MQTT_PASSWORD, ''),
    topicPrefix: pick(env.VITE_MQTT_TOPIC_PREFIX, 'sw_v3_cihuyasik_9737'),
  },
  firebase: {
    apiKey: pick(env.VITE_FIREBASE_API_KEY, 'AIzaSyCrgcJAsvWlHoNBWA12q8HgxK5oyQOrZ2I'),
    authDomain: pick(env.VITE_FIREBASE_AUTH_DOMAIN, 'iot-ml-cihuyasik.firebaseapp.com'),
    databaseURL: pick(env.VITE_FIREBASE_DATABASE_URL, 'https://iot-ml-cihuyasik-default-rtdb.asia-southeast1.firebasedatabase.app'),
    projectId: pick(env.VITE_FIREBASE_PROJECT_ID, 'iot-ml-cihuyasik'),
    appId: pick(env.VITE_FIREBASE_APP_ID, '1:973700722671:web:a020f87c0bfc37615c901a'),
    livePath: 'wheelchair/live',
    recordingsPath: 'wheelchair/recordings',
  },
};

function load(): AppSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const s = JSON.parse(raw) as Partial<AppSettings>;
    return {
      source: s.source === 'simulator' ? 'simulator' : 'firebase',
      mqtt: { ...DEFAULT_SETTINGS.mqtt, ...s.mqtt },
      firebase: { ...DEFAULT_SETTINGS.firebase, ...s.firebase },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

let current = load();
const listeners = new Set<() => void>();

export function getSettings() {
  return current;
}

export function saveSettings(next: AppSettings) {
  current = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

export function resetSettings() {
  localStorage.removeItem(KEY);
  current = DEFAULT_SETTINGS;
  listeners.forEach((l) => l());
}

export function useSettings() {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => current,
  );
}

/** 5 topik perintah MQTT (website -> ESP32-S3). */
export const topics = (prefix: string) => ({
  drive: `${prefix}/cmd/drive`,
  servo: `${prefix}/cmd/servo`,
  auto: `${prefix}/cmd/auto`,
  adaptive: `${prefix}/cmd/adaptive`,
  record: `${prefix}/cmd/record`,
});

/** Status ringkas ESP32-S3 -> website (5-10 Hz). Firmware lama tidak mengirimnya; website kembali ke Firebase. */
export const stateTopic = (prefix: string) => `${prefix}/state`;

/** Path Firebase tanpa garis miring di awal/akhir. */
export const cleanPath = (p: string) => p.trim().replace(/^\/+|\/+$/g, '');
