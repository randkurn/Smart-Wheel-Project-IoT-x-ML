import { fmtClock } from '../../format';
import type { DeviceEvent } from '../../types/live';

/** Daftar ringkas event untuk kartu "Event Terbaru". */
export default function EventList({ events, max }: { events: DeviceEvent[]; max?: number }) {
  const list = max ? events.slice(0, max) : events;
  if (!list.length) return <div className="empty">Belum ada event</div>;
  return (
    <ul className="events">
      {list.map((e) => (
        <li key={e.id}>
          <div className="event-head">
            <span className={`sev ${e.severity}`}>{e.severity}</span>
            <span className="event-type">{e.type}</span>
            <time>{fmtClock(e.t)}</time>
          </div>
          <div>{e.message}</div>
        </li>
      ))}
    </ul>
  );
}
