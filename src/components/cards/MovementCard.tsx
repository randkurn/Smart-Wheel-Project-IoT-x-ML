// Kendali Pergerakan. Tombol HANYA menggerakkan simulator: dashboard tidak mengirim perintah ke alat,
// karena kendali & keselamatan tetap lokal di ESP32 + remote (lihat README).
import { useCallback, useEffect, useState } from 'react';
import down from '../../assets/arrow-down.png';
import left from '../../assets/arrow-left.png';
import right from '../../assets/arrow-right.png';
import up from '../../assets/arrow-up.png';
import { CONFIG } from '../../config';
import { useSimulator } from '../../data';
import { useDashboard } from '../../data/store';
import Segmented from '../ui/Segmented';

const DIRS = [
  { id: 'up', label: 'Maju', icon: up, t: 1, r: 0 },
  { id: 'left', label: 'Belok kiri', icon: left, t: 0, r: -1 },
  { id: 'right', label: 'Belok kanan', icon: right, t: 0, r: 1 },
  { id: 'down', label: 'Mundur', icon: down, t: -1, r: 0 },
] as const;

const MODES = [{ value: 'manual', label: 'Manual' }, { value: 'auto', label: 'Otomatis' }] as const;

export default function MovementCard() {
  const sim = useSimulator();
  const tel = useDashboard((s) => s.telemetry);
  const [, force] = useState(0);
  const refresh = () => force((n) => n + 1);

  const mode = sim?.controls.driveMode ?? 'manual';
  const estop = sim?.controls.estop ?? false;
  const manual = mode === 'manual';
  const limit = sim?.controls.maxRpm ?? 0;
  const actual = tel ? (Math.abs(tel.rpm_left) + Math.abs(tel.rpm_right)) / 2 : 0;

  // lepas tombol di mana pun / pindah tab / pindah halaman = berhenti
  const release = useCallback(() => sim?.setDrive(0, 0), [sim]);
  useEffect(() => {
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      window.removeEventListener('blur', release);
      release();
    };
  }, [release]);

  const stop = (
    <button
      type="button"
      className={`pad-btn stop${estop ? ' on' : ''}`}
      disabled={!sim}
      aria-pressed={estop}
      aria-label={estop ? 'Lepas E-stop' : 'Berhenti (E-stop)'}
      title={estop ? 'E-stop aktif — klik untuk melepas' : 'Berhenti (E-stop simulasi)'}
      onClick={() => { sim?.setEstop(!estop); refresh(); }}
    >
      {estop ? 'Lepas' : <i />}
    </button>
  );

  return (
    <section className="card movement">
      <div className="card-head">
        <h2 className="card-title">Kendali Pergerakan</h2>
        <Segmented label="Mode kendali" options={MODES} value={mode} disabled={!sim} onChange={(m) => { sim?.setDriveMode(m); refresh(); }} />
      </div>

      {manual ? (
        <div className="pad">
          {DIRS.map((d) => (
            <button
              key={d.id}
              type="button"
              className={`pad-btn ${d.id}`}
              disabled={!sim || estop}
              aria-label={d.label}
              title={`${d.label} (tahan)`}
              onPointerDown={() => sim?.setDrive(d.t, d.r)}
              onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) sim?.setDrive(d.t, d.r); }}
              onKeyUp={release}
              onBlur={release}
              onContextMenu={(e) => e.preventDefault()}
            >
              <img src={d.icon} alt="" draggable={false} />
            </button>
          ))}
          {stop}
        </div>
      ) : (
        <div className="pad-auto">
          <div className="auto-banner">{estop ? 'E-stop aktif' : 'Mode Otomatis'}</div>
          {stop}
        </div>
      )}

      {sim && manual ? (
        <label className="speed">
          <span>Kecepatan (RPM) <b>{limit}</b></span>
          <input
            type="range" min={0} max={CONFIG.maxRpm} step={1} value={limit}
            style={{ backgroundSize: `${(limit / CONFIG.maxRpm) * 100}% 100%` }}
            onChange={(e) => { sim.setMaxRpm(Number(e.target.value)); refresh(); }}
          />
        </label>
      ) : (
        <div className="speed">
          <span>Kecepatan Aktual (RPM) <b>{tel ? actual.toFixed(0) : '—'}</b></span>
          <div className="speed-bar"><span style={{ width: `${Math.min(100, (actual / CONFIG.maxRpm) * 100)}%` }} /></div>
        </div>
      )}
      {!sim && <p className="movement-note">Hanya aktif di mode Simulator. Alat asli tetap dikendalikan dari remote.</p>}
    </section>
  );
}
