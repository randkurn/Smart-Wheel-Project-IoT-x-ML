import { useSyncExternalStore } from 'react';
import { getSettings, type AppSettings } from '../settings';
import { startControl } from './control';
import { FirebaseSource, type DataSource } from './firebaseSource';
import { LiveSimulator } from './simulator';
import { resetStore } from './store';

let source: DataSource | null = null;
const listeners = new Set<() => void>();

/** Hentikan sumber lama, kosongkan data, lalu mulai sumber & kendali sesuai pengaturan. */
export function startDataSource(settings: AppSettings = getSettings()) {
  source?.stop();
  resetStore(settings.source);
  const sim = settings.source === 'simulator' ? new LiveSimulator() : null;
  source = sim ?? new FirebaseSource(settings.firebase);
  source.start();
  startControl(settings, sim);
  listeners.forEach((l) => l());
}

/** Simulator aktif (null bila membaca Firebase). */
export function useSimulator(): LiveSimulator | null {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => (source instanceof LiveSimulator ? source : null),
  );
}
