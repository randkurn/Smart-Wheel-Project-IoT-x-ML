/** Waktu perangkat -> "01 : 14 . 7". Timestamp epoch (broker/bridge) ditampilkan sebagai jam lokal. */
export function fmtEventTime(ms: number) {
  const pad = (n: number) => String(n).padStart(2, '0');
  if (ms > 1e11) {
    const d = new Date(ms);
    return `${pad(d.getHours())} : ${pad(d.getMinutes())} : ${pad(d.getSeconds())}`;
  }
  const s = Math.floor(ms / 1000);
  return `${pad(Math.floor(s / 60))} : ${pad(s % 60)} . ${Math.floor((ms % 1000) / 100)}`;
}
