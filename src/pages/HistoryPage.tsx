// Histori: prediksi ML per tanggal & model, sesi rekaman dataset di Firebase, dan log event.
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { ROAD_META } from '../config';
import { build20ColCsv, downloadText } from '../data/csv';
import { fetchRecordingChunks, fetchRecordings } from '../data/firebaseSource';
import { clearMlHistory, dateKey, totalMoving, useMlHistory, type DayModelEntry } from '../data/mlLog';
import { useDashboard } from '../data/store';
import { fmtClock, fmtDate } from '../format';
import { MODEL_LABELS } from '../model';
import { useSettings } from '../settings';
import { ROAD_CLASSES, type RoadClass, type Severity } from '../types/live';

type Tab = 'ml' | 'rec' | 'event';
const TABS: { id: Tab; label: string }[] = [
  { id: 'ml', label: 'Prediksi ML per tanggal' },
  { id: 'rec', label: 'Rekaman dataset' },
  { id: 'event', label: 'Log event' },
];

function Stack({ e }: { e: DayModelEntry }) {
  const n = totalMoving(e);
  if (!n) return <span className="dim">tidak ada data saat maju</span>;
  return (
    <div className="stack" role="img" aria-label={ROAD_CLASSES.map((c) => `${ROAD_META[c].label} ${e.perClass[c]}`).join(', ')}>
      {ROAD_CLASSES.map((c) => e.perClass[c] > 0 && (
        <span key={c} style={{ flex: e.perClass[c], background: ROAD_META[c].bar }} title={`${ROAD_META[c].label}: ${e.perClass[c]} (${((e.perClass[c] / n) * 100).toFixed(0)}%)`} />
      ))}
    </div>
  );
}

function exportMl(entries: DayModelEntry[]) {
  const head = 'tanggal,model,sumber,mulai,selesai,snapshot_maju,snapshot_diam,normal,bergelombang,berlubang,conf_normal,conf_bergelombang,conf_berlubang';
  const rows = entries.map((e) => [
    e.date, e.model, e.source, fmtClock(e.first), fmtClock(e.last), totalMoving(e), e.idle,
    ...ROAD_CLASSES.map((c) => e.perClass[c]),
    ...ROAD_CLASSES.map((c) => (e.perClass[c] ? (e.confSum[c] / e.perClass[c]).toFixed(1) : '')),
  ].join(','));
  downloadText(`histori_ml_${dateKey(Date.now())}.csv`, [head, ...rows].join('\n'));
}

function MlHistory() {
  const all = useMlHistory();
  const [src, setSrc] = useState<'firebase' | 'simulator' | 'all'>('firebase');
  const [open, setOpen] = useState<string | null>(null);
  const list = useMemo(
    () => all.filter((e) => src === 'all' || e.source === src).sort((a, b) => b.date.localeCompare(a.date) || b.last - a.last),
    [all, src],
  );
  const byDate = useMemo(() => {
    const m = new Map<string, DayModelEntry[]>();
    list.forEach((e) => m.set(e.date, [...(m.get(e.date) ?? []), e]));
    return [...m.entries()];
  }, [list]);

  return (
    <>
      <div className="toolbar">
        <div className="chips" role="group" aria-label="Sumber data">
          {([['firebase', 'Alat asli'], ['simulator', 'Simulator'], ['all', 'Semua']] as const).map(([id, label]) => (
            <button key={id} type="button" className="chip-btn" aria-pressed={src === id} onClick={() => setSrc(id)}>{label}</button>
          ))}
        </div>
        <button type="button" className="btn" disabled={!list.length} onClick={() => exportMl(list)}>Unduh CSV</button>
        <button type="button" className="btn" disabled={!all.length} onClick={() => { if (confirm('Hapus semua histori prediksi yang tersimpan di browser ini?')) clearMlHistory(); }}>Hapus</button>
      </div>
      <p className="note">
        Firebase hanya menyimpan snapshot terakhir, jadi histori dicatat browser ini setiap ada data baru selama website terbuka (disimpan 60 hari).
        Kolom model berisi versi yang terpasang saat data masuk.
      </p>
      {!byDate.length ? (
        <div className="empty">Belum ada histori{src === 'firebase' ? ' dari alat asli. Buka dashboard saat ESP32-S3 menyala.' : '.'}</div>
      ) : (
        <div className="tbl-wrap">
          <table className="tbl hist">
            <thead><tr><th>Tanggal</th><th>Model</th><th>Jam aktif</th><th>Sebaran kelas (saat maju)</th><th>Conf. rata-rata</th><th>Pergantian</th></tr></thead>
            <tbody>
              {byDate.map(([date, entries]) => entries.map((e, i) => {
                const k = `${e.date}|${e.model}|${e.source}`;
                const n = totalMoving(e);
                const conf = n ? ROAD_CLASSES.reduce((a, c) => a + e.confSum[c], 0) / n : null;
                return (
                  <Fragment key={k}>
                    <tr>
                      {i === 0 && <td rowSpan={entries.length} className="date-cell">{fmtDate(date)}</td>}
                      <td>
                        <b>{MODEL_LABELS[e.model] ?? e.model}</b>
                        {e.source === 'simulator' && <span className="tag inline">simulator</span>}
                      </td>
                      <td className="mono">{fmtClock(e.first)}–{fmtClock(e.last)}</td>
                      <td style={{ minWidth: 160 }}>
                        <Stack e={e} />
                        <div className="dim small">{n} snapshot maju · {e.idle} diam</div>
                      </td>
                      <td className="mono">{conf == null ? '—' : `${conf.toFixed(1)}%`}</td>
                      <td>
                        <button type="button" className="link-btn" disabled={!e.changes.length} aria-expanded={open === k} onClick={() => setOpen(open === k ? null : k)}>
                          {e.changes.length} kali {e.changes.length ? (open === k ? '▲' : '▼') : ''}
                        </button>
                      </td>
                    </tr>
                    {open === k && (
                      <tr className="sub">
                        <td colSpan={6}>
                          <ol className="changes">
                            {e.changes.slice().reverse().map((c, j) => (
                              <li key={j}><span className="mono">{fmtClock(c.t)}</span> <b style={{ color: ROAD_META[c.cls].color }}>{ROAD_META[c.cls].label}</b> <span className="dim">{c.conf.toFixed(0)}%</span></li>
                            ))}
                          </ol>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              }))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

interface Rec { id: string; label: string; totalSamples: number; chunks: number; uptimeMs: number; complete: boolean }

/** Session id dari website: <label>_YYYYMMDDHHMMSS (UTC, dari toISOString). */
function recTime(id: string): number | null {
  const m = id.match(/(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null;
}

function Recordings() {
  const settings = useSettings();
  const source = useDashboard((s) => s.source);
  const [recs, setRecs] = useState<Rec[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErr('');
    setRecs(null);
    try {
      setRecs(await fetchRecordings(settings.firebase));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setRecs([]);
    }
  }, [settings.firebase]);
  useEffect(() => { void load(); }, [load]);

  const download = async (r: Rec) => {
    setBusy(r.id);
    try {
      const chunks = await fetchRecordingChunks(settings.firebase, r.id);
      const { csv, windows } = build20ColCsv(chunks, r.label || 'normal');
      if (!windows) alert(`Sesi ${r.id} punya kurang dari 10 baris mentah, CSV hanya berisi header.`);
      downloadText(`${r.id}.csv`, csv);
    } catch (e) {
      alert(`Gagal mengunduh: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
    }
  };

  const groups = useMemo(() => {
    const m = new Map<string, Rec[]>();
    (recs ?? []).forEach((r) => {
      const t = recTime(r.id);
      const k = t == null ? 'tanpa-tanggal' : dateKey(t);
      m.set(k, [...(m.get(k) ?? []), r]);
    });
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([k, v]) => [k, v.sort((a, b) => b.id.localeCompare(a.id))] as const);
  }, [recs]);

  return (
    <>
      <div className="toolbar">
        <span className="note">Dibaca dari Firebase /{settings.firebase.recordingsPath}{source === 'simulator' ? ' (tetap dari database, bukan simulator)' : ''}.</span>
        <button type="button" className="btn" onClick={() => void load()}>Muat ulang</button>
      </div>
      {err && <div className="alert">Gagal membaca rekaman: {err}</div>}
      {recs == null ? (
        <div className="empty"><span className="spinner" />Memuat sesi rekaman…</div>
      ) : !recs.length ? (
        <div className="empty">Belum ada sesi rekaman. Rekam dari halaman Kendali.</div>
      ) : (
        <div className="tbl-wrap">
          <table className="tbl hist">
            <thead><tr><th>Tanggal</th><th>Sesi</th><th>Label</th><th>Sampel 10 Hz</th><th>Durasi</th><th /></tr></thead>
            <tbody>
              {groups.map(([date, items]) => items.map((r, i) => {
                const t = recTime(r.id);
                const cls = (ROAD_CLASSES as string[]).includes(r.label) ? ROAD_META[r.label as RoadClass] : null;
                return (
                  <tr key={r.id}>
                    {i === 0 && <td rowSpan={items.length} className="date-cell">{date === 'tanpa-tanggal' ? 'Tanpa tanggal' : fmtDate(date)}</td>}
                    <td><span className="mono">{r.id}</span>{t != null && <div className="dim small">{fmtClock(t)}</div>}</td>
                    <td>{cls ? <b style={{ color: cls.color }}>{cls.label}</b> : r.label || '—'}</td>
                    <td className="mono">{r.complete ? r.totalSamples.toLocaleString('id-ID') : 'belum selesai'}</td>
                    <td className="mono">{r.complete ? `${(r.totalSamples / 10).toFixed(1)} s` : '—'}</td>
                    <td><button type="button" className="btn" disabled={!r.complete || busy === r.id} onClick={() => void download(r)}>{busy === r.id ? 'Mengunduh…' : 'CSV 20 kolom'}</button></td>
                  </tr>
                );
              }))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

const FILTERS: { id: Severity | 'all'; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'info', label: 'Info' },
  { id: 'warning', label: 'Warning' },
  { id: 'critical', label: 'Critical' },
];

function EventLog() {
  const events = useDashboard((s) => s.events);
  const [sev, setSev] = useState<Severity | 'all'>('all');
  const of = (s: Severity | 'all') => (s === 'all' ? events : events.filter((e) => e.severity === s));
  const list = of(sev);
  return (
    <>
      <div className="toolbar">
        <div className="filters" role="group" aria-label="Saring event">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" className={`filter ${f.id}`} aria-pressed={sev === f.id} onClick={() => setSev(f.id)}>
              {f.label} ({of(f.id).length})
            </button>
          ))}
        </div>
      </div>
      <p className="note">Event sejak halaman dibuka (maks. 200), dibuat dari perubahan data /wheelchair/live.</p>
      {list.length ? (
        <div className="log-scroll">
          <table className="log-table">
            <thead className="sr-only"><tr><th>Waktu</th><th>Tingkat</th><th>Jenis</th><th>Keterangan</th></tr></thead>
            <tbody>
              {list.map((e) => (
                <tr key={e.id}>
                  <td>{fmtClock(e.t)}</td>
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
    </>
  );
}

export default function HistoryPage() {
  const [tab, setTab] = useState<Tab>('ml');
  return (
    <main className="content">
      <section className="card log">
        <div className="card-head">
          <h2 className="log-title">Histori</h2>
          <div className="chips" role="tablist" aria-label="Jenis histori">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" className="chip-btn" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>
            ))}
          </div>
        </div>
        {tab === 'ml' ? <MlHistory /> : tab === 'rec' ? <Recordings /> : <EventLog />}
      </section>
    </main>
  );
}
