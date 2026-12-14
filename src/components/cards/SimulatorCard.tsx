// Alat uji simulator: paksa jenis lintasan & putus data (uji tampilan STALE)
import { useState } from 'react';
import { useSimulator } from '../../data';
import type { TerrainClass } from '../../types/contract';
import Card from '../Card';

export default function SimulatorCard() {
  const [, force] = useState(0);
  const sim = useSimulator();
  if (!sim) return null;
  const c = sim.controls;
  const refresh = () => force((n) => n + 1);
  return (
    <Card title="Kontrol Simulator" subtitle="Untuk menguji tampilan tanpa alat">
      <div className="btn-row">
        <select
          className="btn"
          aria-label="Jenis lintasan simulator"
          value={c.terrainOverride ?? 'AUTO'}
          onChange={(e) => { sim.setTerrain(e.target.value === 'AUTO' ? null : (e.target.value as TerrainClass)); refresh(); }}
        >
          <option value="AUTO">Lintasan: siklus otomatis</option>
          <option value="NORMAL">Normal</option>
          <option value="BERGELOMBANG">Bergelombang</option>
          <option value="BERLUBANG">Berlubang</option>
        </select>
        <button type="button" className={`btn${c.paused ? ' active' : ''}`} onClick={() => { sim.setPaused(!c.paused); refresh(); }}>
          {c.paused ? 'Lanjutkan data' : 'Putus data'}
        </button>
      </div>
    </Card>
  );
}
