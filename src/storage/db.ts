import type { AppPreferences, TrackItem, TrackSettings } from '../types/audio';

const DB_NAME = 'transcribe-helper-db';
const DB_VERSION = 1;
const STORE_TRACKS = 'tracks';
const STORE_SETTINGS = 'settings';
const PREFS_KEY = 'transcribe-helper-prefs';
const LAST_TRACK_KEY = 'transcribe-helper-last-track';

interface StoredTrackRecord extends TrackItem {
  blob: Blob;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_TRACKS)) {
        db.createObjectStore(STORE_TRACKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveTrackToDB(track: TrackItem, blob: Blob): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_TRACKS, 'readwrite');
      tx.objectStore(STORE_TRACKS).put({ ...track, blob } satisfies StoredTrackRecord);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Gracefully ignore storage quota errors on private browsing
  }
}

export async function updateTrackDurationInDB(id: string, duration: number): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_TRACKS, 'readwrite');
      const store = tx.objectStore(STORE_TRACKS);
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const rec = getReq.result as StoredTrackRecord | undefined;
        if (rec) {
          rec.duration = duration;
          store.put(rec);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function listTracksFromDB(): Promise<TrackItem[]> {
  try {
    const db = await openDB();
    return await new Promise<TrackItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_TRACKS, 'readonly');
      const req = tx.objectStore(STORE_TRACKS).getAll();
      req.onsuccess = () => {
        const records = (req.result as StoredTrackRecord[]) || [];
        const items: TrackItem[] = records
          .map(({ blob: _b, ...meta }) => meta)
          .sort((a, b) => a.addedAt - b.addedAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getTrackBlobFromDB(id: string): Promise<Blob | null> {
  try {
    const db = await openDB();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_TRACKS, 'readonly');
      const req = tx.objectStore(STORE_TRACKS).get(id);
      req.onsuccess = () => {
        const rec = req.result as StoredTrackRecord | undefined;
        resolve(rec?.blob ?? null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteTrackFromDB(id: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_TRACKS, STORE_SETTINGS], 'readwrite');
      tx.objectStore(STORE_TRACKS).delete(id);
      tx.objectStore(STORE_SETTINGS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function saveTrackSettings(id: string, settings: TrackSettings): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, 'readwrite');
      tx.objectStore(STORE_SETTINGS).put({ id, ...settings });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function getTrackSettings(id: string): Promise<TrackSettings | null> {
  try {
    const db = await openDB();
    return await new Promise<TrackSettings | null>((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, 'readonly');
      const req = tx.objectStore(STORE_SETTINGS).get(id);
      req.onsuccess = () => {
        const rec = req.result as (TrackSettings & { id: string }) | undefined;
        if (!rec) {
          resolve(null);
          return;
        }
        resolve({
          tempo: rec.tempo ?? 1.0,
          pitch: rec.pitch ?? 0.0,
          loopA: rec.loopA ?? null,
          loopB: rec.loopB ?? null,
          position: rec.position ?? 0,
        });
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

const DEFAULT_PREFS: AppPreferences = {
  qualityPreset: 'default',
  formantCompensation: false,
  pitchSnap: false,
  skipSeconds: 5,
  theme: 'dark',
};

export function loadPreferences(): AppPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(prefs: AppPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function getLastTrackId(): string | null {
  try {
    return localStorage.getItem(LAST_TRACK_KEY);
  } catch {
    return null;
  }
}

export function setLastTrackId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(LAST_TRACK_KEY, id);
    } else {
      localStorage.removeItem(LAST_TRACK_KEY);
    }
  } catch {
    // ignore
  }
}
