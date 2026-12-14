// Data Fitur: 5 fitur input model (dihitung ESP32-S3) atau sensor mentah per jendela 1 s.
// Data encoder ada di halaman Sensor & Perangkat.
import { useState } from 'react';
import { useDashboard, type LivePoint } from '../../data/store';
import { useFreshness } from '../../hooks/useFreshness';
import Segmented from '../ui/Segmented';
import Sparkline from '../ui/Sparkline';

type Key = Exclude<keyof LivePoint, 't' | 'cls' | 'moving'>;
interface Def { key: Key; field: string; name: string; unit?: string; digits: number; formula?: string }

const RAW: { group: string; items: Def[] }[] = [
  { group: 'ToF (jarak ke permukaan)', items: [
    { key: 'tofLStd', field: 'raw_tof_kiri_std', name: 'Gejolak sensor kiri', unit: 'mm', digits: 2 },
    { key: 'tofRStd', field: 'raw_tof_kanan_std', name: 'Gejolak sensor kanan', unit: 'mm', digits: 2 },
  ] },
  { group: 'IMU (getaran)', items: [
    { key: 'ax', field: 'raw_ax_std', name: 'Maju-mundur', unit: 'LSB', digits: 0 },
    { key: 'ay', field: 'raw_ay_std', name: 'Samping', unit: 'LSB', digits: 0 },
    { key: 'az', field: 'raw_az_std', name: 'Vertikal', unit: 'LSB', digits: 0 },
  ] },
  { group: 'IMU (kemiringan)', items: [
    { key: 'pitch', field: 'raw_pitch_mean', name: 'Depan-belakang', unit: '°', digits: 2 },
    { key: 'roll', field: 'raw_roll_mean', name: 'Samping', unit: '°', digits: 2 },
  ] },
];

const MODEL: Def[] = [
  { key: 'tofMax', field: 'f_tof_std_max', name: 'Gejolak permukaan maks', unit: 'mm', digits: 2, formula: 'max(tof_kiri_std, tof_kanan_std)' },
  { key: 'tofMean', field: 'f_tof_std_mean', name: 'Gejolak permukaan rata-rata', unit: 'mm', digits: 2, formula: '(tof_kiri_std + tof_kanan_std) / 2' },
  { key: 'acc', field: 'f_acc_std_mag', name: 'Getaran total', unit: 'LSB', digits: 0, formula: '√(ax_std² + ay_std² + az_std²)' },
  { key: 'ori', field: 'f_ori_mag', name: 'Kemiringan kursi', unit: '°', digits: 2, formula: '√(pitch_mean² + roll_mean²)' },
  { key: 'accSpd', field: 'f_acc_per_speed', name: 'Getaran per kecepatan', digits: 2, formula: 'acc_std_magnitude / max(enc_speed_avg, 50)' },
];

const VIEWS = [{ value: 'model', label: 'Fitur Input Model' }, { value: 'raw', label: 'Data Sensor Mentah' }] as const;

function Tile({ def, values }: { def: Def; values: number[] }) {
  const v = values.length ? values[values.length - 1] : null;
  return (
    <div className="tile">
      <div className="tile-name">{def.name}</div>
      <div className="tile-key">{def.field}</div>
      <div className="tile-value">
        {v == null ? '—' : v.toFixed(def.digits)}
        {v != null && def.unit && <span className={def.unit === '°' ? 'deg' : ''}>{def.unit}</span>}
      </div>
      <Sparkline values={values} />
      {def.formula && <div className="tile-formula">{def.formula}</div>}
    </div>
  );
}

export default function SensorPanel() {
  const [view, setView] = useState<'model' | 'raw'>('model');
  const hist = useDashboard((s) => s.history);
  const { online } = useFreshness();
  const last = hist.slice(-60); // 1 menit terakhir

  return (
    <section className={`card sensors${hist.length && !online ? ' stale' : ''}`}>
      <div className="card-head">
        <h2 className="card-title">Data Fitur</h2>
        <Segmented label="Tampilan data" className="wide" options={VIEWS} value={view} onChange={setView} />
      </div>
      {!last.length ? (
        <div className="empty">Menunggu data baru dari ESP32-S3…</div>
      ) : view === 'raw' ? (
        <div className="card-body">
          {RAW.map((g) => (
            <div key={g.group}>
              <h3 className="tile-group">{g.group}</h3>
              <div className="tiles">
                {g.items.map((d) => <Tile key={d.key} def={d} values={last.map((p) => p[d.key])} />)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card-body">
          <div className="tiles model">
            {MODEL.map((d) => <Tile key={d.key} def={d} values={last.map((p) => p[d.key])} />)}
          </div>
        </div>
      )}
    </section>
  );
}
