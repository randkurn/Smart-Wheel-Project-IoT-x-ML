/**
 * Kendali website -> ESP32-S3 lewat MQTT over WebSocket (5 topik cmd/*).
 * Di mode simulator, perintah diteruskan ke simulator di browser.
 * Firmware mengabaikan perintah web selama 1,5 s setelah remote ESP32-C3 terakhir aktif.
 * Firmware TIDAK punya batas waktu untuk perintah web, jadi halaman wajib mengirim STOP
 * saat tombol dilepas, tab berpindah, atau koneksi putus.
 */
import mqtt, { type MqttClient } from 'mqtt';
import { stateTopic, topics, type AppSettings, type MqttSettings } from '../settings';
import { ROAD_CLASSES, type DriveCmd, type RoadClass } from '../types/live';
import type { LiveSimulator } from './simulator';
import { addEvent, setFast, setLink } from './store';

let client: MqttClient | null = null;
let prefix = '';
let sim: LiveSimulator | null = null;

export function mqttOptions(m: MqttSettings) {
  return {
    clientId: `sukajalan_web_${Math.random().toString(16).slice(2, 10)}`,
    username: m.username || undefined,
    password: m.password || undefined,
    keepalive: 15,
    reconnectPeriod: 1000,
    connectTimeout: 8000,
    clean: true,
  };
}

export function startControl(s: AppSettings, simulator: LiveSimulator | null) {
  client?.end(true);
  client = null;
  sim = simulator;
  prefix = s.mqtt.topicPrefix.trim();
  if (simulator) {
    setLink('mqtt', 'off');
    return;
  }
  const url = s.mqtt.url.trim();
  if (!/^wss?:\/\//.test(url)) {
    setLink('mqtt', 'error', 'URL broker harus diawali ws:// atau wss://');
    return;
  }
  if (location.protocol === 'https:' && url.startsWith('ws://')) {
    setLink('mqtt', 'error', 'Halaman HTTPS hanya bisa ke broker wss://. Broker lokal ws:// hanya jalan saat website dibuka lewat http.');
    return;
  }
  setLink('mqtt', 'connecting');
  const c = mqtt.connect(url, mqttOptions(s.mqtt));
  client = c;
  c.on('connect', () => {
    if (client !== c) return;
    setLink('mqtt', 'ok');
    c.subscribe(stateTopic(prefix), { qos: 0 });
  });
  c.on('message', (topic, msg) => { if (client === c && topic === stateTopic(prefix)) onState(msg.toString()); });
  c.on('reconnect', () => { if (client === c) setLink('mqtt', 'connecting'); });
  c.on('close', () => { if (client === c) setLink('mqtt', 'connecting'); });
  c.on('error', (e) => { if (client === c) setLink('mqtt', 'error', e.message); });
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);

/** Pesan {prefix}/state dari ESP32-S3: {cmd, pwm, max_pwm, cls, conf, brake, src, t, ack_t?}. */
function onState(raw: string) {
  let m: Record<string, unknown>;
  try { m = JSON.parse(raw); } catch { return; }
  if (!m || typeof m !== 'object') return;
  const cls = str(m.cls)?.toLowerCase();
  const ack = num(m.ack_t);
  const now = Date.now();
  // ack_t adalah t dari perintah drive kita (jam browser); abaikan nilai yang tidak masuk akal
  const latency = ack != null && now - ack >= 0 && now - ack < 10_000 ? now - ack : undefined;
  setFast({
    at: now,
    cmd: str(m.cmd)?.toUpperCase(),
    pwm: num(m.pwm),
    maxPwm: num(m.max_pwm),
    cls: cls && (ROAD_CLASSES as string[]).includes(cls) ? (cls as RoadClass) : undefined,
    conf: num(m.conf),
    brake: typeof m.brake === 'boolean' ? m.brake : typeof m.brake === 'number' ? m.brake !== 0 : undefined,
    src: str(m.src)?.toUpperCase(),
    latency,
  });
}

/** true bila perintah terkirim (atau diterima simulator). */
function publish(sub: keyof ReturnType<typeof topics>, payload: object, qos: 0 | 1 = 1): boolean {
  if (sim) return true;
  if (!client?.connected) return false;
  client.publish(topics(prefix)[sub], JSON.stringify(payload), { qos });
  return true;
}

export function canControl() {
  return sim != null || client?.connected === true;
}

export const control = {
  drive(cmd: DriveCmd, speed: number) {
    sim?.drive(cmd, speed);
    // t: jam browser, dikembalikan firmware sebagai ack_t di topik state untuk mengukur latensi
    return publish('drive', { cmd, speed: cmd === 'STOP' ? 0 : Math.round(speed), t: Date.now() }, 0);
  },
  brake(on: boolean) {
    sim?.servo(on ? 90 : 0);
    const ok = publish('servo', { angle: on ? 90 : 0 });
    if (ok) addEvent('Perintah web', on ? 'warning' : 'info', on ? 'Rem dinamo diaktifkan dari website.' : 'Rem dinamo dilepas dari website.');
    return ok;
  },
  adaptive(enabled: boolean) {
    sim?.setAdaptive(enabled);
    const ok = publish('adaptive', { enabled });
    if (ok) addEvent('Perintah web', 'info', `Adaptive limiter ${enabled ? 'diaktifkan' : 'dimatikan'} dari website.`);
    return ok;
  },
  autoStart(duration: number, speed: number, brake: boolean) {
    sim?.auto('start', duration, speed, brake);
    const ok = publish('auto', { action: 'start', duration, speed, brake });
    if (ok) addEvent('Perintah web', 'info', `Mode otomatis: maju ${duration} s, PWM ${speed}${brake ? ', rem di akhir' : ''}.`);
    return ok;
  },
  autoStop() {
    sim?.auto('stop');
    const ok = publish('auto', { action: 'stop' });
    if (ok) addEvent('Perintah web', 'info', 'Mode otomatis dihentikan.');
    return ok;
  },
  recordStart(label: string, session: string) {
    sim?.record('start');
    const ok = publish('record', { action: 'start', label, session });
    if (ok) addEvent('Perintah web', 'info', `Mulai rekam sesi ${session} (label ${label}).`);
    return ok;
  },
  recordStop() {
    sim?.record('stop');
    const ok = publish('record', { action: 'stop' });
    if (ok) addEvent('Perintah web', 'info', 'Stop rekam, ESP32-S3 mengunggah ke Firebase.');
    return ok;
  },
};
