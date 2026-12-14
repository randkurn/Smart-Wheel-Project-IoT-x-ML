import { Link } from 'react-router-dom';
import logo from '../../assets/logo.png';
import { useDashboard } from '../../data/store';
import { useFreshness } from '../../hooks/useFreshness';

export default function Topbar({ title }: { title: string }) {
  const { dataStale, offline, ageMs } = useFreshness();
  const conn = useDashboard((s) => s.connection);
  const deviceId = useDashboard((s) => s.telemetry?.device_id);

  return (
    <header className="topbar">
      <img className="logo" src={logo} alt="" />
      <div>
        <div className="brand">WHEELCARE IoT</div>
        <h1>{title}</h1>
      </div>
      <div className="topbar-status">
        {conn.error && <Link to="/settings" className="badge bad" title={conn.error}>Koneksi bermasalah</Link>}
        {conn.source === 'simulator' && <Link to="/settings" className="badge muted-badge" title="Data tiruan, bukan dari alat">Simulator</Link>}
        <span className="badge">Device ID: {deviceId ?? '—'}</span>
        <span className={`badge${offline ? ' bad' : dataStale ? ' warn' : ''}`} role="status">
          {offline ? 'Offline' : dataStale ? `Stale ${((ageMs ?? 0) / 1000).toFixed(0)} s` : 'Online'}
        </span>
      </div>
    </header>
  );
}
