// Evaluasi model Edge AI V3.2. Angka dari notebook pelatihan (tidak dihitung ulang di website),
// ditambah pemantauan prediksi yang sedang berjalan dari /wheelchair/live.
import { Fragment } from 'react';
import Card from '../components/Card';
import { ROAD_META } from '../config';
import { useDashboard } from '../data/store';
import { ACTIVE_MODEL, EVAL, NOTEBOOK_URL } from '../model';
import { ROAD_CLASSES } from '../types/live';

const pct = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;

const PERFORMANCE = [
  { name: 'Accuracy', value: EVAL.test.accuracy },
  { name: 'Precision', value: EVAL.test.precision },
  { name: 'Recall', value: EVAL.test.recall },
  { name: 'F1-Score', value: EVAL.test.f1 },
];

const FEATURES: [string, string][] = [
  ['tof_std_max', 'Gejolak ToF terbesar dari sensor kiri & kanan'],
  ['tof_std_mean', 'Rata-rata gejolak ToF kiri & kanan'],
  ['acc_std_magnitude', 'Besar getaran akselerometer 3 sumbu'],
  ['orientation_magnitude', 'Kemiringan total dari pitch & roll'],
  ['acc_std_per_speed', 'Getaran dibagi kecepatan roda'],
];

const FLOW = ['Sensor 10 Hz (UNO)', 'Jendela 10 sampel → 5 fitur', `Random Forest ${ACTIVE_MODEL.trees} pohon`, 'Hysteresis + limiter PWM'];

const InfoIcon = ({ solid }: { solid?: boolean }) => <span className={`info-icon${solid ? ' solid' : ''}`} aria-hidden>i</span>;

/** Heatmap confusion matrix: satu hue (teal), makin gelap makin banyak. Angka + % per baris. */
function Confusion() {
  const max = Math.max(...EVAL.confusion.flat());
  return (
    <div className="cm" role="table" aria-label="Confusion matrix test set">
      <div className="cm-corner" role="columnheader">Aktual ↓ / Prediksi →</div>
      {ROAD_CLASSES.map((c) => <div key={c} className="cm-head" role="columnheader">{ROAD_META[c].label}</div>)}
      {EVAL.confusion.map((row, i) => {
        const total = row.reduce<number>((a, b) => a + b, 0);
        return (
          <Fragment key={i}>
            <div className="cm-head row" role="rowheader">{ROAD_META[ROAD_CLASSES[i]].label}</div>
            {row.map((v, j) => {
              const a = v / max;
              return (
                <div key={j} role="cell" className={`cm-cell${i === j ? ' diag' : ''}`} style={{ background: `rgba(11, 138, 146, ${0.06 + a * 0.84})`, color: a > 0.5 ? '#fff' : 'var(--ink)' }}
                  title={`${ROAD_META[ROAD_CLASSES[i]].label} terbaca ${ROAD_META[ROAD_CLASSES[j]].label}: ${v} dari ${total}`}>
                  <b>{v}</b><small>{((v / total) * 100).toFixed(1)}%</small>
                </div>
              );
            })}
          </Fragment>
        );
      })}
    </div>
  );
}

function ScoreBar({ value, chosen, min = 0 }: { value: number; chosen?: boolean; min?: number }) {
  const w = Math.max(0, (value - min) / (1 - min)) * 100;
  return (
    <div className="score">
      <div className="bar"><span style={{ width: `${w}%`, background: chosen ? 'var(--teal)' : '#9fb8b5' }} /></div>
      <span className="mono">{value.toFixed(4)}</span>
    </div>
  );
}

function LiveMonitor() {
  const counts = useDashboard((s) => s.sessionCounts);
  const hist = useDashboard((s) => s.history);
  const source = useDashboard((s) => s.source);
  const total = ROAD_CLASSES.reduce((a, c) => a + counts[c], 0);
  const moving = hist.filter((p) => p.moving);
  const avgConf = moving.length ? moving.reduce((a, p) => a + p.conf, 0) / moving.length : null;
  const low = moving.filter((p) => p.conf < 60).length;
  return (
    <Card title="Prediksi Berjalan" subtitle={`Sejak halaman dibuka${source === 'simulator' ? ' · data simulator' : ''}. Hanya saat kursi maju.`}>
      {total === 0 ? (
        <div className="empty">Belum ada prediksi saat kursi bergerak maju</div>
      ) : (
        <>
          <div className="stack" role="img" aria-label="Sebaran kelas prediksi">
            {ROAD_CLASSES.map((c) => counts[c] > 0 && (
              <span key={c} style={{ flex: counts[c], background: ROAD_META[c].bar }} title={`${ROAD_META[c].label}: ${counts[c]}`} />
            ))}
          </div>
          <dl className="kv">
            {ROAD_CLASSES.map((c) => (
              <Fragment key={c}><dt><i className="swatch band" style={{ background: ROAD_META[c].bar, opacity: 1 }} /> {ROAD_META[c].label}</dt><dd className="mono">{counts[c]} · {((counts[c] / total) * 100).toFixed(0)}%</dd></Fragment>
            ))}
            <dt>Rata-rata confidence (5 mnt)</dt><dd className="mono">{avgConf == null ? '—' : `${avgConf.toFixed(1)}%`}</dd>
            <dt>Confidence &lt; 60% (5 mnt)</dt><dd className="mono">{moving.length ? `${low} dari ${moving.length}` : '—'}</dd>
          </dl>
        </>
      )}
    </Card>
  );
}

export default function MlEvalPage() {
  return (
    <main className="content">
      <div className="ml">
        <section className="card ml-model">
          <div>
            <h2 className="card-title">Model yang Digunakan · {ACTIVE_MODEL.version}</h2>
            <div className="ml-name">{ACTIVE_MODEL.name}</div>
            <p>{ACTIVE_MODEL.trees} pohon keputusan (kedalaman maks {ACTIVE_MODEL.maxDepth}) diekspor ke C++ ({ACTIVE_MODEL.sizeKb} KB) dan dijalankan langsung di ESP32-S3. Website hanya membaca hasil prediksinya dari Firebase.</p>
          </div>
          <dl>
            <div><dt>Pohon Keputusan</dt><dd>{ACTIVE_MODEL.trees} Trees</dd></div>
            <div><dt>Platform</dt><dd>{ACTIVE_MODEL.platform}</dd></div>
            <div><dt>Kelas yang Diprediksi</dt><dd>{ROAD_CLASSES.length} Kelas</dd></div>
          </dl>
        </section>

        <section className="card ml-perf">
          <h2 className="ml-heading">Performa Model</h2>
          <p className="card-sub">Test set {EVAL.test.support} sampel, macro average, prediksi C++ yang sama dengan firmware</p>
          <div className="metrics">
            {PERFORMANCE.map((m) => (
              <div className="metric" key={m.name}>
                <span>{m.name}</span>
                <b>{pct(m.value, 2)}</b>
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
              <h2 className="card-title">Pengaman di ESP32-S3</h2>
              <p>{EVAL.hysteresis}</p>
            </div>
          </section>
        </div>

        <section className="card ml-output">
          <h2 className="card-title">Output Klasifikasi</h2>
          <ul>
            {ROAD_CLASSES.map((c) => (
              <li key={c}><b style={{ color: ROAD_META[c].color }}>{ROAD_META[c].label}</b><span>Max PWM</span><strong>{ROAD_META[c].maxPwm}</strong></li>
            ))}
          </ul>
          <div className="ml-info"><InfoIcon /><p>Nilai PWM merupakan batas kecepatan berdasarkan kelas jalan.</p></div>
        </section>
      </div>

      <div className="grid">
        <div className="span-5">
          <Card title="Confusion Matrix" subtitle="Test set terkunci · jumlah sampel dan % per baris">
            <Confusion />
            <p className="note">0 dari 603 sampel jalan rusak terbaca Normal. Kesalahan terbanyak: 10 sampel berlubang terbaca bergelombang (tetap memperlambat kursi).</p>
          </Card>
        </div>
        <div className="span-7">
          <Card title="Metrik per Kelas" subtitle="Classification report, test set">
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>Kelas</th><th>Precision</th><th>Recall</th><th>F1</th><th>Sampel</th></tr></thead>
                <tbody>
                  {ROAD_CLASSES.map((c) => {
                    const r = EVAL.perClass[c];
                    return <tr key={c}><td><b style={{ color: ROAD_META[c].color }}>{ROAD_META[c].label}</b></td><td className="mono">{r.precision.toFixed(4)}</td><td className="mono">{r.recall.toFixed(4)}</td><td className="mono">{r.f1.toFixed(4)}</td><td className="mono">{r.support}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
            <div className="stat-row">
              <div className="stat"><div className="label">F1 train</div><div className="value mono">{EVAL.f1.train.toFixed(4)}</div></div>
              <div className="stat"><div className="label">F1 validasi</div><div className="value mono">{EVAL.f1.val.toFixed(4)}</div></div>
              <div className="stat"><div className="label">F1 test</div><div className="value mono">{EVAL.f1.test.toFixed(4)}</div></div>
              <div className="stat"><div className="label">F1 LOPO 3-fold</div><div className="value mono">{EVAL.f1.lopo.toFixed(4)}</div></div>
            </div>
            <p className="note">Selisih F1 train dan test {(EVAL.f1.train - EVAL.f1.test).toFixed(4)}: model tidak overfit.</p>
          </Card>
        </div>

        <div className="span-8">
          <Card title="Perbandingan 9 Model" subtitle="Macro F1 di test set. Batang dimulai dari 0,90 supaya selisih terlihat.">
            <div className="tbl-wrap">
              <table className="tbl bench">
                <thead><tr><th>Model</th><th>F1 test</th><th>F1 val</th><th>LOPO</th><th>Muat di ESP32-S3?</th></tr></thead>
                <tbody>
                  {EVAL.benchmark.map((b) => (
                    <tr key={b.model} className={'chosen' in b ? 'chosen' : ''}>
                      <td>{b.model}{'chosen' in b && <span className="tag inline">dipakai</span>}</td>
                      <td>{b.test < 0.9 ? <span className="mono">{b.test.toFixed(4)}</span> : <ScoreBar value={b.test} chosen={'chosen' in b} min={0.9} />}</td>
                      <td className="mono">{b.val.toFixed(4)}</td>
                      <td className="mono">{b.lopo.toFixed(4)}</td>
                      <td>{b.edge}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
        <div className="span-4">
          <Card title="Kecepatan yang Belum Pernah Dilihat" subtitle="LOPO: latih di 2 kecepatan, uji di kecepatan ke-3">
            {EVAL.lopo.map((l) => (
              <div className="pwm-row" key={l.speed}>
                <span>{l.speed}</span>
                <div className="bar"><span style={{ width: `${((l.f1 - 0.9) / 0.1) * 100}%`, background: 'var(--teal)' }} /></div>
                <b className="mono">{l.f1.toFixed(4)}</b>
              </div>
            ))}
            <p className="note">Rata-rata {EVAL.f1.lopo.toFixed(4)}. Skala batang 0,90–1,00.</p>
          </Card>
          <div style={{ height: 16 }} />
          <LiveMonitor />
        </div>

        <div className="span-6">
          <Card title="Pemilihan Fitur" subtitle="6 kombinasi fitur, model yang sama">
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>Kombinasi</th><th>Fitur</th><th>F1 val</th><th>LOPO</th></tr></thead>
                <tbody>
                  {EVAL.featureSets.map((f) => (
                    <tr key={f.name} className={'chosen' in f ? 'chosen' : ''}><td>{f.name}</td><td className="mono">{f.n}</td><td className="mono">{f.val.toFixed(4)}</td><td className="mono">{f.lopo.toFixed(4)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="note">F12 dipilih karena F1 validasi dan LOPO tertinggi, bukan F1 test tertinggi.</p>
          </Card>
        </div>
        <div className="span-6">
          <Card title="Uji Lapangan 12 Skenario" subtitle="Stress test nilai ekstrem dunia nyata">
            <div className="stat-row">
              <div className="stat"><div className="label">Model mentah (C++)</div><div className="value mono">{EVAL.stress.raw.passed} / {EVAL.stress.raw.total}</div></div>
              <div className="stat"><div className="label">Sistem ESP32-S3</div><div className="value mono">{EVAL.stress.system.passed} / {EVAL.stress.system.total}</div></div>
            </div>
            <p className="note">{EVAL.stress.note}</p>
            <h3 className="tile-group">Dataset</h3>
            <dl className="kv">
              <dt>Data bersih (bergerak)</dt><dd className="mono">{EVAL.dataset.rows.toLocaleString('id-ID')} baris</dd>
              <dt>Train → setelah SMOTE</dt><dd className="mono">{EVAL.dataset.train.toLocaleString('id-ID')} → {EVAL.dataset.trainSmote.toLocaleString('id-ID')}</dd>
              <dt>Validasi / test</dt><dd className="mono">{EVAL.dataset.val} / {EVAL.dataset.test}</dd>
              <dt>Sumber</dt><dd>{EVAL.dataset.sources}</dd>
            </dl>
            <p className="note">{EVAL.dataset.split}. <a className="link" href={NOTEBOOK_URL} target="_blank" rel="noreferrer">Buka notebook di Colab</a></p>
          </Card>
        </div>
      </div>
    </main>
  );
}
