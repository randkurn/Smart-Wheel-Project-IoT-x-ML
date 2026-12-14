// Kondisi jalan hasil Edge AI di ESP32-S3. Warna kartu mengikuti kelas.
import type { CSSProperties } from 'react';
import { CONFIG, ROAD_META } from '../../config';
import { useDashboard } from '../../data/store';
import { useFreshness } from '../../hooks/useFreshness';

export default function SurfaceCard() {
  const d = useDashboard((s) => s.live);
  const { online } = useFreshness();
  const meta = d && online ? ROAD_META[d.road_class] : null;
  const conf = d?.confidence ?? 0;
  const style = meta ? ({ '--tone': meta.color, '--tone-bar': meta.bar } as CSSProperties) : undefined;
  const note = !d ? null : !online ? 'data terakhir, alat offline' : !d.is_moving ? 'kursi tidak maju, kelas ditahan' : conf < CONFIG.minConfidence ? 'confidence rendah' : null;

  return (
    <section className={`card road${meta ? '' : ' road-off'}`} style={style} title={d ? `Batas PWM kelas ini ${ROAD_META[d.road_class].maxPwm}` : undefined}>
      <h2 className="card-title">Kondisi Jalan</h2>
      <div className="road-class">{d ? ROAD_META[d.road_class].label : 'Menunggu data'}</div>
      <div className="road-pct">
        {note && <span className="road-note">{note}</span>}
        {d ? `${conf.toFixed(1)}%` : '—'}
      </div>
      <div className="road-bar"><span style={{ width: `${meta ? Math.min(100, conf) : 0}%` }} /></div>
    </section>
  );
}
