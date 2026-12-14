// Sensor & Perangkat: data mentah yang tidak perlu dilihat terus-menerus di dashboard utama.
import { lazy, Suspense } from 'react';
import Card from '../components/Card';
import TrendChart, { ChartLegend, type Series } from '../components/charts/TrendChart';
import { CONFIG } from '../config';
import { useDashboard } from '../data/store';
import { fmtInt, fmtUptime } from '../format';

const Wheelchair3D = lazy(() => import('../components/visual/Wheelchair3D'));

const IMU: Series[] = [
  { key: 'ax', name: 'ax_std', color: '#0a9396', unit: 'LSB', digits: 0 },
  { key: 'ay', name: 'ay_std', color: '#d97706', unit: 'LSB', digits: 0 },
  { key: 'az', name: 'az_std', color: '#4f46e5', unit: 'LSB', digits: 0 },
];
const TOF: Series[] = [
  { key: 'tofL', name: 'ToF kiri', color: '#0a9396', unit: 'mm', digits: 1 },
  { key: 'tofR', name: 'ToF kanan', color: '#d97706', unit: 'mm', digits: 1 },
];
const TILT: Series[] = [
  { key: 'pitch', name: 'pitch_mean', color: '#0a9396', unit: '°', digits: 2 },
  { key: 'roll', name: 'roll_mean', color: '#d97706', unit: '°', digits: 2 },
];
const ENC: Series[] = [{ key: 'enc', name: 'enc_speed_avg', color: '#0a9396', unit: 'p/s', digits: 0 }];

/** Batas tampilan bar ToF (mm). Lantai ±35 mm, lubang terbaca lebih jauh. */
const TOF_RANGE = 160;

function TofBar({ label, mm }: { label: string; mm: number | null }) {
  const tone = mm == null ? 'var(--track)' : mm > 65 ? 'var(--bad)' : mm > 48 ? 'var(--warn)' : 'var(--ok)';
  return (
    <div className="pwm-row">
      <span>{label}</span>
      <div className="bar">
        <span style={{ width: `${mm == null ? 0 : Math.min(100, (mm / TOF_RANGE) * 100)}%`, background: tone }} />
        <i className="marker" style={{ left: `${(CONFIG.tofBaselineMm / TOF_RANGE) * 100}%` }} title={`Baseline lantai ${CONFIG.tofBaselineMm} mm`} />
      </div>
      <b className="mono">{mm == null ? '—' : `${mm.toFixed(1)} mm`}</b>
    </div>
  );
}

export default function SensorPage() {
  const d = useDashboard((s) => s.live);
  const online = useDashboard((s) => s.online);
  const hist = useDashboard((s) => s.history);
  const stale = d != null && !online;

  return (
    <main className="content">
      <div className="grid">
        <div className="span-4">
          <Card title="Sensor ToF VL53L0X" subtitle="Jarak rata-rata ke lantai per jendela 1 s" stale={stale}
            right={d && <span className={`pill ${d.tof_valid ? 'ok' : 'warn'}`}><span className="dot" />{d.tof_valid ? 'Valid' : 'Glitch'}</span>}>
            <TofBar label="Kiri (0x30)" mm={d ? d.tof_kiri_mean : null} />
            <TofBar label="Kanan (0x31)" mm={d ? d.tof_kanan_mean : null} />
            <dl className="kv">
              <dt>Std kiri / kanan</dt><dd className="mono">{d ? `${d.raw_tof_kiri_std.toFixed(2)} / ${d.raw_tof_kanan_std.toFixed(2)} mm` : '—'}</dd>
              <dt>Garis tegak</dt><dd>baseline {CONFIG.tofBaselineMm} mm</dd>
            </dl>
          </Card>
        </div>
        <div className="span-4">
          <Card title="Encoder Roda" subtitle="Rata-rata kiri & kanan (GPIO 10–13)" stale={stale}
            right={d && <span className={`pill ${d.is_moving ? 'ok' : 'off'}`}><span className="dot" />{d.is_moving ? 'Bergerak maju' : 'Diam / belok'}</span>}>
            <div className="big-num mono">{d ? fmtInt(d.raw_enc_speed_avg) : '—'}<span className="unit">pulsa/s</span></div>
            <p className="note">Edge AI hanya memprediksi saat perintah MAJU dan encoder ≥ 150 p/s. Di bawah itu kelas ditahan Normal.</p>
          </Card>
        </div>
        <div className="span-4">
          <Card title="Info Sistem" subtitle="Dari snapshot /wheelchair/live" stale={stale}>
            <dl className="kv">
              <dt>Device ID</dt><dd>{d?.device_id || '—'}</dd>
              <dt>Uptime ESP32-S3</dt><dd className="mono">{d ? fmtUptime(d.uptime_ms) : '—'}</dd>
              <dt>Sensor UNO 10 Hz</dt><dd className={d && !d.uno_online ? 'bad-text' : ''}>{d ? (d.uno_online ? 'Terhubung' : 'Putus') : '—'}</dd>
              <dt>Jendela fitur</dt><dd className="mono">{d ? `${d.window_fill} / ${CONFIG.windowSize} sampel` : '—'}</dd>
              <dt>Rekam dataset</dt><dd>{!d ? '—' : d.rec_uploading ? 'Mengunggah…' : d.rec_active ? `Merekam ${d.rec_count} baris` : d.rec_status || 'Siap'}</dd>
            </dl>
          </Card>
        </div>

        <div className="span-8">
          <Card title="Getaran IMU MPU6050" subtitle="Standar deviasi akselerasi per sumbu, 5 menit terakhir">
            <TrendChart data={hist} series={IMU} />
            <ChartLegend series={IMU} />
          </Card>
        </div>
        <div className="span-4">
          <Suspense fallback={<Card title="Visual 3D Kursi Roda"><div className="empty">Memuat 3D…</div></Card>}>
            <Wheelchair3D height={240} />
          </Suspense>
        </div>

        <div className="span-6">
          <Card title="Jarak ToF" subtitle="Kiri vs kanan (mm)">
            <TrendChart data={hist} series={TOF} height={200} />
            <ChartLegend series={TOF} />
          </Card>
        </div>
        <div className="span-6">
          <Card title="Kemiringan" subtitle="Pitch & roll rata-rata (°)">
            <TrendChart data={hist} series={TILT} height={200} yDomain={['auto', 'auto']} />
            <ChartLegend series={TILT} />
          </Card>
        </div>
        <div className="span-12">
          <Card title="Kecepatan Encoder" subtitle="Pulsa per detik">
            <TrendChart data={hist} series={ENC} height={180} />
            <ChartLegend series={ENC} />
          </Card>
        </div>
      </div>
    </main>
  );
}
