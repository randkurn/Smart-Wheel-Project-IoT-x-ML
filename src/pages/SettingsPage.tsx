// Pengaturan: sumber data (Firebase / simulator), database Firebase, broker MQTT untuk kendali, dan cek koneksi.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { startDataSource } from '../data';
import { testFirebase, testMqtt, type TestStep } from '../data/connectionTest';
import { useDashboard, type LinkState } from '../data/store';
import { useFreshness } from '../hooks/useFreshness';
import {
  cleanPath, DEFAULT_SETTINGS, resetSettings, saveSettings, topics, useSettings,
  type AppSettings, type DataSourceKind, type FirebaseSettings, type MqttSettings,
} from '../settings';

const SOURCES: { id: DataSourceKind; name: string; desc: string }[] = [
  { id: 'firebase', name: 'Firebase (alat asli)', desc: 'Membaca /wheelchair/live yang ditulis ESP32-S3 tiap 1 detik. Kendali dikirim lewat MQTT.' },
  { id: 'simulator', name: 'Simulator', desc: 'Data tiruan di browser dengan skema yang sama. Untuk demo atau uji tampilan tanpa alat.' },
];

function Field({ label, hint, note, children }: { label: string; hint?: string; note?: string; children: ReactNode }) {
  return (
    <label className="field" title={hint}>
      <span className="field-label">{label}{note && <small>{note}</small>}</span>
      {children}
    </label>
  );
}

const ICON: Record<TestStep['status'], string> = { ok: '✓', warn: '!', fail: '✕', skip: '–' };

function TestResult({ steps, running }: { steps: TestStep[] | null; running: boolean }) {
  if (running) return <div className="test-box"><span className="spinner" /> Mengecek koneksi…</div>;
  if (!steps) return null;
  const worst = steps.some((s) => s.status === 'fail') ? 'fail' : steps.some((s) => s.status === 'warn') ? 'warn' : 'ok';
  const summary = { ok: 'Koneksi berhasil', warn: 'Terhubung, tapi ada yang perlu dicek', fail: 'Koneksi gagal' }[worst];
  return (
    <div className={`test-box ${worst}`}>
      <div className="test-summary">{summary}</div>
      {steps.map((s, i) => (
        <div className="test-step" key={i}>
          <span className={`test-icon ${s.status}`}>{ICON[s.status]}</span>
          <div>
            <div style={{ fontWeight: 600 }}>
              {s.label}
              {s.ms != null && <span className="dim mono" style={{ fontWeight: 400, marginLeft: 8 }}>{s.ms} ms</span>}
            </div>
            <div className="muted" style={{ fontSize: 12, wordBreak: 'break-word' }}>{s.detail}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Ambil nilai dari potongan `const firebaseConfig = { apiKey: "...", ... }` di Firebase console. */
function parseFirebaseSnippet(text: string): Partial<FirebaseSettings> {
  const out: Partial<FirebaseSettings> = {};
  for (const k of ['apiKey', 'authDomain', 'databaseURL', 'projectId', 'appId'] as const) {
    const m = text.match(new RegExp(`["']?${k}["']?\\s*:\\s*["']([^"']+)["']`));
    if (m) out[k] = m[1];
  }
  return out;
}

const LINK_TEXT: Record<LinkState, string> = { off: 'tidak dipakai', connecting: 'menyambung…', ok: 'terhubung', error: 'error' };
const LINK_CHIP: Record<LinkState, string> = { off: '', connecting: 'warn', ok: 'ok', error: 'bad' };

function ActiveStatus() {
  const source = useDashboard((s) => s.source);
  const link = useDashboard((s) => s.link);
  const { ageMs, online, hasData } = useFreshness();
  const sim = source === 'simulator';
  return (
    <section className="card active-conn">
      <h2 className="set-title">Koneksi Aktif</h2>
      <p>Status sumber data dan jalur kendali yang sedang dipakai</p>
      <div className="btn-row">
        <span className="chip">{SOURCES.find((s) => s.id === source)?.name}</span>
        {!sim && <span className={`chip ${LINK_CHIP[link.firebase]}`}>Firebase {LINK_TEXT[link.firebase]}</span>}
        {!sim && <span className={`chip ${LINK_CHIP[link.mqtt]}`}>MQTT {LINK_TEXT[link.mqtt]}</span>}
        <span className={`chip ${online ? 'ok' : hasData ? 'bad' : 'warn'}`}>
          {online ? `ESP32-S3 online · ${((ageMs ?? 0) / 1000).toFixed(1)} s lalu` : hasData ? 'ESP32-S3 offline (uptime tidak berubah)' : 'Belum ada data'}
        </span>
      </div>
      {!sim && link.firebaseError && <div className="alert">Firebase: {link.firebaseError}</div>}
      {!sim && link.mqttError && <div className="alert">MQTT: {link.mqttError}</div>}
    </section>
  );
}

export default function SettingsPage() {
  const saved = useSettings();
  const [draft, setDraft] = useState<AppSettings>(saved);
  const [showPass, setShowPass] = useState(false);
  const [snippet, setSnippet] = useState('');
  const [mqttRes, setMqttRes] = useState<TestStep[] | null>(null);
  const [fbRes, setFbRes] = useState<TestStep[] | null>(null);
  const [running, setRunning] = useState<'mqtt' | 'firebase' | null>(null);
  const [flash, setFlash] = useState('');

  useEffect(() => setDraft(saved), [saved]);
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);

  const setMqtt = (p: Partial<MqttSettings>) => setDraft((d) => ({ ...d, mqtt: { ...d.mqtt, ...p } }));
  const setFb = (p: Partial<FirebaseSettings>) => setDraft((d) => ({ ...d, firebase: { ...d.firebase, ...p } }));
  const t = topics(draft.mqtt.topicPrefix || '…');

  const runMqtt = async () => {
    setRunning('mqtt'); setMqttRes(null);
    setMqttRes(await testMqtt(draft));
    setRunning(null);
  };
  const runFb = async () => {
    setRunning('firebase'); setFbRes(null);
    setFbRes(await testFirebase(draft));
    setRunning(null);
  };
  const apply = () => {
    saveSettings(draft);
    startDataSource(draft);
    setFlash('Tersimpan. Dashboard memakai pengaturan baru.');
    setTimeout(() => setFlash(''), 3000);
  };

  return (
    <main className="content settings">
      <ActiveStatus />

      <section className="card">
        <h2 className="set-title">Sumber Data</h2>
        <p className="set-sub">Dari mana dashboard membaca data</p>
        <div className="source-grid" role="radiogroup" aria-label="Sumber data">
          {SOURCES.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={draft.source === s.id}
              className="source-opt"
              onClick={() => setDraft((d) => ({ ...d, source: s.id }))}
            >
              <b>{s.name}</b>
              <span>{s.desc}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="set-cols">
        <section className="card">
          <h2 className="set-title">Kendali Alat · MQTT</h2>
          <p className="set-note">Website hanya mengirim perintah (publish). Data tetap dibaca dari Firebase.</p>
          <Field label="URL Broker (WebSocket)" hint="Plan A: wss://broker.emqx.io:8084/mqtt. Plan B Mosquitto lokal: ws://IP-LAPTOP:9001 (hanya bila website dibuka lewat http).">
            <div className="input-row">
              <input className="input" placeholder="wss://broker.emqx.io:8084/mqtt" value={draft.mqtt.url} onChange={(e) => setMqtt({ url: e.target.value })} />
              <button type="button" className="btn pill-btn" onClick={() => setMqtt({ url: DEFAULT_SETTINGS.mqtt.url })}>Plan A</button>
            </div>
          </Field>
          <Field label="Username">
            <input className="input" autoComplete="off" placeholder="Kosongkan jika broker tanpa login" value={draft.mqtt.username} onChange={(e) => setMqtt({ username: e.target.value })} />
          </Field>
          <Field label="Password">
            <div className="input-row">
              <input className="input" type={showPass ? 'text' : 'password'} autoComplete="new-password" placeholder="Masukkan password" value={draft.mqtt.password} onChange={(e) => setMqtt({ password: e.target.value })} />
              <button type="button" className="btn pill-btn" onClick={() => setShowPass((v) => !v)}>{showPass ? 'Sembunyi' : 'Lihat'}</button>
            </div>
          </Field>
          <Field label="Prefix Topik" note="sama dengan MQTT_TOPIC_PREFIX di config.h">
            <input className="input" placeholder="sw_v3_cihuyasik_9737" value={draft.mqtt.topicPrefix} onChange={(e) => setMqtt({ topicPrefix: e.target.value })} />
          </Field>
          <dl className="topic-list">
            {Object.entries(t).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
          <p className="set-note">Broker publik tanpa login: siapa pun yang tahu prefix topik bisa mengirim perintah. Pakai prefix yang sulit ditebak, atau broker dengan akun untuk pemakaian di luar demo.</p>
          <div>
            <button type="button" className="btn test" disabled={running !== null} onClick={runMqtt}>Cek koneksi MQTT</button>
          </div>
          <TestResult steps={mqttRes} running={running === 'mqtt'} />
        </section>

        <section className="card">
          <h2 className="set-title">Database · Firebase</h2>
          <Field label="Tempel firebaseConfig (opsional)" hint="Salin dari Firebase console → Project settings → Your apps, lalu klik Isi otomatis">
            <div className="input-row">
              <textarea className="input" rows={1} placeholder="Tempel firebaseConfig di sini" value={snippet} onChange={(e) => setSnippet(e.target.value)} />
              <button type="button" className="btn pill-btn" disabled={!snippet.trim()} onClick={() => { setFb(parseFirebaseSnippet(snippet)); setSnippet(''); }}>Isi otomatis</button>
            </div>
          </Field>
          <Field label="databaseURL *" note="otomatis dari config">
            <input className="input" placeholder="https://xxx-default-rtdb.asia-southeast1.firebasedatabase.app" value={draft.firebase.databaseURL} onChange={(e) => setFb({ databaseURL: e.target.value })} />
          </Field>
          <Field label="apiKey *" note="otomatis dari config">
            <input className="input" autoComplete="off" placeholder="apiKey dari Firebase" value={draft.firebase.apiKey} onChange={(e) => setFb({ apiKey: e.target.value })} />
          </Field>
          <Field label="projectId *" note="otomatis dari config">
            <input className="input" placeholder="ID project" value={draft.firebase.projectId} onChange={(e) => setFb({ projectId: e.target.value })} />
          </Field>
          <Field label="authDomain" note="otomatis dari config">
            <input className="input" placeholder="ID project.firebaseapp.com" value={draft.firebase.authDomain} onChange={(e) => setFb({ authDomain: e.target.value })} />
          </Field>
          <Field label="appId" note="otomatis dari config">
            <input className="input" placeholder="appId dari Firebase" value={draft.firebase.appId} onChange={(e) => setFb({ appId: e.target.value })} />
          </Field>
          <Field label="Path data live" hint="Node yang ditimpa ESP32-S3 tiap 1 detik">
            <input className="input" placeholder="wheelchair/live" value={draft.firebase.livePath} onChange={(e) => setFb({ livePath: e.target.value })} />
          </Field>
          <Field label="Path rekaman dataset" hint="Sesi rekaman 10 Hz yang diunggah saat Stop Rekam">
            <input className="input" placeholder="wheelchair/recordings" value={draft.firebase.recordingsPath} onChange={(e) => setFb({ recordingsPath: e.target.value })} />
          </Field>
          <p className="set-note">Membaca /{cleanPath(draft.firebase.livePath)} dan /{cleanPath(draft.firebase.recordingsPath)}. Website tidak menulis ke database.</p>
          <div>
            <button type="button" className="btn test" disabled={running !== null} onClick={runFb}>Cek koneksi database</button>
          </div>
          <TestResult steps={fbRes} running={running === 'firebase'} />
        </section>
      </div>

      <div className={`card save-bar${dirty ? ' dirty' : ''}`}>
        <span role="status">{flash || (dirty ? 'Ada perubahan yang belum disimpan.' : 'Semua pengaturan tersimpan.')}</span>
        <button type="button" className="btn" onClick={() => { if (confirm('Kembalikan semua pengaturan ke konfigurasi bawaan proyek?')) { resetSettings(); startDataSource(DEFAULT_SETTINGS); } }}>Reset ke default</button>
        <button type="button" className="btn" disabled={!dirty} onClick={() => setDraft(saved)}>Batalkan</button>
        <button type="button" className="btn primary" disabled={!dirty} onClick={apply}>Simpan &amp; terapkan</button>
      </div>
    </main>
  );
}
