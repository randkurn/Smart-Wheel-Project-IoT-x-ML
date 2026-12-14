// SW-01 Kondisi permukaan — kelas + confidence. Warna kartu mengikuti kelas lintasan.
import type { CSSProperties } from 'react';
import { CONFIG, TERRAIN_META } from '../../config';
import { useDashboard } from '../../data/store';
import { useFreshness } from '../../hooks/useFreshness';

export default function SurfaceCard() {
  const pred = useDashboard((s) => s.prediction);
  const { predStale, predAgeMs } = useFreshness();
  const meta = pred && !predStale ? TERRAIN_META[pred.terrain_class] : null;
  const pct = pred ? pred.confidence * 100 : 0;
  const lowConf = pred != null && pred.confidence < 0.6;
  const style = meta ? ({ '--tone': meta.color, '--tone-bar': meta.bar } as CSSProperties) : undefined;
  const info = pred
    ? `Model ${pred.model_version} · umur prediksi ${((predAgeMs ?? 0) / 1000).toFixed(1)} s · batas kecepatan ${CONFIG.speedCapPct[pred.terrain_class]}%`
    : undefined;

  return (
    <section className={`card road${meta ? '' : ' road-off'}`} style={style} title={info}>
      <h2 className="card-title">Kondisi Jalan</h2>
      <div className="road-class">{!pred ? 'Menunggu data' : meta ? meta.label : 'Kedaluwarsa'}</div>
      <div className="road-pct">
        {pred?.model_version.startsWith('sim') && <span className="road-note">prediksi tiruan</span>}
        {meta ? `${pct.toFixed(1)}%${lowConf ? ' · rendah' : ''}` : '—'}
      </div>
      <div className="road-bar"><span style={{ width: `${meta ? pct : 0}%` }} /></div>
    </section>
  );
}
