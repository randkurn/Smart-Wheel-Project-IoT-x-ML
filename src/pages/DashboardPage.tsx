import EventList from '../components/cards/EventList';
import MovementCard from '../components/cards/MovementCard';
import SensorPanel from '../components/cards/SensorPanel';
import SimulatorCard from '../components/cards/SimulatorCard';
import SurfaceCard from '../components/cards/SurfaceCard';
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
    </main>
  );
}
