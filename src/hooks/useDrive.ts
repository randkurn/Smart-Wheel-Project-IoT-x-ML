import { useCallback, useEffect, useRef } from 'react';
import { canControl, control } from '../data/control';
import type { DriveCmd } from '../types/live';
import { useControlPrefs } from './useControlPrefs';

/**
 * Tahan-untuk-jalan. Selama tombol ditahan, perintah dikirim ulang tiap RESEND_MS
 * (QoS 0 yang hilang tertutup kiriman berikutnya; firmware bisa STOP sendiri bila
 * kiriman berhenti). STOP dikirim saat tombol dilepas di mana pun, jendela kehilangan
 * fokus, tab disembunyikan, MQTT putus, atau komponen dilepas (pindah halaman).
 */
const RESEND_MS = 150;

export function useDrive() {
  const [prefs] = useControlPrefs();
  const speed = useRef(prefs.speed);
  speed.current = prefs.speed;
  const holding = useRef<DriveCmd | null>(null);
  const lastPwm = useRef<number | undefined>(undefined);
  const timer = useRef<number | null>(null);

  const stopResend = useCallback(() => {
    if (timer.current != null) { clearInterval(timer.current); timer.current = null; }
  }, []);

  const release = useCallback(() => {
    stopResend();
    if (!holding.current) return;
    holding.current = null;
    control.drive('STOP', 0);
  }, [stopResend]);

  const press = useCallback((cmd: DriveCmd, pwm?: number) => {
    if (cmd === 'STOP') {
      stopResend();
      holding.current = null;
      control.drive('STOP', 0);
      return;
    }
    holding.current = cmd;
    lastPwm.current = pwm;
    control.drive(cmd, pwm ?? speed.current);
    if (timer.current == null) {
      timer.current = window.setInterval(() => {
        if (!holding.current) { stopResend(); return; }
        if (!canControl()) { release(); return; }
        control.drive(holding.current, lastPwm.current ?? speed.current);
      }, RESEND_MS);
    }
  }, [release, stopResend]);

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
