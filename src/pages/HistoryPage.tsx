// SW-10 Histori — sementara dari event sesi berjalan; filter waktu/sesi menyusul (T26, Firebase)
import { useState } from 'react';
import { useDashboard } from '../data/store';
import { fmtEventTime } from '../format';
import type { Severity } from '../types/contract';

const FILTERS: { id: Severity | 'all'; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'info', label: 'Info' },
  { id: 'warning', label: 'Warning' },
  { id: 'critical', label: 'Critical' },
];

export default function HistoryPage() {
  const events = useDashboard((s) => s.events);
  const [sev, setSev] = useState<Severity | 'all'>('all');
  const of = (s: Severity | 'all') => (s === 'all' ? events : events.filter((e) => e.severity === s));
  const list = of(sev);

  return (
    <main className="content">
      <section className="card log">
        <div className="card-head">
          <h2 className="log-title" title="Event sesi berjalan (maks 200). Histori lintas sesi akan dibaca dari Firebase.">Log Event</h2>
          <div className="filters" role="group" aria-label="Saring event">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" className={`filter ${f.id}`} aria-pressed={sev === f.id} onClick={() => setSev(f.id)}>
                {f.label} ({of(f.id).length})
              </button>
            ))}
          </div>
        </div>
        {list.length ? (
          <div className="log-scroll">
            <table className="log-table">
              <thead className="sr-only"><tr><th>Waktu</th><th>Tingkat</th><th>Jenis</th><th>Keterangan</th></tr></thead>
              <tbody>
                {list.map((e) => (
                  <tr key={e.event_id}>
                    <td>{fmtEventTime(e.timestamp_ms)}</td>
                    <td className={`sev ${e.severity}`}>{e.severity}</td>
                    <td>{e.type}</td>
                    <td>{e.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">{events.length ? 'Tidak ada event untuk filter ini' : 'Belum ada event'}</div>
        )}
      </section>
    </main>
  );
}
