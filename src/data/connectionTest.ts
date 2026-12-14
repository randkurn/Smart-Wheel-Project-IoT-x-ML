/**
 * Cek koneksi untuk halaman Pengaturan. Berjalan terpisah dari koneksi aktif,
 * jadi bisa menguji pengaturan baru sebelum disimpan.
 */
import mqtt from 'mqtt';
import { cleanPath, type AppSettings } from '../settings';
import { normalizeLive } from '../types/live';
import { mqttOptions } from './control';

export type StepStatus = 'ok' | 'warn' | 'fail' | 'skip';
export interface TestStep {
  label: string;
  status: StepStatus;
  detail: string;
  ms?: number;
}

const since = (t0: number) => Math.round(performance.now() - t0);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getJson(url: string, timeoutMs = 8000) {
  const ctl = new AbortController();
  const id = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error(res.status === 401 ? 'HTTP 401: ditolak Security Rules (.read belum diizinkan)' : `HTTP ${res.status}`);
    return (await res.json()) as unknown;
  } finally {
    clearTimeout(id);
  }
}

/** Firebase: database terjangkau -> /live ada & sesuai skema -> uptime berubah (alat online) -> /recordings. */
export async function testFirebase(s: AppSettings): Promise<TestStep[]> {
  const f = s.firebase;
  const base = f.databaseURL.trim().replace(/\/+$/, '');
  if (!/^https:\/\/.+/.test(base)) {
    return [{ label: 'databaseURL', status: 'fail', detail: 'Harus berupa URL https://…firebasedatabase.app' }];
  }
  const steps: TestStep[] = [];
  const livePath = cleanPath(f.livePath);
  let t0 = performance.now();
  let first: ReturnType<typeof normalizeLive> = null;
  try {
    const raw = await getJson(`${base}/${livePath}.json`);
    first = normalizeLive(raw);
    if (!raw) {
      steps.push({ label: `Baca /${livePath}`, status: 'warn', ms: since(t0), detail: 'Database terjangkau, tapi node ini kosong. ESP32-S3 belum pernah menulis atau path salah.' });
      return steps;
    }
    const keys = Object.keys(raw as object);
    const missing = ['road_class', 'confidence', 'uptime_ms', 'max_pwm'].filter((k) => !keys.includes(k));
    steps.push(missing.length
      ? { label: `Baca /${livePath}`, status: 'warn', ms: since(t0), detail: `Terbaca ${keys.length} field, tapi tidak ada: ${missing.join(', ')}. Cek versi firmware.` }
      : { label: `Baca /${livePath}`, status: 'ok', ms: since(t0), detail: `${keys.length} field, device ${first?.device_id || '—'}, kelas terakhir ${first?.road_class}.` });
  } catch (e) {
    steps.push({ label: `Baca /${livePath}`, status: 'fail', ms: since(t0), detail: e instanceof Error ? e.message : String(e) });
    return steps;
  }

  await wait(2500);
  t0 = performance.now();
  try {
    const again = normalizeLive(await getJson(`${base}/${livePath}.json`));
    const changed = again && first && again.uptime_ms !== first.uptime_ms;
    steps.push(changed
      ? { label: 'Alat mengirim data', status: 'ok', ms: since(t0), detail: `uptime_ms naik ${(((again!.uptime_ms - first!.uptime_ms) / 1000)).toFixed(1)} s dalam 2,5 s: ESP32-S3 online.` }
      : { label: 'Alat mengirim data', status: 'warn', ms: since(t0), detail: 'uptime_ms tidak berubah dalam 2,5 s. Koneksi database baik, tapi ESP32-S3 sedang mati atau belum terhubung Wi-Fi.' });
  } catch (e) {
    steps.push({ label: 'Alat mengirim data', status: 'fail', detail: e instanceof Error ? e.message : String(e) });
  }

  const recPath = cleanPath(f.recordingsPath);
  t0 = performance.now();
  try {
    const rec = (await getJson(`${base}/${recPath}.json?shallow=true`)) as Record<string, true> | null;
    const n = rec ? Object.keys(rec).length : 0;
    steps.push({ label: `Baca /${recPath}`, status: 'ok', ms: since(t0), detail: n ? `${n} sesi rekaman tersimpan.` : 'Belum ada sesi rekaman.' });
  } catch (e) {
    steps.push({ label: `Baca /${recPath}`, status: 'warn', ms: since(t0), detail: e instanceof Error ? e.message : String(e) });
  }
  return steps;
}

/** MQTT: hanya cek broker bisa dihubungi (website tidak subscribe apa pun, cuma publish perintah). */
export function testMqtt(s: AppSettings): Promise<TestStep[]> {
  return new Promise((resolve) => {
    const url = s.mqtt.url.trim();
    if (!/^wss?:\/\//.test(url)) {
      resolve([{ label: 'URL broker', status: 'fail', detail: 'URL harus diawali ws:// atau wss:// (MQTT over WebSocket).' }]);
      return;
    }
    if (location.protocol === 'https:' && url.startsWith('ws://')) {
      resolve([{ label: 'URL broker', status: 'fail', detail: 'Halaman HTTPS tidak boleh membuka ws://. Pakai wss:// atau buka website lewat http di jaringan lokal.' }]);
      return;
    }
    const t0 = performance.now();
    const c = mqtt.connect(url, { ...mqttOptions(s.mqtt), reconnectPeriod: 0 });
    const done = (step: TestStep) => {
      c.end(true);
      const steps = [step];
      if (step.status === 'ok') {
        steps.push({ label: 'Topik perintah', status: s.mqtt.topicPrefix.trim() ? 'ok' : 'fail', detail: s.mqtt.topicPrefix.trim() ? `${s.mqtt.topicPrefix}/cmd/{drive,servo,auto,adaptive,record}. Prefix harus sama dengan MQTT_TOPIC_PREFIX di config.h.` : 'Prefix topik kosong.' });
      }
      resolve(steps);
    };
    const timer = setTimeout(() => done({ label: 'Broker', status: 'fail', ms: since(t0), detail: 'Tidak ada respons dalam 8 detik.' }), 8000);
    c.on('connect', () => { clearTimeout(timer); done({ label: 'Broker', status: 'ok', ms: since(t0), detail: `Terhubung ke ${url}.` }); });
    c.on('error', (e) => { clearTimeout(timer); done({ label: 'Broker', status: 'fail', ms: since(t0), detail: e.message }); });
  });
}
