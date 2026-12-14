import { Navigate, Route, Routes } from 'react-router-dom';
import Sidebar from './components/layout/Sidebar';
import Topbar from './components/layout/Topbar';
import ControlPage from './pages/ControlPage';
import DashboardPage from './pages/DashboardPage';
import HistoryPage from './pages/HistoryPage';
import MlEvalPage from './pages/MlEvalPage';
import SensorPage from './pages/SensorPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  return (
    <div className="shell">
      <Sidebar />
      <div className="main">
        <Routes>
          <Route path="/" element={<><Topbar title="Dashboard Real-time" /><DashboardPage /></>} />
          <Route path="/kendali" element={<><Topbar title="Kendali Kursi Roda" /><ControlPage /></>} />
          <Route path="/sensor" element={<><Topbar title="Sensor & Perangkat" /><SensorPage /></>} />
          <Route path="/ml" element={<><Topbar title="Evaluasi Model Machine Learning" /><MlEvalPage /></>} />
          <Route path="/history" element={<><Topbar title="Histori ML, Rekaman & Event" /><HistoryPage /></>} />
          <Route path="/settings" element={<><Topbar title="Pengaturan" /><SettingsPage /></>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  );
}
