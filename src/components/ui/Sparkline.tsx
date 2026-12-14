/** Grafik garis kecil tanpa sumbu. Nilai null diabaikan. */
const W = 300;
const H = 26;

export default function Sparkline({ values }: { values: (number | null)[] }) {
  const v = values.filter((x): x is number => x != null);
  if (v.length < 2) return <svg className="spark" viewBox={`0 0 ${W} ${H}`} aria-hidden />;
  const min = Math.min(...v);
  const span = Math.max(...v) - min || 1;
  const points = v.map((y, i) => `${((i / (v.length - 1)) * W).toFixed(1)},${(H - 1 - ((y - min) / span) * (H - 2)).toFixed(1)}`).join(' ');
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
      <polyline points={points} />
    </svg>
  );
}
