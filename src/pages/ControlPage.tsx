// Kendali lengkap: D-pad/keyboard, joystick, mode otomatis, rem dinamo, adaptive limiter, rekam dataset.
// Semua perintah lewat MQTT cmd/* ke ESP32-S3. Remote ESP32-C3 tetap prioritas 1,5 s di atas website.
import { lazy, Suspense, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import down from '../assets/arrow-down.png';
import left from '../assets/arrow-left.png';
import right from '../assets/arrow-right.png';
import up from '../assets/arrow-up.png';
import Card from '../components/Card';
import { useCanControl } from '../components/cards/MovementCard';
import { CONFIG, controlSourceLabel, MOTOR_LABEL, ROAD_META } from '../config';
import { control } from '../data/control';
import { useDashboard } from '../data/store';
import { useControlPrefs } from '../hooks/useControlPrefs';
import { useDrive } from '../hooks/useDrive';
import { useNow } from '../hooks/useNow';
import { ROAD_CLASSES, type DriveCmd, type RoadClass } from '../types/live';

const Wheelchair3D = lazy(() => import('../components/visual/Wheelchair3D'));

const MIN_PWM = 70;
const KEYS: Record<string, DriveCmd> = {
  ArrowUp: 'MAJU', ArrowDown: 'MUNDUR', ArrowLeft: 'KIRI', ArrowRight: 'KANAN',
  w: 'MAJU', s: 'MUNDUR', a: 'KIRI', d: 'KANAN', ' ': 'STOP',
};
const PAD: { id: string; cmd: DriveCmd; label: string; icon: string; key: string }[] = [
  { id: 'up', cmd: 'MAJU', label: 'Maju', icon: up, key: 'W / ↑' },
  { id: 'left', cmd: 'KIRI', label: 'Belok kiri', icon: left, key: 'A / ←' },
  { id: 'right', cmd: 'KANAN', label: 'Belok kanan', icon: right, key: 'D / →' },
  { id: 'down', cmd: 'MUNDUR', label: 'Mundur', icon: down, key: 'S / ↓' },
];

type Mode = 'dpad' | 'joy' | 'auto';
const MODES: { id: Mode; label: string }[] = [
  { id: 'dpad', label: 'D-pad & keyboard' },
  { id: 'joy', label: 'Joystick' },
  { id: 'auto', label: 'Otomatis' },
];

function DPad({ disabled }: { disabled: boolean }) {
  const { press, release, holding } = useDrive();
  const [active, setActive] = useState<DriveCmd | null>(null);

  useEffect(() => {
    if (disabled) return;
    const down = (e: KeyboardEvent) => {
      const t = (e.target as HTMLElement).tagName;
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(t)) return;
      const cmd = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!cmd) return;
      e.preventDefault();
      if (e.repeat) return;
      press(cmd);
      setActive(cmd === 'STOP' ? null : cmd);
    };
    const upKey = (e: KeyboardEvent) => {
      const cmd = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (cmd && cmd === holding.current) { release(); setActive(null); }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', upKey);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', upKey); };
  }, [disabled, press, release, holding]);

  useEffect(() => {
    const clear = () => setActive(null);
    window.addEventListener('pointerup', clear);
    return () => window.removeEventListener('pointerup', clear);
  }, []);

  return (
    <div className="ctl-pad-wrap">
      <div className="pad big">
        {PAD.map((b) => (
          <button
            key={b.id}
            type="button"
            className={`pad-btn ${b.id}${active === b.cmd ? ' pressed' : ''}`}
            disabled={disabled}
            aria-label={`${b.label} (${b.key})`}
            title={`${b.label} · tahan · keyboard ${b.key}`}
            onPointerDown={(e) => { e.preventDefault(); press(b.cmd); setActive(b.cmd); }}
            onContextMenu={(e) => e.preventDefault()}
          >
            <img src={b.icon} alt="" draggable={false} />
          </button>
        ))}
        <button type="button" className="pad-btn stop" disabled={disabled} aria-label="Berhenti (spasi)" title="Berhenti · keyboard spasi" onClick={() => { press('STOP'); setActive(null); }}>
          <i />
        </button>
      </div>
      <p className="note center">Tahan tombol untuk jalan, lepas untuk berhenti. Keyboard: WASD atau panah, spasi untuk STOP.</p>
    </div>
  );
}

function Joystick({ disabled }: { disabled: boolean }) {
  const [prefs] = useControlPrefs();
  const { press, release } = useDrive();
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [read, setRead] = useState<{ cmd: DriveCmd; pwm: number }>({ cmd: 'STOP', pwm: 0 });
  const last = useRef({ cmd: 'STOP' as DriveCmd, pwm: 0, at: 0 });
  const dragging = useRef(false);

  const update = (cx: number, cy: number) => {
    const r = base.current!.getBoundingClientRect();
    const maxR = r.width / 2 - 30;
    let dx = cx - (r.left + r.width / 2);
    let dy = cy - (r.top + r.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
    setKnob({ x: dx, y: dy });
    const norm = Math.min(1, dist / maxR);
    let cmd: DriveCmd = 'STOP';
    let pwm = 0;
    if (norm >= 0.22) {
      cmd = Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 'MAJU' : 'MUNDUR') : (dx < 0 ? 'KIRI' : 'KANAN');
      pwm = Math.round(MIN_PWM + ((norm - 0.22) / 0.78) * (prefs.speed - MIN_PWM));
    }
    setRead({ cmd, pwm });
    const now = Date.now();
    const l = last.current;
    if (cmd !== l.cmd || (Math.abs(pwm - l.pwm) >= 12 && now - l.at >= 100)) {
      last.current = { cmd, pwm, at: now };
      if (cmd === 'STOP') release(); else press(cmd, pwm);
    }
  };
  const end = () => {
    if (!dragging.current) return;
    dragging.current = false;
    setKnob({ x: 0, y: 0 });
    setRead({ cmd: 'STOP', pwm: 0 });
    last.current = { cmd: 'STOP', pwm: 0, at: Date.now() };
    release();
  };

  return (
    <div className="ctl-pad-wrap">
      <div
        ref={base}
        className={`joy${disabled ? ' disabled' : ''}`}
        onPointerDown={(e: RPointerEvent) => { if (disabled) return; e.preventDefault(); dragging.current = true; base.current!.setPointerCapture(e.pointerId); update(e.clientX, e.clientY); }}
        onPointerMove={(e: RPointerEvent) => { if (dragging.current) update(e.clientX, e.clientY); }}
        onPointerUp={end}
        onPointerCancel={end}
        role="application"
        aria-label="Joystick virtual"
      >
        <span className="joy-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
      </div>
      <p className="note center mono">{MOTOR_LABEL[read.cmd]} · PWM {read.pwm} (maks {prefs.speed})</p>
    </div>
  );
}

function AutoMode({ disabled, brake }: { disabled: boolean; brake: boolean }) {
  const [prefs, setPrefs] = useControlPrefs();
  const auto = useDashboard((s) => s.live?.control_source === 'AUTO');
  return (
    <div className="ctl-auto">
      <p className="note">Kursi maju lurus selama durasi yang ditentukan dengan timer di ESP32-S3, lalu berhenti sendiri. Limiter Edge AI tetap aktif.</p>
      <div className="set-cols">
        <label className="field">
          <span className="field-label">Durasi <small>{prefs.autoDuration} s</small></span>
          <input className="input" type="number" min={0.5} max={60} step={0.5} value={prefs.autoDuration} onChange={(e) => setPrefs({ autoDuration: Math.min(60, Math.max(0.5, Number(e.target.value) || 5)) })} />
        </label>
        <label className="field">
          <span className="field-label">PWM <small>{MIN_PWM}–{CONFIG.maxPwm}</small></span>
          <input className="input" type="number" min={MIN_PWM} max={CONFIG.maxPwm} step={5} value={prefs.speed} onChange={(e) => setPrefs({ speed: Math.min(CONFIG.maxPwm, Math.max(MIN_PWM, Number(e.target.value) || 140)) })} />
        </label>
      </div>
      <label className="check"><input type="checkbox" checked={prefs.autoBrake} onChange={(e) => setPrefs({ autoBrake: e.target.checked })} /> Aktifkan rem dinamo setelah selesai</label>
      <div className="btn-row">
        <button type="button" className="btn primary big" disabled={disabled || brake} onClick={() => control.autoStart(prefs.autoDuration, prefs.speed, prefs.autoBrake)}>Mulai maju {prefs.autoDuration} s</button>
        <button type="button" className="btn big" disabled={disabled} onClick={() => control.autoStop()}>Hentikan</button>
        {auto && <span className="pill info"><span className="dot" />Mode otomatis berjalan</span>}
      </div>
      {brake && <p className="note">Lepas rem dinamo dulu sebelum mode otomatis.</p>}
    </div>
  );
}

function Recorder({ disabled }: { disabled: boolean }) {
  const d = useDashboard((s) => s.live);
  const online = useDashboard((s) => s.online);
  const [label, setLabel] = useState<RoadClass>('normal');
  const [name, setName] = useState('');
  const n = d?.rec_count ?? 0;
  const state = !d || !online ? 'off' : d.rec_uploading ? 'upload' : d.rec_active ? 'rec' : 'idle';

  const start = () => {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
    const custom = name.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
    control.recordStart(label, custom || `${label}_${stamp}`);
  };

  return (
    <Card title="Rekam Dataset" subtitle={`10 Hz ke RAM ESP32-S3, maks ${CONFIG.recMaxRows.toLocaleString('id-ID')} baris, lalu diunggah ke Firebase`}
      right={<span className={`pill ${state === 'rec' ? 'bad' : state === 'upload' ? 'warn' : state === 'idle' ? 'ok' : 'off'}`}><span className="dot" />{{ off: 'Alat offline', idle: 'Siap', rec: 'Merekam', upload: 'Mengunggah' }[state]}</span>}>
      <div className="set-cols">
        <label className="field">
          <span className="field-label">Label jalan</span>
          <select className="input" value={label} disabled={state === 'rec'} onChange={(e) => setLabel(e.target.value as RoadClass)}>
            {ROAD_CLASSES.map((c) => <option key={c} value={c}>{ROAD_META[c].label}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">Nama sesi <small>opsional</small></span>
          <input className="input" placeholder={`${label}_YYYYMMDDHHMMSS`} value={name} disabled={state === 'rec'} onChange={(e) => setName(e.target.value)} />
        </label>
      </div>
      <div className="pwm-row">
        <span className="mono">{n.toLocaleString('id-ID')} baris</span>
        <div className="bar"><span style={{ width: `${Math.min(100, (n / CONFIG.recMaxRows) * 100)}%`, background: state === 'rec' ? 'var(--bad)' : 'var(--teal)' }} /></div>
        <b className="mono">{(n / 10).toFixed(1)} s</b>
      </div>
      <div className="btn-row">
        <button type="button" className="btn primary" disabled={disabled || state === 'rec' || state === 'upload'} onClick={start}>Mulai rekam</button>
        <button type="button" className="btn" disabled={disabled || state !== 'rec'} onClick={() => control.recordStop()}>Stop &amp; unggah</button>
      </div>
      <p className="note">{d?.rec_status ? `Status terakhir: ${d.rec_status}. ` : ''}Hasilnya muncul di Histori → Rekaman dataset, bisa diunduh sebagai CSV 20 kolom.</p>
    </Card>
  );
}

export default function ControlPage() {
  const d = useDashboard((s) => s.live);
  const online = useDashboard((s) => s.online);
  const source = useDashboard((s) => s.source);
  const mqtt = useDashboard((s) => s.link.mqtt);
  const mqttError = useDashboard((s) => s.link.mqttError);
  const can = useCanControl();
  const [prefs, setPrefs] = useControlPrefs();
  const [mode, setMode] = useState<Mode>('dpad');
  const fastRaw = useDashboard((s) => s.fast);
  const now = useNow(500);
  // Status MQTT {prefix}/state (±0,1 s) dipakai bila baru; selain itu Firebase /live (±1 s)
  const fast = fastRaw && now - fastRaw.at < 3000 ? fastRaw : null;
  const brake = fast?.brake ?? d?.brake_manual ?? false;
  const src = fast?.src ?? d?.control_source;
  const remote = (online || fast != null) && (src === 'REMOTE' || src === 'FISIK');
  const v = d && online ? d : null;
  const motor = fast?.cmd ?? v?.motor_status;
  const pwm = fast?.pwm ?? v?.final_pwm;
  const maxPwm = fast?.maxPwm ?? v?.max_pwm;
  const cls = fast?.cls ?? v?.road_class;
  const conf = fast?.conf ?? v?.confidence;

  return (
    <main className="content">
      {!can ? (
        <div className="banner bad">
          <b>Kendali nonaktif.</b> {mqtt === 'connecting' ? 'Sedang menyambung ke broker MQTT…' : `MQTT ${mqtt === 'error' ? `error: ${mqttError}` : 'belum terhubung'}.`} Atur broker di Pengaturan.
        </div>
      ) : remote ? (
        <div className="banner warn"><b>Remote ESP32-C3 sedang dipakai.</b> Perintah dari website diabaikan selama 1,5 detik setelah tombol remote terakhir ditekan.</div>
      ) : (
        <div className="banner">
          {source === 'simulator' ? 'Mode simulator: perintah menggerakkan kursi tiruan di browser.' : online ? 'Terhubung. Perintah dikirim lewat MQTT ke ESP32-S3.' : 'MQTT terhubung, tapi ESP32-S3 sedang offline. Perintah tidak akan dijalankan.'}
        </div>
      )}

      <div className="grid">
        <div className="span-7">
          <section className="card ctl">
            <div className="card-head">
              <h2 className="card-title">Kendali Pergerakan</h2>
              <div className="chips" role="tablist" aria-label="Cara kendali">
                {MODES.map((m) => <button key={m.id} type="button" role="tab" className="chip-btn" aria-selected={mode === m.id} onClick={() => setMode(m.id)}>{m.label}</button>)}
              </div>
            </div>
            {mode === 'dpad' ? <DPad disabled={!can || brake} /> : mode === 'joy' ? <Joystick disabled={!can || brake} /> : <AutoMode disabled={!can} brake={brake} />}
            {mode !== 'auto' && (
              <label className="speed">
                <span>{mode === 'joy' ? 'PWM maksimum joystick' : 'Kecepatan (PWM)'} <b>{prefs.speed}</b></span>
                <input
                  type="range" min={MIN_PWM} max={CONFIG.maxPwm} step={5} value={prefs.speed}
                  style={{ backgroundSize: `${((prefs.speed - MIN_PWM) / (CONFIG.maxPwm - MIN_PWM)) * 100}% 100%` }}
                  onChange={(e) => setPrefs({ speed: Number(e.target.value) })}
                />
              </label>
            )}
            {brake && mode !== 'auto' && <p className="note">Rem dinamo aktif: tombol arah dikunci sampai rem dilepas.</p>}
          </section>
        </div>

        <div className="span-5 col">
          <Card title="Keselamatan" subtitle="Rem short-brake TB6612FNG & pembatas kecepatan Edge AI">
            <button type="button" className={`brake-btn${brake ? ' on' : ''}`} disabled={!can} aria-pressed={brake} onClick={() => control.brake(!brake)}>
              <b>{brake ? 'Lepas rem dinamo' : 'Rem dinamo'}</b>
              <span>{brake ? 'Rem aktif, motor ditahan' : 'Hentikan & tahan motor'}</span>
            </button>
            <label className="switch-row">
              <span>
                <b>Adaptive speed limiter</b>
                <small>Batas PWM otomatis 185 / 130 / 90 sesuai kelas jalan</small>
              </span>
              <input type="checkbox" role="switch" className="switch" disabled={!can || !d} checked={d?.adaptive_enabled ?? true} onChange={(e) => control.adaptive(e.target.checked)} />
            </label>
            {d && !d.adaptive_enabled && <p className="note bad-text">Limiter mati: kursi bisa melaju PWM penuh di jalan rusak.</p>}
          </Card>
          <Card title="Respons Alat" subtitle={fast ? 'Dari MQTT state, ±0,1 detik' : 'Dari /wheelchair/live, ±1 detik'} stale={!fast && d != null && !online}>
            <dl className="kv">
              <dt>Gerak motor</dt><dd>{motor ? MOTOR_LABEL[motor] ?? motor : '—'}</dd>
              <dt>PWM ke motor</dt><dd className="mono">{pwm != null ? `${pwm} / batas ${maxPwm ?? '—'}` : '—'}</dd>
              <dt>Kondisi jalan</dt><dd>{cls ? <b style={{ color: ROAD_META[cls].color }}>{ROAD_META[cls].label}{conf != null ? ` · ${conf.toFixed(0)}%` : ''}</b> : '—'}</dd>
              <dt>Sumber kendali</dt><dd>{src && (fast || v) ? controlSourceLabel(src) : '—'}</dd>
              {fast?.latency != null && <><dt>Latensi</dt><dd className="mono">{fast.latency} ms</dd></>}
            </dl>
          </Card>
        </div>

        <div className="span-7"><Recorder disabled={!can} /></div>
        <div className="span-5">
          <Suspense fallback={<Card title="Visual 3D Kursi Roda"><div className="empty">Memuat 3D…</div></Card>}>
            <Wheelchair3D height={220} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
