// SW-09 Evaluasi ML (tampilan saja). Angka metrik menunggu ml_eval dari tim ML.
import { Fragment } from 'react';
import Card from '../components/Card';
import { ROAD_META } from '../config';
import { ACTIVE_MODEL } from '../model';
import { ROAD_CLASSES, type RoadClass } from '../types/live';

/** Isi setelah tim ML mengirim ml_eval; null ditampilkan sebagai "—". Satuan persen. */
const PERFORMANCE: { name: string; value: number | null }[] = [
  { name: 'Accuracy', value: null },
  { name: 'Precision', value: null },
  { name: 'Recall', value: null },
  { name: 'F1-Score', value: null },
];

const FEATURES = [
  ['tof_std_max', 'Variasi ToF Maksimum'],
  ['tof_std_mean', 'Rata-rata variasi ToF'],
  ['acc_std_magnitude', 'Magnitude standar deviasi akselerometer'],
  ['orientation_magnitude', 'Kemiringan total dari pitch & roll'],
  ['acc_std_per_speed', 'Getaran dibagi kecepatan roda'],
];

const CLASSES: RoadClass[] = ROAD_CLASSES;
const MODELS = ['Baseline ambang RMS/peak', 'Decision Tree', 'Random Forest (utama)'];
const FLOW = ['Data Sensor Mentah', `Feature Engineering (${FEATURES.length} Fitur)`, `Model Random Forest (${ACTIVE_MODEL.trees} Trees)`, 'Klasifikasi Jalan'];

const CONTRACT = `{
  "model_version": "rf-1.0.0",
  "split": { "train": "S1-S3", "val": "S4", "test": "S5-S6" },
  "classes": ["NORMAL", "BERGELOMBANG", "BERLUBANG"],
  "confusion_matrix": [[0,0,0],[0,0,0],[0,0,0]],
  "per_class": { "NORMAL": { "precision": 0, "recall": 0, "f1": 0 } },
  "macro_f1": 0,
  "balanced_accuracy": 0,
  "inference_latency_ms": 0,
  "comparison": [{ "model": "baseline", "macro_f1": 0 }]
}`;

const InfoIcon = ({ solid }: { solid?: boolean }) => <span className={`info-icon${solid ? ' solid' : ''}`} aria-hidden>i</span>;

/** Kerangka hasil evaluasi & kontrak data yang ditunggu dari tim ML (T01, T18, T20). */
function Pending() {
  return (
    <details className="more">
      <summary>Hasil evaluasi rinci (menunggu ml_eval dari tim ML)</summary>
      <div className="grid">
        <div className="span-5">
          <Card title="Confusion Matrix" subtitle="Aktual (baris) × Prediksi (kolom), test set terkunci sesi 5–6">
            <table className="tbl center">
              <thead><tr><th />{CLASSES.map((c) => <th key={c}>{ROAD_META[c].label}</th>)}</tr></thead>
              <tbody>
                {CLASSES.map((r) => <tr key={r}><th>{ROAD_META[r].label}</th>{CLASSES.map((c) => <td key={c}>—</td>)}</tr>)}
              </tbody>
            </table>
          </Card>
        </div>
        <div className="span-7">
          <Card title="Perbandingan Model" subtitle="Target: Macro-F1 ≥ 0,80 · Recall Berlubang ≥ 0,85">
            <table className="tbl">
              <thead><tr><th>Model</th><th>Macro-F1</th><th>Recall Berlubang</th><th>Balanced Acc.</th></tr></thead>
              <tbody>{MODELS.map((m) => <tr key={m}><td>{m}</td><td>—</td><td>—</td><td>—</td></tr>)}</tbody>
            </table>
          </Card>
        </div>
        <div className="span-12">
          <Card title="Draft kontrak ml_eval" subtitle="Disepakati dengan tim ML di Fase 0 (T01)"><pre className="code">{CONTRACT}</pre></Card>
        </div>
      </div>
    </details>
  );
}

export default function MlEvalPage() {
  return (
    <main className="content">
      <div className="ml">
        <section className="card ml-model">
          <div>
            <h2 className="card-title">Model yang Digunakan</h2>
            <div className="ml-name">{ACTIVE_MODEL.name}</div>
            <p>Ensemble decision tree yang diekspor ke C++ dan dijalankan langsung di ESP32-S3.</p>
          </div>
          <dl>
            <div><dt>Jumlah Pohon Keputusan yang dihasilkan</dt><dd>{ACTIVE_MODEL.trees} Trees</dd></div>
            <div><dt>Platform</dt><dd>{ACTIVE_MODEL.platform}</dd></div>
            <div><dt>Jumlah Kelas yang Diprediksi</dt><dd>{CLASSES.length} Kelas</dd></div>
          </dl>
        </section>

        <section className="card ml-perf">
          <h2 className="ml-heading">Performa Model</h2>
          <div className="metrics">
            {PERFORMANCE.map((m) => (
              <div className="metric" key={m.name} title={m.value == null ? 'Menunggu hasil evaluasi dari tim ML' : undefined}>
                <span>{m.name}</span>
                <b>{m.value == null ? '—' : `${m.value}%`}</b>
              </div>
            ))}
          </div>
        </section>

        <section className="card ml-features">
          <h2 className="ml-heading">Fitur Input Model</h2>
          <ul>
            {FEATURES.map(([key, desc]) => (
              <li key={key}><div><b>{key}</b><span>{desc}</span></div><span className="tag">{key}</span></li>
            ))}
          </ul>
        </section>

        <div className="ml-left">
          <section className="card">
            <h2 className="card-title">Alur Kerja Model</h2>
            <div className="flow">
              {FLOW.map((f, i) => (
                <Fragment key={f}>
                  {i > 0 && (
                    <svg width="16" height="14" viewBox="0 0 16 14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M1 7h13M8 1l6 6-6 6" /></svg>
                  )}
                  <div>{f}</div>
                </Fragment>
              ))}
            </div>
          </section>
          <section className="card ml-info">
            <InfoIcon solid />
            <div>
              <h2 className="card-title">Informasi</h2>
              <p>Model Random Forest dengan Edge AI digunakan untuk mengklasifikasikan kondisi jalan berdasarkan {FEATURES.length} fitur utama dari data sensor.</p>
            </div>
          </section>
        </div>

        <section className="card ml-output">
          <h2 className="card-title">Output Klasifikasi</h2>
          <ul>
            {CLASSES.map((c) => (
              <li key={c}><b style={{ color: ROAD_META[c].color }}>{ROAD_META[c].label}</b><span>Max PWM</span><strong>{ROAD_META[c].maxPwm}</strong></li>
            ))}
          </ul>
          <div className="ml-info"><InfoIcon /><p>Nilai PWM merupakan batas kecepatan berdasarkan kelas jalan.</p></div>
        </section>
      </div>
      <Pending />
    </main>
  );
}
