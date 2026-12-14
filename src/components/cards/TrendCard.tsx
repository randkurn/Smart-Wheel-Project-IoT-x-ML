// Tren real-time 5 menit: satu metrik per grafik (tidak ada sumbu ganda), dipilih lewat tombol.
import { useState } from 'react';
import { useDashboard } from '../../data/store';
import TrendChart, { ChartLegend, type Series } from '../charts/TrendChart';

const METRICS: { id: string; label: string; series: Series; domain?: [number, number] }[] = [
  { id: 'conf', label: 'Confidence', series: { key: 'conf', name: 'Confidence', color: '#0d9488', unit: '%', digits: 1 }, domain: [0, 100] },
  { id: 'tof', label: 'Gejolak ToF', series: { key: 'tofMax', name: 'tof_std_max', color: '#0d9488', unit: 'mm', digits: 2 } },
  { id: 'acc', label: 'Getaran/kecepatan', series: { key: 'accSpd', name: 'acc_std_per_speed', color: '#0d9488', digits: 2 } },
  { id: 'pwm', label: 'PWM motor', series: { key: 'finalPwm', name: 'PWM final', color: '#0d9488', digits: 0 }, domain: [0, 185] },
];

export default function TrendCard() {
  const [id, setId] = useState('conf');
  const hist = useDashboard((s) => s.history);
  const m = METRICS.find((x) => x.id === id)!;
  return (
    <section className="card trend">
      <div className="card-head">
        <div>
          <h2 className="card-title">Tren Real-time</h2>
          <div className="card-sub">5 menit terakhir · latar = kelas jalan hasil Edge AI</div>
        </div>
        <div className="chips" role="group" aria-label="Pilih metrik">
          {METRICS.map((x) => (
            <button key={x.id} type="button" className="chip-btn" aria-pressed={x.id === id} onClick={() => setId(x.id)}>{x.label}</button>
          ))}
        </div>
      </div>
      <TrendChart data={hist} series={[m.series]} yDomain={m.domain ?? [0, 'auto']} />
      <ChartLegend series={[m.series]} />
    </section>
  );
}
