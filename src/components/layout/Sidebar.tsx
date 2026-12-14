import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import iconCollapse from '../../assets/sidebar-collapse.png';
import iconExpand from '../../assets/sidebar-expand.png';
import dashOff from '../../assets/nav-dashboard.png';
import dashOn from '../../assets/nav-dashboard-active.png';
import histOff from '../../assets/nav-history.png';
import histOn from '../../assets/nav-history-active.png';
import mlOff from '../../assets/nav-ml.png';
import mlOn from '../../assets/nav-ml-active.png';
import setOff from '../../assets/nav-settings.png';
import setOn from '../../assets/nav-settings-active.png';
import { MODEL_SPEC } from '../../config';
import { useDashboard } from '../../data/store';
import { useFreshness } from '../../hooks/useFreshness';

const links = [
  { to: '/', label: 'Dashboard', on: dashOn, off: dashOff },
  { to: '/ml', label: 'Evaluasi ML', on: mlOn, off: mlOff },
  { to: '/history', label: 'Histori', on: histOn, off: histOff },
  { to: '/settings', label: 'Pengaturan', on: setOn, off: setOff },
];

const KEY = 'smartwheel.sidebar.collapsed';

function DeviceSummary() {
  const conn = useDashboard((s) => s.connection);
  const hist = useDashboard((s) => s.accelHistory);
  const { offline, dataStale } = useFreshness();
  // laju data sebenarnya dari ±2 s paket terakhir
  const last = hist.slice(-21);
  const spanMs = last.length > 1 ? last[last.length - 1].t - last[0].t : 0;
  const rate = !dataStale && spanMs > 0 ? `${Math.round(((last.length - 1) * 1000) / spanMs)} Hz` : '—';
  return (
    <dl className="device-summary">
      <div className="device-summary-title">Status Perangkat</div>
      <dt>Unit Sensor</dt>
      <dd><span className="chip">{offline ? 'Offline' : dataStale ? 'Stale' : 'Online'}</span></dd>
      <dt>Gateway</dt>
      <dd>{MODEL_SPEC.platform}</dd>
      <dt>MQTT</dt>
      <dd><span className="chip">{conn.source === 'simulator' ? 'Simulasi' : conn.mqtt ? 'Connected' : 'Disconnected'}</span></dd>
      <dt>Data Rate</dt>
      <dd>{rate}</dd>
    </dl>
  );
}

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(KEY) === '1');
  useEffect(() => localStorage.setItem(KEY, collapsed ? '1' : '0'), [collapsed]);

  return (
    <aside className={`sidebar${collapsed ? ' collapsed' : ''}`}>
      <button
        type="button"
        className="sidebar-toggle"
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Buka sidebar' : 'Ciutkan sidebar'}
        title={collapsed ? 'Buka sidebar' : 'Ciutkan sidebar'}
        onClick={() => setCollapsed((v) => !v)}
      >
        <img src={collapsed ? iconCollapse : iconExpand} alt="" />
      </button>
      <nav className="nav" aria-label="Menu utama">
        {links.map((l) => (
          <NavLink key={l.to} to={l.to} end title={l.label} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            {({ isActive }) => (
              <>
                <img src={isActive ? l.on : l.off} alt="" />
                <span>{l.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <DeviceSummary />
    </aside>
  );
}
