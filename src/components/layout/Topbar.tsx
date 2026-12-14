import { Link } from 'react-router-dom';
import logo from '../../assets/logo.svg';
import { useDashboard } from '../../data/store';
import { useFreshness } from '../../hooks/useFreshness';

function fmtAgo(ms: number) {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} dtk lalu`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m} mnt lalu` : `${Math.round(m / 60)} jam lalu`;
}

export default function Topbar({ title }: { title: string }) {
  const { online, hasData, ageMs } = useFreshness();
  const source = useDashboard((s) => s.source);
  const fb = useDashboard((s) => s.link.firebase);
  const fbError = useDashboard((s) => s.link.firebaseError);
  const deviceId = useDashboard((s) => s.live?.device_id);

  const status = online
    ? 'Online'
    : !hasData
      ? fb === 'connecting' ? 'Menghubungkan…' : 'Menunggu data'
      : ageMs == null ? 'Offline' : `Offline · ${fmtAgo(ageMs)}`;

  return (
    <header className="topbar">
      <img className="logo" src={logo} alt="" />
      <div>
        <div className="brand" aria-label="SukaJalan"><span className="brand-suka">Suka</span><span className="brand-jalan">Jalan</span></div>
        <h1>{title}</h1>
      </div>
      <div className="topbar-status">
        {fb === 'error' && <Link to="/settings" className="badge bad" title={fbError}>Firebase bermasalah</Link>}
        {source === 'simulator' && <Link to="/settings" className="badge muted-badge" title="Data tiruan di browser, bukan dari alat">Simulator</Link>}
        {source !== 'simulator' && <span className="badge device" title="device_id dari /wheelchair/live">{deviceId || '—'}</span>}
        <span className={`badge${online ? '' : hasData ? ' bad' : ' warn'}`} role="status" title="Online selama uptime_ms ESP32-S3 masih berubah">
          {status}
        </span>
      </div>
    </header>
  );
}
