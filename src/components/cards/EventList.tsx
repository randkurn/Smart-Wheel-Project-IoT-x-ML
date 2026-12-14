import { fmtEventTime } from '../../format';
import type { DeviceEvent } from '../../types/contract';

/** Daftar ringkas event untuk kartu "Event Terbaru". */
export default function EventList({ events, max }: { events: DeviceEvent[]; max?: number }) {
  const list = max ? events.slice(0, max) : events;
  if (!list.length) return <div className="empty">Belum ada event</div>;
  return (
    <ul className="events">
      {list.map((e) => (
        <li key={e.event_id}>
          <div className="event-head">
            <span className={`sev ${e.severity}`}>{e.severity}</span>
            <span className="event-type">{e.type}</span>
            <time>{fmtEventTime(e.timestamp_ms)}</time>
          </div>
          <div>{e.message}</div>
        </li>
      ))}
    </ul>
  );
}
