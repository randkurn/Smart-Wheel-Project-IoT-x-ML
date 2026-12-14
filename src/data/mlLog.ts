/**
 * Histori prediksi ML per tanggal & per model.
 * Firebase hanya menyimpan snapshot terakhir (/wheelchair/live), jadi browser ini mencatat
 * ringkasan setiap snapshot baru selama dashboard terbuka. Data disimpan di localStorage.
 */
import { useSyncExternalStore } from 'react';
import { ACTIVE_MODEL } from '../model';
import type { DataSourceKind } from '../settings';
import { ROAD_CLASSES, type LiveData, type RoadClass } from '../types/live';

export interface ClassChange { t: number; cls: RoadClass; conf: number }

export interface DayModelEntry {
  date: string; // YYYY-MM-DD (zona waktu browser)
  model: string;
  source: DataSourceKind;
  /** Snapshot saat kursi bergerak, per kelas */
  perClass: Record<RoadClass, number>;
  /** Jumlah confidence saat bergerak (untuk rata-rata) */
  confSum: Record<RoadClass, number>;
  idle: number;
  first: number;
  last: number;
  changes: ClassChange[];
}

type Log = Record<string, DayModelEntry>; // key = date|model|source

const KEY = 'wheelcare.mlhistory.v1';
const KEEP_DAYS = 60;
const MAX_CHANGES = 400;

const zero = (): Record<RoadClass, number> => ({ normal: 0, bergelombang: 0, berlubang: 0 });

export function dateKey(t: number) {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function load(): Log {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Log;
  } catch {
    return {};
  }
}

let log: Log = load();
let dirty = false;
let snapshot: DayModelEntry[] = Object.values(log);
const listeners = new Set<() => void>();

function emit() {
  snapshot = Object.values(log);
  listeners.forEach((l) => l());
}

function prune() {
  const cutoff = dateKey(Date.now() - KEEP_DAYS * 86_400_000);
  for (const k of Object.keys(log)) if (log[k].date < cutoff) delete log[k];
}

function flush() {
  if (!dirty) return;
  dirty = false;
  try {
    localStorage.setItem(KEY, JSON.stringify(log));
  } catch {
    // penyimpanan penuh: buang hari tertua lalu coba lagi sekali
    const oldest = Object.values(log).sort((a, b) => a.date.localeCompare(b.date))[0];
    if (oldest) delete log[`${oldest.date}|${oldest.model}|${oldest.source}`];
    try { localStorage.setItem(KEY, JSON.stringify(log)); } catch { /* biarkan */ }
  }
}
setInterval(flush, 10_000);
if (typeof window !== 'undefined') window.addEventListener('pagehide', flush);

/** Catat satu snapshot baru dari ESP32-S3 (dipanggil store saat uptime_ms berubah). */
export function recordPrediction(d: LiveData, source: DataSourceKind, t = Date.now()) {
  const date = dateKey(t);
  const k = `${date}|${ACTIVE_MODEL.id}|${source}`;
  let e = log[k];
  if (!e) {
    e = log[k] = { date, model: ACTIVE_MODEL.id, source, perClass: zero(), confSum: zero(), idle: 0, first: t, last: t, changes: [] };
    prune();
  }
  e.last = t;
  if (d.is_moving) {
    e.perClass[d.road_class] += 1;
    e.confSum[d.road_class] += d.confidence;
    const prev = e.changes[e.changes.length - 1];
    if (!prev || prev.cls !== d.road_class) {
      e.changes.push({ t, cls: d.road_class, conf: d.confidence });
      if (e.changes.length > MAX_CHANGES) e.changes.shift();
    }
  } else {
    e.idle += 1;
  }
  dirty = true;
  emit();
}

export function clearMlHistory() {
  log = {};
  dirty = true;
  flush();
  emit();
}

export function useMlHistory() {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => snapshot,
  );
}

export const totalMoving = (e: DayModelEntry) => ROAD_CLASSES.reduce((s, c) => s + e.perClass[c], 0);
