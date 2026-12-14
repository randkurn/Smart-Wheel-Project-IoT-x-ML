/**
 * Ubah rekaman mentah 10 Hz dari /wheelchair/recordings menjadi CSV 20 kolom
 * (format dataset_csv/ untuk training). Logika sama dengan web/app.js bawaan proyek.
 * Baris mentah: "t,j1,j2,ax,ay,az,ek,en" (ms, ToF kiri, ToF kanan, akselerasi, encoder kiri/kanan kumulatif).
 */
import { CONFIG } from '../config';

const W = CONFIG.windowSize;

function sampleStd(a: number[]) {
  if (a.length < 2) return 0;
  const m = a.reduce((x, y) => x + y, 0) / a.length;
  return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1));
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

export const CSV_HEADER = [
  'ax_mean', 'ay_mean', 'az_mean', 'ax_std', 'ay_std', 'az_std', 'az_p2p',
  'pitch_mean', 'roll_mean', 'tof_kiri_mean', 'tof_kanan_mean',
  'tof_kiri_delta', 'tof_kanan_delta', 'tof_kiri_std', 'tof_kanan_std',
  'enc_kiri_speed', 'enc_kanan_speed', 'enc_speed_avg', 'enc_speed_diff', 'label',
];

export function build20ColCsv(chunks: Record<string, string>, label: string) {
  const keys = Object.keys(chunks).sort((a, b) => Number(a) - Number(b));
  const s: number[][] = [];
  for (const k of keys) {
    for (const ln of String(chunks[k] ?? '').split('\n')) {
      const p = ln.trim().split(',').map(Number);
      if (p.length === 8 && p.every(Number.isFinite)) s.push(p);
    }
  }
  const base = CONFIG.tofBaselineMm;
  const cleanTof = (v: number) => (v >= 0 ? v : v === -1 ? 400 : base);
  const deg = 57.2957795;
  const rows = [CSV_HEADER.join(',')];
  for (let i = W - 1; i < s.length; i++) {
    const w = s.slice(i - W + 1, i + 1);
    const ax = w.map((r) => r[3]), ay = w.map((r) => r[4]), az = w.map((r) => r[5]);
    const pitch = w.map((r) => Math.atan2(r[3], Math.sqrt(r[4] ** 2 + r[5] ** 2) + 1e-6) * deg);
    const roll = w.map((r) => Math.atan2(r[4], Math.sqrt(r[3] ** 2 + r[5] ** 2) + 1e-6) * deg);
    const t1 = w.map((r) => cleanTof(r[1])), t2 = w.map((r) => cleanTof(r[2]));
    const t1m = mean(t1), t2m = mean(t2);
    const dt = (w[W - 1][0] - w[0][0]) / 1000;
    const ek = dt > 0.05 ? Math.abs(w[W - 1][6] - w[0][6]) / dt : 0;
    const en = dt > 0.05 ? Math.abs(w[W - 1][7] - w[0][7]) / dt : 0;
    rows.push([
      mean(ax).toFixed(1), mean(ay).toFixed(1), mean(az).toFixed(1),
      sampleStd(ax).toFixed(1), sampleStd(ay).toFixed(1), sampleStd(az).toFixed(1), (Math.max(...az) - Math.min(...az)).toFixed(1),
      mean(pitch).toFixed(2), mean(roll).toFixed(2), t1m.toFixed(1), t2m.toFixed(1),
      (t1m - base).toFixed(1), (t2m - base).toFixed(1), sampleStd(t1).toFixed(2), sampleStd(t2).toFixed(2),
      ek.toFixed(1), en.toFixed(1), ((ek + en) / 2).toFixed(1), Math.abs(ek - en).toFixed(1), label,
    ].join(','));
  }
  return { csv: rows.join('\n'), rawRows: s.length, windows: rows.length - 1 };
}

export function downloadText(filename: string, text: string, type = 'text/csv;charset=utf-8') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
