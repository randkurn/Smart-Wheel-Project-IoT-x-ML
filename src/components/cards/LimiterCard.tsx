// Adaptive Speed Limiter: perjalanan nilai PWM dari permintaan pengguna sampai ke motor.
import { CONFIG, controlSourceLabel, MOTOR_LABEL, ROAD_META } from '../../config';
import { useDashboard } from '../../data/store';

function Row({ label, hint, value, tone }: { label: string; hint: string; value: number | null; tone?: string }) {
  const pct = value == null ? 0 : Math.min(100, (value / CONFIG.maxPwm) * 100);
  return (
    <div className="pwm-row" title={hint}>
      <span>{label}</span>
      <div className="bar"><span style={{ width: `${pct}%`, background: tone ?? 'var(--teal)' }} /></div>
      <b className="mono">{value == null ? '—' : value}</b>
    </div>
  );
}

export default function LimiterCard() {
  const d = useDashboard((s) => s.live);
  const online = useDashboard((s) => s.online);
  const v = d && online ? d : null;
  const limitTone = v ? ROAD_META[v.road_class].bar : undefined;

  return (
    <section className={`card limiter${d && !online ? ' stale' : ''}`}>
      <div className="card-head">
        <div>
          <h2 className="card-title">Pembatas Kecepatan</h2>
          <div className="card-sub">PWM 0–{CONFIG.maxPwm} · Normal 185 · Bergelombang 130 · Berlubang 90</div>
        </div>
        <div className="right">
          <span className={`pill ${!v ? 'off' : v.adaptive_enabled ? 'ok' : 'warn'}`}><span className="dot" />{!v ? 'Adaptive —' : v.adaptive_enabled ? 'Adaptive aktif' : 'Adaptive mati'}</span>
        </div>
      </div>
      <div className="card-body">
        <Row label="Permintaan" hint="user_pwm: kecepatan dari remote/website" value={v?.user_pwm ?? null} />
        <Row label="Batas target" hint="target_max_pwm: batas sesuai kelas jalan" value={v?.target_max_pwm ?? null} tone={limitTone} />
        <Row label="Batas aktif" hint="max_pwm: batas setelah ramping -15/+4 per 50 ms" value={v?.max_pwm ?? null} tone={limitTone} />
        <Row label="Ke motor" hint="final_pwm: nilai yang benar-benar dikirim ke TB6612FNG" value={v?.final_pwm ?? null} tone="var(--ink)" />
        <dl className="kv">
          <dt>Gerak motor</dt><dd>{v ? MOTOR_LABEL[v.motor_status] ?? (v.motor_status || '—') : '—'}</dd>
          <dt>Sumber kendali</dt><dd>{v ? controlSourceLabel(v.control_source) : '—'}</dd>
          <dt>Rem dinamo</dt><dd className={v?.brake_manual ? 'bad-text' : ''}>{v ? (v.brake_manual ? 'Aktif (short-brake)' : 'Lepas') : '—'}</dd>
        </dl>
      </div>
    </section>
  );
}
