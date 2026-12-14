import { useSyncExternalStore } from 'react';

/** Preferensi kendali yang dipakai bersama kartu dashboard & halaman Kendali. */
export interface ControlPrefs {
  mode: 'manual' | 'auto';
  /** PWM yang dikirim saat tombol arah ditekan (70..185) */
  speed: number;
  autoDuration: number;
  autoBrake: boolean;
}

const KEY = 'wheelcare.control.v1';
const DEFAULTS: ControlPrefs = { mode: 'manual', speed: 140, autoDuration: 5, autoBrake: false };

let prefs: ControlPrefs = (() => {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return DEFAULTS; }
})();
const listeners = new Set<() => void>();

function update(p: Partial<ControlPrefs>) {
  prefs = { ...prefs, ...p };
  localStorage.setItem(KEY, JSON.stringify(prefs));
  listeners.forEach((l) => l());
}

export function useControlPrefs(): [ControlPrefs, (p: Partial<ControlPrefs>) => void] {
  const v = useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => prefs,
  );
  return [v, update];
}
