import { lazy, Suspense, useState } from 'react';
import Card from '../components/Card';
import AccelChart from '../components/charts/AccelChart';
import DeviceStatusCard from '../components/cards/DeviceStatusCard';
import EventList from '../components/cards/EventList';
import MotorSpeedCard from '../components/cards/MotorSpeedCard';
import MovementCard from '../components/cards/MovementCard';
import SensorPanel from '../components/cards/SensorPanel';
import SimulatorCard from '../components/cards/SimulatorCard';
import SurfaceCard from '../components/cards/SurfaceCard';
import SystemInfoPanel from '../components/cards/SystemInfoPanel';
import VibrationPanel from '../components/cards/VibrationPanel';
import TofRadar from '../components/visual/TofRadar';
import { useDashboard } from '../data/store';

// Three.js cukup berat — dimuat terpisah
const Wheelchair3D = lazy(() => import('../components/visual/Wheelchair3D'));

/** Panel rinci (SW-02..SW-08). Baru dirender saat dibuka supaya halaman utama tetap ringan. */
function Details() {
  const [open, setOpen] = useState(false);
  return (
    <details className="more" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Detail sensor &amp; perangkat</summary>
      {open && (
        <div className="grid">
          <div className="span-12"><SimulatorCard /></div>
          <div className="span-4"><TofRadar /></div>
          <div className="span-4">
            <Suspense fallback={<Card title="Visual 3D Kursi Roda"><div className="empty">Memuat 3D…</div></Card>}>
              <Wheelchair3D />
            </Suspense>
          </div>
          <div className="span-4"><DeviceStatusCard /></div>
          <div className="span-8"><AccelChart /></div>
          <div className="span-4"><VibrationPanel /></div>
          <div className="span-6"><MotorSpeedCard /></div>
          <div className="span-6"><SystemInfoPanel /></div>
        </div>
      )}
    </details>
  );
}

export default function DashboardPage() {
  const events = useDashboard((s) => s.events);
  return (
    <main className="content">
      <div className="dash">
        <div className="dash-left">
          <SurfaceCard />
          <MovementCard />
          <section className="card recent">
            <h2 className="card-title">Event Terbaru</h2>
            <EventList events={events} max={4} />
          </section>
        </div>
        <SensorPanel />
      </div>
      <Details />
    </main>
  );
}
