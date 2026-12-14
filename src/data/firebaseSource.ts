/**
 * Sumber data utama: Firebase Realtime Database.
 * ESP32-S3 menimpa /wheelchair/live setiap 1 detik; website hanya membaca (onValue).
 */
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { getDatabase, onValue, ref, type Database, type Unsubscribe } from 'firebase/database';
import { cleanPath, type FirebaseSettings } from '../settings';
import { normalizeLive } from '../types/live';
import { addEvent, setLink, sink } from './store';

export interface DataSource {
  start(): void;
  stop(): void;
}

export function firebaseMissing(f: FirebaseSettings) {
  return (['apiKey', 'databaseURL', 'projectId'] as const).filter((k) => !f[k].trim());
}

export function openFirebase(f: FirebaseSettings, name: string): { app: FirebaseApp; db: Database } {
  const app = initializeApp(
    { apiKey: f.apiKey, authDomain: f.authDomain, databaseURL: f.databaseURL, projectId: f.projectId, appId: f.appId },
    name,
  );
  return { app, db: getDatabase(app, f.databaseURL) };
}

export class FirebaseSource implements DataSource {
  private app: FirebaseApp | null = null;
  private unsubs: Unsubscribe[] = [];

  constructor(private f: FirebaseSettings) {}

  start() {
    const missing = firebaseMissing(this.f);
    if (missing.length) {
      setLink('firebase', 'error', `Config Firebase belum lengkap: ${missing.join(', ')}`);
      return;
    }
    let db: Database;
    try {
      const opened = openFirebase(this.f, `wc-live-${Date.now()}`);
      this.app = opened.app;
      db = opened.db;
    } catch (e) {
      setLink('firebase', 'error', e instanceof Error ? e.message : String(e));
      return;
    }
    setLink('firebase', 'connecting');
    const onErr = (e: Error) => {
      setLink('firebase', 'error', e.message);
      addEvent('Firebase', 'critical', `Gagal membaca database: ${e.message}`);
    };
    this.unsubs.push(
      onValue(ref(db, '.info/connected'), (snap) => setLink('firebase', snap.val() ? 'ok' : 'connecting')),
      onValue(ref(db, cleanPath(this.f.livePath)), (snap) => {
        const d = normalizeLive(snap.val());
        if (d) sink.live(d);
      }, onErr),
    );
  }

  stop() {
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
    if (this.app) void deleteApp(this.app);
    this.app = null;
  }
}

/** Daftar sesi rekaman (hanya meta, lewat REST ?shallow agar chunk data mentah tidak ikut terunduh). */
export async function fetchRecordings(f: FirebaseSettings) {
  const base = f.databaseURL.replace(/\/+$/, '');
  const path = cleanPath(f.recordingsPath);
  const res = await fetch(`${base}/${path}.json?shallow=true`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const ids = Object.keys(((await res.json()) as Record<string, true> | null) ?? {});
  const metas = await Promise.all(ids.map(async (id) => {
    const r = await fetch(`${base}/${path}/${encodeURIComponent(id)}/meta.json`);
    const meta = r.ok ? ((await r.json()) as Record<string, unknown> | null) : null;
    return {
      id,
      label: String(meta?.label ?? ''),
      totalSamples: Number(meta?.total_samples ?? 0),
      chunks: Number(meta?.chunks ?? 0),
      uptimeMs: Number(meta?.uptime_ms ?? 0),
      complete: meta != null,
    };
  }));
  return metas;
}

/** Unduh chunk mentah satu sesi: { "0": "t,j1,j2,ax,ay,az,ek,en\n...", ... } */
export async function fetchRecordingChunks(f: FirebaseSettings, id: string) {
  const base = f.databaseURL.replace(/\/+$/, '');
  const res = await fetch(`${base}/${cleanPath(f.recordingsPath)}/${encodeURIComponent(id)}/chunks.json`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return ((await res.json()) as Record<string, string> | null) ?? {};
}
