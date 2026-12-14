// Grafik garis waktu dari riwayat /wheelchair/live (1 titik per detik).
// Latar diberi pita warna kelas jalan supaya perubahan prediksi terlihat bersama nilainya.
import { CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ROAD_META } from '../../config';
import type { LivePoint } from '../../data/store';
import { fmtClock } from '../../format';
import type { RoadClass } from '../../types/live';

export interface Series {
  key: Exclude<keyof LivePoint, 't' | 'cls' | 'moving'>;
  name: string;
  color: string;
  unit?: string;
  digits?: number;
}

interface Props {
  data: LivePoint[];
  series: Series[];
  height?: number;
  /** tampilkan pita kelas jalan di latar */
  bands?: boolean;
  yDomain?: [number | 'auto', number | 'auto'];
}

function segments(data: LivePoint[]) {
  const out: { x1: number; x2: number; cls: RoadClass }[] = [];
  for (const p of data) {
    const last = out[out.length - 1];
    if (last && last.cls === p.cls) last.x2 = p.t;
    else out.push({ x1: last ? last.x2 : p.t, x2: p.t, cls: p.cls });
  }
  return out;
}

export default function TrendChart({ data, series, height = 220, bands = true, yDomain = [0, 'auto'] }: Props) {
  if (data.length < 2) return <div className="empty" style={{ height }}>Grafik muncul setelah beberapa detik data baru masuk</div>;
  const unitOf = (name: string) => series.find((s) => s.name === name);
  return (
    <div className="chart" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: -8 }}>
          {bands && segments(data).map((s, i) => (
            <ReferenceArea key={i} x1={s.x1} x2={s.x2} fill={ROAD_META[s.cls].bar} fillOpacity={s.cls === 'normal' ? 0.07 : 0.14} strokeOpacity={0} ifOverflow="hidden" />
          ))}
          <CartesianGrid stroke="#dfe9e8" vertical={false} />
          <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={fmtClock} tick={{ fontSize: 11, fill: '#5b7d79' }} tickLine={false} axisLine={{ stroke: '#b9cfcc' }} minTickGap={40} />
          <YAxis domain={yDomain} tick={{ fontSize: 11, fill: '#5b7d79' }} tickLine={false} axisLine={false} width={48} allowDecimals />
          <Tooltip
            isAnimationActive={false}
            labelFormatter={(t: number, items) => {
              const p = items?.[0]?.payload as LivePoint | undefined;
              return `${fmtClock(t)}${p ? ` · ${ROAD_META[p.cls].label}${p.moving ? '' : ' (diam)'}` : ''}`;
            }}
            formatter={(v: number, name: string) => {
              const s = unitOf(name);
              return [`${v.toFixed(s?.digits ?? 1)}${s?.unit ? ` ${s.unit}` : ''}`, name];
            }}
            contentStyle={{ borderRadius: 8, borderColor: '#9fd1cb', fontSize: 12 }}
            cursor={{ stroke: '#3d6b66', strokeDasharray: '3 3' }}
          />
          {series.map((s) => (
            <Line key={s.key} dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Legenda HTML: warna seri + nama, dan keterangan pita kelas. */
export function ChartLegend({ series, bands = true }: { series: Series[]; bands?: boolean }) {
  return (
    <div className="legend">
      {series.length > 1 && series.map((s) => <span key={s.key}><i className="swatch line" style={{ background: s.color }} />{s.name}</span>)}
      {bands && (Object.keys(ROAD_META) as RoadClass[]).map((c) => (
        <span key={c}><i className="swatch band" style={{ background: ROAD_META[c].bar }} />{ROAD_META[c].label}</span>
      ))}
    </div>
  );
}
