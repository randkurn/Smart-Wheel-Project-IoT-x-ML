const pad = (n: number) => String(n).padStart(2, '0');

/** Epoch ms -> "14:05:09" (jam lokal). */
export function fmtClock(ms: number) {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** uptime_ms -> "1 j 04 m" / "3 m 12 d". */
export function fmtUptime(ms: number) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h} j ${pad(m)} m` : `${m} m ${pad(s % 60)} d`;
}

/** "2026-12-14" -> "Senin, 14 Des 2026" */
export function fmtDate(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
}

export const fmtInt = (v: number) => Math.round(v).toLocaleString('id-ID');
