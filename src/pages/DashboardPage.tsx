// Dashboard real-time: hanya yang dibutuhkan saat kursi dipakai.
// Detail sensor mentah (encoder, IMU per sumbu, ToF kiri/kanan, info sistem) ada di halaman Sensor.
import EventList from '../components/cards/EventList';
import LimiterCard from '../components/cards/LimiterCard';
import MovementCard from '../components/cards/MovementCard';
import SensorPanel from '../components/cards/SensorPanel';
import SimulatorCard from '../components/cards/SimulatorCard';
import SurfaceCard from '../components/cards/SurfaceCard';
import TrendCard from '../components/cards/TrendCard';
import { useDashboard } from '../data/store';

export default function DashboardPage() {
  const events = useDashboard((s) => s.events);
  return (
    <main className="content">
      <SimulatorCard />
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
      <div className="dash-row">
        <LimiterCard />
        <TrendCard />
      </div>
    </main>
  );
}
