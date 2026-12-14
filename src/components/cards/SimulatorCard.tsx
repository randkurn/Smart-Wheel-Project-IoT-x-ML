// Alat uji simulator: paksa kelas jalan & hentikan data (uji tampilan offline)
import { useState } from 'react';
import { useSimulator } from '../../data';
import type { RoadClass } from '../../types/live';
import Card from '../Card';

export default function SimulatorCard() {
  const [, force] = useState(0);
  const sim = useSimulator();
  if (!sim) return null;
  const c = sim.controls;
  const refresh = () => force((n) => n + 1);
  return (
    <Card title="Kontrol Simulator" subtitle="Data tiruan di browser. Kelas jalan hanya berubah saat kursi maju.">
      <div className="btn-row">
        <select
          className="btn"
          aria-label="Permukaan jalan simulator"
          value={c.roadOverride ?? 'AUTO'}
          onChange={(e) => { sim.setRoad(e.target.value === 'AUTO' ? null : (e.target.value as RoadClass)); refresh(); }}
        >
          <option value="AUTO">Permukaan: bergantian otomatis</option>
          <option value="normal">Normal</option>
          <option value="bergelombang">Bergelombang</option>
          <option value="berlubang">Berlubang</option>
        </select>
        <button type="button" className={`btn${c.paused ? ' active' : ''}`} onClick={() => { sim.setPaused(!c.paused); refresh(); }}>
          {c.paused ? 'Lanjutkan data' : 'Hentikan data'}
        </button>
      </div>
    </Card>
  );
}
