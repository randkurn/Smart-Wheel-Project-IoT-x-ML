/**
 * Simulator /wheelchair/live untuk mencoba dashboard tanpa alat.
 * Menghasilkan snapshot 1 Hz dengan skema yang sama persis dengan ESP32-S3 V3.2,
 * dan merespons perintah kendali (drive, rem, adaptive, auto, rekam) seperti firmware.
 * Nilai per kelas mengikuti mode simulasi di web/app.js bawaan proyek.
 */
import { CONFIG, ROAD_META } from '../config';
import type { DriveCmd, LiveData, RoadClass } from '../types/live';
import type { DataSource } from './firebaseSource';
import { sink } from './store';

export interface SimControls {
  /** null = berganti kelas otomatis tiap ±15 detik */
  roadOverride: RoadClass | null;
  /** true = uptime berhenti, untuk menguji tampilan offline */
  paused: boolean;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const CYCLE: RoadClass[] = ['normal', 'bergelombang', 'normal', 'berlubang'];

export class LiveSimulator implements DataSource {
  controls: SimControls = { roadOverride: null, paused: false };
  private timer: ReturnType<typeof setInterval> | null = null;
  private uptime = 120_000;
  private tick = 0;
  private cmd: DriveCmd = 'STOP';
  private userPwm = 0;
  private brake = false;
  private adaptive = true;
  private maxPwm: number = CONFIG.maxPwm;
  private autoUntil = 0;
  private autoSpeed = 0;
  private autoBrake = false;
  private rec = { active: false, count: 0, uploading: 0, status: '' };

  start() {
    this.emit();
    this.timer = setInterval(() => this.emit(), 1000);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  setRoad(cls: RoadClass | null) { this.controls = { ...this.controls, roadOverride: cls }; }
  setPaused(p: boolean) { this.controls = { ...this.controls, paused: p }; }

  // ---- perintah yang sama dengan topik MQTT cmd/* ----
  drive(cmd: DriveCmd, speed: number) {
    this.cmd = cmd;
    this.userPwm = cmd === 'STOP' ? 0 : Math.max(0, Math.min(CONFIG.maxPwm, speed));
    this.autoUntil = 0;
  }
  servo(angle: number) { this.brake = angle >= 45; }
  setAdaptive(on: boolean) { this.adaptive = on; }
  auto(action: 'start' | 'stop', duration = 5, speed = 140, brake = false) {
    if (action === 'stop') { this.autoUntil = 0; this.cmd = 'STOP'; return; }
    this.autoUntil = Date.now() + duration * 1000;
    this.autoSpeed = speed;
    this.autoBrake = brake;
  }
  record(action: 'start' | 'stop') {
    if (action === 'start') this.rec = { active: true, count: 0, uploading: 0, status: '' };
    else if (this.rec.active) this.rec = { ...this.rec, active: false, uploading: 2 };
  }

  private road(): RoadClass {
    return this.controls.roadOverride ?? CYCLE[Math.floor(this.tick / 15) % CYCLE.length];
  }

  private emit() {
    if (this.controls.paused) return;
    this.tick += 1;
    this.uptime += 1000 + Math.round(rnd(-8, 8));
    const now = Date.now();

    // mode otomatis: maju lurus sampai durasi habis
    let cmd = this.cmd;
    let user = this.userPwm;
    let source = 'WEB';
    if (this.autoUntil > now) {
      cmd = 'MAJU'; user = this.autoSpeed; source = 'AUTO';
    } else if (this.autoUntil !== 0) {
      this.autoUntil = 0;
      this.cmd = 'STOP';
      if (this.autoBrake) this.brake = true;
      cmd = 'STOP';
    }
    if (cmd === 'STOP') user = 0;

    const surface = this.road();
    const driving = !this.brake && cmd !== 'STOP' && user > 0;
    // firmware hanya memprediksi saat MAJU dengan encoder >= 150 p/s; selain itu ditahan NORMAL 100%
    const moving = driving && cmd === 'MAJU';
    const cls: RoadClass = moving ? surface : 'normal';
    const target = this.adaptive ? ROAD_META[cls].maxPwm : CONFIG.maxPwm;
    // ramp firmware -15/+4 per 50 ms: turun hampir seketika, naik ±80 per detik
    this.maxPwm = target < this.maxPwm ? target : Math.min(target, this.maxPwm + 80);
    const final = driving ? Math.min(user, this.maxPwm) : 0;
    const k = driving ? final / 150 : 0.15; // getaran mengecil saat diam

    const base = {
      normal: { conf: rnd(95, 100), tl: rnd(34, 36), tr: rnd(33.5, 35.5), sMax: rnd(1.9, 2.6), sMean: rnd(1.7, 2.2), acc: rnd(5800, 7000), ori: rnd(3.2, 4.7), spd: rnd(8.5, 10.5), kl: 1.8, kr: 1.9, ax: 2200, ay: 3100, az: 4000, p: -0.3, r: -0.2 },
      bergelombang: { conf: rnd(88, 97), tl: rnd(37, 41), tr: rnd(42, 47), sMax: rnd(4.1, 5.6), sMean: rnd(3.6, 4.7), acc: rnd(17500, 21500), ori: rnd(8.4, 10.4), spd: rnd(32, 42), kl: 3.8, kr: 4.3, ax: 5200, ay: 9200, az: 14100, p: -1.4, r: -2.1 },
      berlubang: { conf: rnd(92, 99), tl: rnd(39, 45), tr: rnd(88, 113), sMax: rnd(14, 20), sMean: rnd(10, 14), acc: rnd(9800, 12300), ori: rnd(9.5, 13.5), spd: rnd(22, 30), kl: 6.8, kr: 15.2, ax: 3600, ay: 5400, az: 7400, p: -8.2, r: -4.1 },
    }[surface];

    const enc = driving ? final * rnd(4.4, 4.8) : 0;
    if (this.rec.active) this.rec.count = Math.min(CONFIG.recMaxRows, this.rec.count + 10);
    if (this.rec.uploading > 0) {
      this.rec.uploading -= 1;
      if (this.rec.uploading === 0) this.rec.status = `OK: ${this.rec.count} baris tersimpan (simulasi)`;
    }

    const d: LiveData = {
      device_id: 'SIMULATOR',
      uno_online: true,
      tof_valid: true,
      is_moving: moving,
      adaptive_enabled: this.adaptive,
      brake_manual: this.brake,
      rec_active: this.rec.active,
      rec_count: this.rec.count,
      rec_uploading: this.rec.uploading > 0,
      rec_status: this.rec.status,
      road_class: cls,
      confidence: moving ? Math.min(100, base.conf) : 100,
      target_max_pwm: target,
      max_pwm: this.maxPwm,
      user_pwm: user,
      final_pwm: Math.round(final),
      motor_status: this.brake ? 'REM_DINAMO' : driving ? cmd : 'STOP',
      control_source: source,
      tof_kiri_mean: base.tl,
      tof_kanan_mean: base.tr,
      window_fill: Math.min(CONFIG.windowSize, this.tick),
      f_tof_std_max: base.sMax * (driving ? 1 : 0.3),
      f_tof_std_mean: base.sMean * (driving ? 1 : 0.3),
      f_acc_std_mag: base.acc * k,
      f_ori_mag: base.ori,
      f_acc_per_speed: driving ? base.spd : 0,
      raw_tof_kiri_std: base.kl * rnd(0.85, 1.15) * (driving ? 1 : 0.3),
      raw_tof_kanan_std: base.kr * rnd(0.85, 1.15) * (driving ? 1 : 0.3),
      raw_ax_std: base.ax * rnd(0.9, 1.1) * k,
      raw_ay_std: base.ay * rnd(0.9, 1.1) * k,
      raw_az_std: base.az * rnd(0.9, 1.1) * k,
      raw_pitch_mean: base.p + rnd(-0.4, 0.4),
      raw_roll_mean: base.r + rnd(-0.4, 0.4),
      raw_enc_speed_avg: enc,
      uptime_ms: this.uptime,
    };
    sink.live(d);
  }
}
