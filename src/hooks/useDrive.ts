import { useCallback, useEffect, useRef } from 'react';
import { control } from '../data/control';
import type { DriveCmd } from '../types/live';
import { useControlPrefs } from './useControlPrefs';

/**
 * Tahan-untuk-jalan. Firmware tidak punya batas waktu untuk perintah web,
 * jadi STOP dikirim saat tombol dilepas di mana pun, jendela kehilangan fokus,
 * tab disembunyikan, atau komponen dilepas (pindah halaman).
 */
export function useDrive() {
  const [prefs] = useControlPrefs();
  const speed = useRef(prefs.speed);
  speed.current = prefs.speed;
  const holding = useRef<DriveCmd | null>(null);

  const release = useCallback(() => {
    if (!holding.current) return;
    holding.current = null;
    control.drive('STOP', 0);
  }, []);

  const press = useCallback((cmd: DriveCmd, pwm?: number) => {
    if (cmd === 'STOP') {
      holding.current = null;
      control.drive('STOP', 0);
      return;
    }
    holding.current = cmd;
    control.drive(cmd, pwm ?? speed.current);
  }, []);

  useEffect(() => {
    const onHide = () => { if (document.hidden) release(); };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', onHide);
      release();
    };
  }, [release]);

  return { press, release, holding };
}
