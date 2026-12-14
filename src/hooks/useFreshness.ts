import { useDashboard } from '../data/store';
import { useNow } from './useNow';

/**
 * Status data: online bila uptime_ms ESP32-S3 masih berubah (cek di store, batas 4,5 s).
 * ageMs = umur data baru terakhir (null bila belum pernah ada data baru sejak halaman dibuka).
 */
export function useFreshness() {
  const now = useNow(500);
  const online = useDashboard((s) => s.online);
  const lastFreshAt = useDashboard((s) => s.lastFreshAt);
  const hasData = useDashboard((s) => s.live != null);
  const ageMs = lastFreshAt == null ? null : Math.max(0, now - lastFreshAt);
  return { now, online, hasData, ageMs };
}
