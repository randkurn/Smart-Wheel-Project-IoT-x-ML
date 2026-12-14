// Kendali ringkas di dashboard: D-pad tahan-untuk-jalan, rem dinamo, dan mode otomatis.
// Perintah dikirim lewat MQTT (cmd/drive, cmd/servo, cmd/auto). Kendali lengkap ada di halaman Kendali.
import { useCallback, useEffect, useRef } from 'react';
import down from '../../assets/arrow-down.png';
import left from '../../assets/arrow-left.png';
import right from '../../assets/arrow-right.png';
import up from '../../assets/arrow-up.png';
import { CONFIG } from '../../config';
import { control } from '../../data/control';
import { useDashboard } from '../../data/store';
import { useControlPrefs } from '../../hooks/useControlPrefs';
import type { DriveCmd } from '../../types/live';
import Segmented from '../ui/Segmented';

const DIRS: { id: string; cmd: DriveCmd; label: string; icon: string }[] = [
  { id: 'up', cmd: 'MAJU', label: 'Maju', icon: up },
  { id: 'left', cmd: 'KIRI', label: 'Belok kiri', icon: left },
  { id: 'right', cmd: 'KANAN', label: 'Belok kanan', icon: right },
  { id: 'down', cmd: 'MUNDUR', label: 'Mundur', icon: down },
];

const MODES = [{ value: 'manual', label: 'Manual' }, { value: 'auto', label: 'Otomatis' }] as const;

/** Bisa kirim perintah? (simulator selalu bisa; alat asli butuh MQTT terhubung) */
export function useCanControl() {
  const source = useDashboard((s) => s.source);
  const mqtt = useDashboard((s) => s.link.mqtt);
  return source === 'simulator' || mqtt === 'ok';
}

export default function MovementCard() {
  const d = useDashboard((s) => s.live);
  const online = useDashboard((s) => s.online);
  const can = useCanControl();
  const [prefs, setPrefs] = useControlPrefs();
  const holding = useRef<DriveCmd | null>(null);
  const brake = d?.brake_manual ?? false;
  const manual = prefs.mode === 'manual';

  // lepas tombol di mana pun / pindah tab / pindah halaman = STOP (firmware tidak punya timeout web)
  const release = useCallback(() => {
    if (!holding.current) return;
    holding.current = null;
    control.drive('STOP', 0);
  }, []);
  useEffect(() => {
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', release);
      release();
    };
  }, [release]);

  const press = (cmd: DriveCmd) => {
    holding.current = cmd;
    control.drive(cmd, prefs.speed);
  };

  const brakeBtn = (
    <button
      type="button"
      className={`pad-btn stop${brake ? ' on' : ''}`}
      disabled={!can}
      aria-pressed={brake}
      aria-label={brake ? 'Lepas rem dinamo' : 'Rem dinamo'}
      title={brake ? 'Rem aktif, klik untuk melepas' : 'Rem dinamo (short-brake)'}
      onClick={() => { release(); control.brake(!brake); }}
    >
      {brake ? 'Lepas' : <i />}
    </button>
  );

  const actual = d && online ? d.final_pwm : 0;

  return (
    <section className="card movement">
      <div className="card-head">
        <h2 className="card-title">Kendali Pergerakan</h2>
        <Segmented label="Mode kendali" options={MODES} value={prefs.mode} disabled={!can} onChange={(m) => setPrefs({ mode: m })} />
      </div>

      {manual ? (
        <div className="pad">
          {DIRS.map((b) => (
            <button
              key={b.id}
              type="button"
              className={`pad-btn ${b.id}`}
              disabled={!can || brake}
              aria-label={b.label}
              title={`${b.label} (tahan)`}
              onPointerDown={(e) => { e.preventDefault(); press(b.cmd); }}
              onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) press(b.cmd); }}
              onKeyUp={release}
              onBlur={release}
              onContextMenu={(e) => e.preventDefault()}
            >
              <img src={b.icon} alt="" draggable={false} />
            </button>
          ))}
          {brakeBtn}
        </div>
      ) : (
        <div className="pad-auto">
          <button type="button" className="auto-banner" disabled={!can || brake} onClick={() => control.autoStart(prefs.autoDuration, prefs.speed, prefs.autoBrake)}>
            Maju otomatis {prefs.autoDuration} s
          </button>
          <div className="pad-auto-row">
            <button type="button" className="btn" disabled={!can} onClick={() => control.autoStop()}>Hentikan</button>
            {brakeBtn}
          </div>
        </div>
      )}

      <label className="speed">
        <span>Kecepatan (PWM) <b>{prefs.speed}</b></span>
        <input
          type="range" min={70} max={CONFIG.maxPwm} step={5} value={prefs.speed}
          style={{ backgroundSize: `${((prefs.speed - 70) / (CONFIG.maxPwm - 70)) * 100}% 100%` }}
          onChange={(e) => setPrefs({ speed: Number(e.target.value) })}
        />
      </label>
      <div className="speed">
        <span>PWM ke motor <b>{d && online ? actual : '—'}</b></span>
        <div className="speed-bar"><span style={{ width: `${(actual / CONFIG.maxPwm) * 100}%` }} /></div>
      </div>
      {!can && <p className="movement-note">MQTT belum terhubung, tombol nonaktif. Cek broker di Pengaturan.</p>}
    </section>
  );
}
