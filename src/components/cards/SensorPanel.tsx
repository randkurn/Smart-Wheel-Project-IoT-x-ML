// Data Fitur — nilai sensor mentah (8 fitur) atau fitur turunan yang masuk ke model (5 fitur)
import { useState } from 'react';
import { useDashboard } from '../../data/store';
import { toModelFeatures, type ModelFeatures } from '../../data/features';
import { useFreshness } from '../../hooks/useFreshness';
import type { RawFeatures } from '../../types/contract';
import Segmented from '../ui/Segmented';
import Sparkline from '../ui/Sparkline';

interface Def<K> { key: K; name: string; unit?: string; digits: number; formula?: string }

const RAW: { group: string; items: Def<keyof RawFeatures>[] }[] = [
  { group: 'TOF (Jarak Permukaan)', items: [
    { key: 'tof_kiri_std', name: 'Gejolak sensor kiri', unit: 'mm', digits: 2 },
    { key: 'tof_kanan_std', name: 'Gejolak sensor kanan', unit: 'mm', digits: 2 },
  ] },
  { group: 'IMU (Akselerasi)', items: [
    { key: 'ax_std', name: 'Getaran maju-mundur', unit: 'LSB', digits: 0 },
    { key: 'ay_std', name: 'Getaran samping', unit: 'LSB', digits: 0 },
    { key: 'az_std', name: 'Getaran vertikal', unit: 'LSB', digits: 0 },
  ] },
  { group: 'IMU (Orientasi)', items: [
    { key: 'pitch_mean', name: 'Kemiringan depan-belakang', unit: '°', digits: 2 },
    { key: 'roll_mean', name: 'Kemiringan samping', unit: '°', digits: 2 },
  ] },
  { group: 'Encoder', items: [{ key: 'enc_speed_avg', name: 'Kecepatan roda', digits: 0 }] },
];

const MODEL: Def<keyof ModelFeatures>[] = [
  { key: 'tof_std_max', name: 'Gejolak permukaan maks', unit: 'mm', digits: 2, formula: 'max(tof_kiri_std, tof_kanan_std)' },
  { key: 'tof_std_mean', name: 'Gejolak permukaan rata-rata', unit: 'mm', digits: 2, formula: '(tof_kiri_std + tof_kanan_std) / 2' },
  { key: 'acc_std_magnitude', name: 'Getaran total', unit: 'LSB', digits: 0, formula: '√(ax_std² + ay_std² + az_std²)' },
  { key: 'orientation_magnitude', name: 'Kemiringan kursi', unit: '°', digits: 2, formula: '√(pitch_mean² + roll_mean²)' },
  { key: 'acc_std_per_speed', name: 'Getaran per kecepatan', digits: 2, formula: 'acc_std_magnitude / max(enc_speed_avg, 50)' },
];

const VIEWS = [{ value: 'model', label: 'Fitur Input Model' }, { value: 'raw', label: 'Data Sensor Mentah' }] as const;

function Tile<K extends string>({ def, values }: { def: Def<K>; values: (number | null)[] }) {
  const v = values[values.length - 1] ?? null;
  return (
    <div className="tile">
      <div className="tile-name">{def.name}</div>
      <div className="tile-key">{def.key}</div>
      <div className="tile-value">
        {v == null ? '—' : v.toFixed(def.digits)}
        {v != null && def.unit && <span className={def.unit === '°' ? 'deg' : ''}>{def.unit}</span>}
      </div>
      {v == null ? <div className="tile-none">Belum dikirim perangkat</div> : <Sparkline values={values} />}
      {def.formula && <div className="tile-formula">{def.formula}</div>}
    </div>
  );
}

export default function SensorPanel() {
  const [view, setView] = useState<'model' | 'raw'>('raw');
  const hist = useDashboard((s) => s.featureHistory);
  const { dataStale } = useFreshness();
  const last = hist.slice(-100); // ±10 s
  const model = view === 'model' ? last.map(toModelFeatures) : [];

  return (
    <section className={`card sensors${hist.length && dataStale ? ' stale' : ''}`}>
      <div className="card-head">
        <h2 className="card-title">Data Fitur</h2>
        <Segmented label="Tampilan data" className="wide" options={VIEWS} value={view} onChange={setView} />
      </div>
      {!last.length ? (
        <div className="empty">Menunggu telemetri…</div>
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
            {MODEL.map((d) => <Tile key={d.key} def={d} values={model.map((p) => p[d.key])} />)}
          </div>
        </div>
      )}
    </section>
  );
}
