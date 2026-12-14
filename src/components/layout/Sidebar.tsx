import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import iconCollapse from '../../assets/sidebar-collapse.png';
import iconExpand from '../../assets/sidebar-expand.png';
import { IconControl, IconDashboard, IconHistory, IconModel, IconSensor, IconSettings } from './icons';
import { useDashboard, type LinkState } from '../../data/store';
import { useFreshness } from '../../hooks/useFreshness';

export const NAV_LINKS = [
  { to: '/', label: 'Dashboard', short: 'Beranda', icon: <IconDashboard /> },
  { to: '/kendali', label: 'Kendali', short: 'Kendali', icon: <IconControl /> },
  { to: '/sensor', label: 'Sensor', short: 'Sensor', icon: <IconSensor /> },
  { to: '/ml', label: 'Evaluasi ML', short: 'Model', icon: <IconModel /> },
  { to: '/history', label: 'Histori', short: 'Histori', icon: <IconHistory /> },
  { to: '/settings', label: 'Pengaturan', short: 'Atur', icon: <IconSettings /> },
];

const KEY = 'smartwheel.sidebar.collapsed';

const LINK_TEXT: Record<LinkState, string> = { off: 'Mati', connecting: 'Menyambung', ok: 'Terhubung', error: 'Error' };

function DeviceSummary() {
  const source = useDashboard((s) => s.source);
  const link = useDashboard((s) => s.link);
  const uno = useDashboard((s) => s.live?.uno_online);
  const { online } = useFreshness();
  const sim = source === 'simulator';
  return (
    <dl className="device-summary">
      <div className="device-summary-title">Status Perangkat</div>
      <dt>ESP32-S3</dt>
      <dd><span className="chip">{online ? 'Online' : 'Offline'}</span></dd>
      <dt>Sensor UNO</dt>
      <dd><span className="chip">{!online || uno == null ? '—' : uno ? 'OK 10 Hz' : 'Putus'}</span></dd>
      <dt>Firebase</dt>
      <dd><span className="chip">{sim ? 'Simulasi' : LINK_TEXT[link.firebase]}</span></dd>
      <dt>MQTT</dt>
      <dd><span className="chip">{sim ? 'Simulasi' : LINK_TEXT[link.mqtt]}</span></dd>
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
        {NAV_LINKS.map((l) => (
          <NavLink key={l.to} to={l.to} end title={l.label} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            <span className="nav-icon">{l.icon}</span>
            <span className="nav-label">{l.label}</span>
            <span className="nav-short" aria-hidden>{l.short}</span>
          </NavLink>
        ))}
      </nav>
      <DeviceSummary />
    </aside>
  );
}
