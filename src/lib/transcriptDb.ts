export interface VideoRange {
  from: number;
  to: number;
}

export interface RecordingGap {
  type: 'paused' | 'frozen' | 'silent' | 'ad' | 'skipped' | 'rewound' | 'rewound-wait';
  from: number;
  to: number;
}

export interface RecordingEventItem {
  id: string;
  kind: 'recorded' | 'gap' | 'api';
  type: string;
  from: number;
  to: number;
  text?: string;
  timestamp: number;
}

export interface PendingChunkInfo {
  sessionId: string;
  recordId?: string;
  chunkIndex: number;
  videoStartSec?: number;
  videoEndSec?: number;
  expectedDurationSec?: number;
  error?: string;
  errorKind?: string;
  attempts?: number;
  updatedAt?: number;
}

export interface TranscriptBlock {
  id: string;
  timestamp: string;
  seconds: number;
  speaker: string;
  text: string;
  isNotRecordedMarker?: boolean;
}

export interface SavedTranscriptRecord {
  id: string;
  sessionId?: string;
  title: string;
  originalTitle?: string;
  customTitle?: string;
  tabTitle: string;
  sourceUrl?: string;
  sourceHost?: string;
  createdAt: string;
  durationSeconds: number;
  wordCount?: number;
  provider: string;
  language: 'hinglish' | 'english';
  chunksCount: number;
  transcript: string;
  source: 'extension' | 'imported' | 'sample';
  status?: 'complete' | 'incomplete';
  lastRecordedTime?: number;
  continueFromSec?: number;
  recordedRanges?: VideoRange[];
  gaps?: RecordingGap[];
  recordingEvents?: RecordingEventItem[];
  pendingChunks?: PendingChunkInfo[];
  errorKind?: string;
}

const DB_NAME = 'NotesTranscriptsDB';
const DB_VERSION = 1;
const STORE_NAME = 'transcripts';
export const LOCAL_STORAGE_KEY = 'notes_saved_transcripts_v1';
export const TRANSCRIPTS_UPDATED_EVENT = 'notes:transcripts-updated';
export const TRANSCRIPTS_BROADCAST_CHANNEL = 'notes_transcripts_sync';

export interface SaveTranscriptOptions {
  isUserTitleEdit?: boolean;
  emitEvent?: boolean;
}

const VALID_GAP_TYPES = new Set<RecordingGap['type']>([
  'paused',
  'frozen',
  'silent',
  'ad',
  'skipped',
  'rewound',
  'rewound-wait',
]);

function normalizeRanges(raw: unknown): VideoRange[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: VideoRange[] = [];
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue;
    const obj = r as Record<string, unknown>;
    const from = Number(obj.from);
    const to = Number(obj.to);
    if (Number.isFinite(from) && Number.isFinite(to) && to > from) {
      out.push({ from: Math.max(0, Math.round(from)), to: Math.round(to) });
    }
  }
  return out;
}

function normalizeGaps(raw: unknown): RecordingGap[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: RecordingGap[] = [];
  for (const g of raw) {
    if (!g || typeof g !== 'object') continue;
    const obj = g as Record<string, unknown>;
    const type = String(obj.type || '') as RecordingGap['type'];
    const from = Number(obj.from);
    const to = Number(obj.to);
    if (
      VALID_GAP_TYPES.has(type) &&
      Number.isFinite(from) &&
      Number.isFinite(to) &&
      to >= from
    ) {
      out.push({ type, from: Math.max(0, Math.round(from)), to: Math.round(to) });
    }
  }
  return out;
}

function normalizeRecordingEvents(raw: unknown): RecordingEventItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: RecordingEventItem[] = [];
  for (const ev of raw) {
    if (!ev || typeof ev !== 'object') continue;
    const obj = ev as Record<string, unknown>;
    const kind =
      obj.kind === 'recorded' || obj.kind === 'gap' || obj.kind === 'api'
        ? obj.kind
        : 'gap';
    out.push({
      id: typeof obj.id === 'string' && obj.id ? obj.id : `ev-${out.length}`,
      kind,
      type: typeof obj.type === 'string' ? obj.type : '',
      from: Number.isFinite(Number(obj.from)) ? Math.max(0, Number(obj.from)) : 0,
      to: Number.isFinite(Number(obj.to)) ? Math.max(0, Number(obj.to)) : 0,
      text: typeof obj.text === 'string' ? obj.text : undefined,
      timestamp: Number.isFinite(Number(obj.timestamp))
        ? Number(obj.timestamp)
        : Date.now(),
    });
  }
  return out;
}

function normalizePendingChunks(raw: unknown): PendingChunkInfo[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: PendingChunkInfo[] = [];
  for (const ch of raw) {
    if (!ch || typeof ch !== 'object') continue;
    const obj = ch as Record<string, unknown>;
    const chunkIndex = Number(obj.chunkIndex);
    if (!Number.isFinite(chunkIndex)) continue;
    out.push({
      sessionId: typeof obj.sessionId === 'string' ? obj.sessionId : '',
      recordId: typeof obj.recordId === 'string' ? obj.recordId : undefined,
      chunkIndex: Math.max(0, Math.floor(chunkIndex)),
      videoStartSec: Number.isFinite(Number(obj.videoStartSec))
        ? Math.max(0, Number(obj.videoStartSec))
        : undefined,
      videoEndSec: Number.isFinite(Number(obj.videoEndSec))
        ? Math.max(0, Number(obj.videoEndSec))
        : undefined,
      expectedDurationSec: Number.isFinite(Number(obj.expectedDurationSec))
        ? Math.max(0, Number(obj.expectedDurationSec))
        : undefined,
      error: typeof obj.error === 'string' ? obj.error : undefined,
      errorKind: typeof obj.errorKind === 'string' ? obj.errorKind : undefined,
      attempts: Number.isFinite(Number(obj.attempts))
        ? Math.max(0, Math.floor(Number(obj.attempts)))
        : undefined,
      updatedAt: Number.isFinite(Number(obj.updatedAt))
        ? Number(obj.updatedAt)
        : undefined,
    });
  }
  return out;
}

function normalizeRecord(raw: unknown): SavedTranscriptRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : '';
  const transcript = typeof item.transcript === 'string' ? item.transcript : '';
  if (!id || !transcript.trim()) return null;

  const pendingChunks = normalizePendingChunks(item.pendingChunks);
  const rawStatus =
    item.status === 'incomplete' || item.status === 'complete'
      ? item.status
      : undefined;

  const sourceUrl =
    typeof item.sourceUrl === 'string' && item.sourceUrl.trim()
      ? item.sourceUrl.trim()
      : undefined;
  const rawHost =
    typeof item.sourceHost === 'string' && item.sourceHost.trim()
      ? item.sourceHost.trim().replace(/^www\./i, '')
      : undefined;
  const sourceHost = rawHost || deriveHostFromUrl(sourceUrl);

  const sessionId =
    typeof item.sessionId === 'string' && item.sessionId.trim()
      ? item.sessionId.trim()
      : undefined;

  const pickRealTitle = (candidates: unknown[]): string => {
    for (const c of candidates) {
      if (typeof c === 'string') {
        const trimmed = c.trim();
        if (trimmed && !isGenericDisplayTitle(trimmed, sourceHost)) {
          return trimmed;
        }
      }
    }
    return '';
  };

  const firstRealTitle = pickRealTitle([
    item.originalTitle,
    item.title,
    item.tabTitle,
  ]);
  const originalTitle = firstRealTitle || undefined;
  const rawTitleStr = typeof item.title === 'string' ? item.title.trim() : '';
  const baseTitle =
    rawTitleStr && !isGenericDisplayTitle(rawTitleStr, sourceHost)
      ? rawTitleStr
      : firstRealTitle || '';

  const customTitle =
    typeof item.customTitle === 'string' && item.customTitle.trim()
      ? item.customTitle.trim()
      : undefined;

  const rawWordCount =
    typeof item.wordCount === 'number' && Number.isFinite(item.wordCount) && item.wordCount >= 0
      ? Math.round(item.wordCount)
      : countTranscriptWords(transcript);

  return {
    id,
    sessionId,
    title: baseTitle,
    originalTitle,
    customTitle,
    tabTitle: typeof item.tabTitle === 'string' ? item.tabTitle : '',
    sourceUrl,
    sourceHost,
    createdAt:
      typeof item.createdAt === 'string' && item.createdAt
        ? item.createdAt
        : new Date().toISOString(),
    durationSeconds:
      typeof item.durationSeconds === 'number' && Number.isFinite(item.durationSeconds)
        ? Math.max(0, Math.round(item.durationSeconds))
        : 0,
    wordCount: rawWordCount,
    provider:
      typeof item.provider === 'string' && item.provider
        ? item.provider
        : 'Gemini 2.5 Flash',
    language: item.language === 'english' ? 'english' : 'hinglish',
    chunksCount:
      typeof item.chunksCount === 'number' && Number.isFinite(item.chunksCount)
        ? Math.max(1, Math.round(item.chunksCount))
        : 1,
    transcript,
    source:
      item.source === 'imported' || item.source === 'sample'
        ? item.source
        : 'extension',
    status: rawStatus || (pendingChunks && pendingChunks.length > 0 ? 'incomplete' : undefined),
    lastRecordedTime:
      typeof item.lastRecordedTime === 'number' && Number.isFinite(item.lastRecordedTime)
        ? Math.max(0, Math.round(item.lastRecordedTime))
        : undefined,
    continueFromSec:
      typeof item.continueFromSec === 'number' && Number.isFinite(item.continueFromSec)
        ? Math.max(0, Math.round(item.continueFromSec))
        : undefined,
    recordedRanges: normalizeRanges(item.recordedRanges),
    gaps: normalizeGaps(item.gaps),
    recordingEvents: normalizeRecordingEvents(item.recordingEvents),
    pendingChunks,
    errorKind: typeof item.errorKind === 'string' ? item.errorKind : undefined,
  };
}

function sortNewestFirst(rows: SavedTranscriptRecord[]): SavedTranscriptRecord[] {
  return [...rows].sort((a, b) => {
    const ta = new Date(a.createdAt || 0).getTime();
    const tb = new Date(b.createdAt || 0).getTime();
    return tb - ta;
  });
}

function readLocalStorageRecords(): SavedTranscriptRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeRecord)
      .filter((r): r is SavedTranscriptRecord => r !== null);
  } catch {
    return [];
  }
}

function writeLocalStorageRecords(records: SavedTranscriptRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_STORAGE_KEY,
      JSON.stringify(sortNewestFirst(records).slice(0, 60)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable.'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error('Could not open local transcript storage.'));
  });
}

async function readIndexedDbRecords(): Promise<SavedTranscriptRecord[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();

      req.onsuccess = () => {
        const rawRows = Array.isArray(req.result) ? req.result : [];
        const clean = rawRows
          .map(normalizeRecord)
          .filter((r): r is SavedTranscriptRecord => r !== null);
        resolve(clean);
      };
      req.onerror = () => reject(req.error || new Error('Failed to load transcripts.'));
      tx.oncomplete = () => db.close();
    });
  } catch {
    return [];
  }
}

function reconcileStoredRecords(
  localRow: SavedTranscriptRecord | undefined,
  idbRow: SavedTranscriptRecord,
): SavedTranscriptRecord {
  if (!localRow) return idbRow;
  const sourceUrl = idbRow.sourceUrl || localRow.sourceUrl;
  const sourceHost =
    idbRow.sourceHost || localRow.sourceHost || deriveHostFromUrl(sourceUrl);
  const pickReal = (candidates: Array<string | undefined>): string | undefined => {
    for (const c of candidates) {
      if (c && c.trim() && !isGenericDisplayTitle(c, sourceHost)) {
        return c.trim();
      }
    }
    return undefined;
  };
  const realOrig = pickReal([idbRow.originalTitle, localRow.originalTitle]);
  const realTitle = pickReal([idbRow.title, localRow.title, realOrig]);
  const realTabTitle = pickReal([idbRow.tabTitle, localRow.tabTitle]) || idbRow.tabTitle || '';
  return {
    ...idbRow,
    sessionId: idbRow.sessionId || localRow.sessionId,
    sourceUrl,
    sourceHost,
    originalTitle: realOrig,
    title: realTitle || '',
    tabTitle: realTabTitle,
  };
}

function notifyTranscriptsUpdated(
  preferredId: string | undefined,
  allRecords: SavedTranscriptRecord[],
): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent(TRANSCRIPTS_UPDATED_EVENT, {
        detail: {
          id: preferredId,
          records: allRecords,
          source: 'db',
        },
      }),
    );
  } catch {
    // CustomEvent unavailable
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(TRANSCRIPTS_BROADCAST_CHANNEL);
      ch.postMessage({ type: 'TRANSCRIPTS_UPDATED', id: preferredId });
      ch.close();
    }
  } catch {
    // BroadcastChannel unavailable
  }
}

export async function getAllTranscripts(): Promise<SavedTranscriptRecord[]> {
  const [localRows, idbRows] = await Promise.all([
    Promise.resolve(readLocalStorageRecords()),
    readIndexedDbRecords(),
  ]);

  const byId = new Map<string, SavedTranscriptRecord>();
  for (const row of localRows) {
    byId.set(row.id, row);
  }
  for (const row of idbRows) {
    const existingLocal = byId.get(row.id);
    byId.set(row.id, reconcileStoredRecords(existingLocal, row));
  }

  return sortNewestFirst(Array.from(byId.values()));
}

export function mergeTranscriptRecord(
  existing: SavedTranscriptRecord | undefined,
  incoming: SavedTranscriptRecord,
  options?: SaveTranscriptOptions,
): SavedTranscriptRecord {
  const incomingWordCount = countTranscriptWords(incoming.transcript);
  if (!existing) {
    return {
      ...incoming,
      wordCount: incomingWordCount,
    };
  }

  const isUserTitleEdit = Boolean(options && options.isUserTitleEdit);
  const sourceUrl = existing.sourceUrl || incoming.sourceUrl;
  const sourceHost =
    existing.sourceHost || incoming.sourceHost || deriveHostFromUrl(sourceUrl);

  const existingOrig =
    existing.originalTitle && !isGenericDisplayTitle(existing.originalTitle, sourceHost)
      ? existing.originalTitle.trim()
      : undefined;

  let incomingFirstRealTitle: string | undefined;
  for (const candidate of [incoming.originalTitle, incoming.title, incoming.tabTitle]) {
    if (candidate && candidate.trim() && !isGenericDisplayTitle(candidate, sourceHost)) {
      incomingFirstRealTitle = candidate.trim();
      break;
    }
  }

  // originalTitle is set only once from the first payload with a non-empty non-generic title
  const originalTitle = existingOrig || incomingFirstRealTitle;

  const existingTitle =
    existing.title && !isGenericDisplayTitle(existing.title, sourceHost)
      ? existing.title.trim()
      : undefined;
  const title = existingTitle || existingOrig || incomingFirstRealTitle || '';

  const existingTabTitle =
    existing.tabTitle && !isGenericDisplayTitle(existing.tabTitle, sourceHost)
      ? existing.tabTitle.trim()
      : '';
  const tabTitle = existingTabTitle || incoming.tabTitle || title || '';

  // customTitle must NEVER be overwritten or cleared by a sync; only Edit or Reset may change it
  const customTitle = isUserTitleEdit
    ? incoming.customTitle
    : existing.customTitle;

  return {
    ...existing,
    id: existing.id,
    sessionId: existing.sessionId || incoming.sessionId,
    title,
    originalTitle,
    customTitle,
    tabTitle,
    sourceUrl,
    sourceHost,
    createdAt: existing.createdAt,
    source: existing.source,
    transcript: incoming.transcript,
    status: incoming.status,
    recordedRanges: incoming.recordedRanges,
    gaps: incoming.gaps,
    recordingEvents: incoming.recordingEvents,
    pendingChunks: incoming.pendingChunks,
    errorKind: incoming.errorKind,
    durationSeconds: incoming.durationSeconds,
    wordCount: incomingWordCount,
    lastRecordedTime: incoming.lastRecordedTime,
    continueFromSec: incoming.continueFromSec,
    chunksCount: incoming.chunksCount,
    language: incoming.language,
    provider: incoming.provider,
  };
}

export async function saveTranscript(
  record: SavedTranscriptRecord,
  options?: SaveTranscriptOptions,
): Promise<SavedTranscriptRecord[]> {
  const clean = normalizeRecord(record);
  if (!clean) return getAllTranscripts();
  return saveManyTranscripts([clean], options);
}

export async function saveManyTranscripts(
  records: unknown[],
  options?: SaveTranscriptOptions,
): Promise<SavedTranscriptRecord[]> {
  const normalized = records
    .map(normalizeRecord)
    .filter((r): r is SavedTranscriptRecord => r !== null);
  if (!normalized.length) return getAllTranscripts();

  const existingAll = await getAllTranscripts();
  const byId = new Map<string, SavedTranscriptRecord>();
  const idBySessionId = new Map<string, string>();
  for (const row of existingAll) {
    byId.set(row.id, row);
    if (row.sessionId && row.sessionId.trim()) {
      idBySessionId.set(row.sessionId.trim(), row.id);
    }
  }

  const savedBatch: SavedTranscriptRecord[] = [];
  for (const inc of normalized) {
    const sessionKey = inc.sessionId && inc.sessionId.trim() ? inc.sessionId.trim() : '';
    const existingById = byId.get(inc.id);
    const existingIdFromSession = sessionKey ? idBySessionId.get(sessionKey) : undefined;
    const existing = existingById || (existingIdFromSession ? byId.get(existingIdFromSession) : undefined);

    const merged = mergeTranscriptRecord(existing, inc, options);
    byId.set(merged.id, merged);
    if (merged.sessionId && merged.sessionId.trim()) {
      idBySessionId.set(merged.sessionId.trim(), merged.id);
    }
    savedBatch.push(merged);
  }

  const dedupedBatchMap = new Map<string, SavedTranscriptRecord>();
  for (const rec of savedBatch) {
    dedupedBatchMap.set(rec.id, rec);
  }
  const dedupedBatch = Array.from(dedupedBatchMap.values());
  const allSorted = sortNewestFirst(Array.from(byId.values()));

  writeLocalStorageRecords(allSorted);

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const rec of dedupedBatch) {
        store.put(rec);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error || new Error('Failed to save transcript.'));
      };
    });
  } catch {
    // localStorage copy still persisted
  }

  if (options?.emitEvent !== false) {
    notifyTranscriptsUpdated(dedupedBatch[0]?.id, allSorted);
  }

  return allSorted;
}

export function deriveHostFromUrl(rawUrl?: string): string | undefined {
  const s = String(rawUrl || '').trim();
  if (!s) return undefined;
  try {
    if (/^https?:\/\//i.test(s)) {
      return new URL(s).hostname.replace(/^www\./i, '');
    }
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(s)) {
      return s.split('/')[0].replace(/^www\./i, '');
    }
  } catch {
    // ignore malformed URL
  }
  return undefined;
}

function getHostBrand(sourceHost?: string): string {
  const host = String(sourceHost || '').toLowerCase().replace(/^www\./, '');
  if (!host) return '';
  const parts = host.split('.').filter(Boolean);
  if (!parts.length) return '';
  if (parts.length >= 3 && ['co', 'com', 'org', 'ac', 'edu', 'in'].includes(parts[parts.length - 2])) {
    return parts[parts.length - 3];
  }
  return parts.length >= 2 ? parts[parts.length - 2] : parts[0];
}

export function isGenericDisplayTitle(raw?: string, sourceHost?: string): boolean {
  const t = String(raw || '').trim();
  if (!t || t.length < 2) return true;
  const lower = t.toLowerCase();
  const genericExact = new Set([
    'online class',
    'online class transcript',
    'untitled',
    'untitled class',
    'recorded lecture',
    'home',
    'dashboard',
    'course',
    'courses',
    'lesson',
    'lecture',
    'player',
    'video',
    'watch',
    'live',
    'class',
    'youtube',
    'udemy',
    'coursera',
    'unacademy',
    'physics wallah',
    'pw',
    'accio',
    'acciojob',
    'vimeo',
    'zoom',
    'google meet',
    'google drive',
    'microsoft teams',
    'khan academy',
    'edx',
    'loom',
    'classplus',
    'teachmint',
    'graphy',
  ]);
  if (genericExact.has(lower)) return true;
  const host = String(sourceHost || '').toLowerCase().replace(/^www\./, '');
  if (host && lower === host) return true;
  const brand = getHostBrand(host);
  const compactLower = lower.replace(/[^a-z0-9]/g, '');
  if (brand && brand.length >= 3 && compactLower === brand.replace(/[^a-z0-9]/g, '')) return true;
  return false;
}

export function getDisplayTitle(
  record: SavedTranscriptRecord,
  untitledFallback = 'Untitled class',
): string {
  if (record.customTitle && record.customTitle.trim()) {
    return record.customTitle.trim();
  }
  const host = record.sourceHost || deriveHostFromUrl(record.sourceUrl);
  for (const candidate of [record.originalTitle, record.title, record.tabTitle]) {
    if (candidate && candidate.trim() && !isGenericDisplayTitle(candidate, host)) {
      return candidate.trim();
    }
  }
  return untitledFallback;
}

export function getRecordSourceHost(record: SavedTranscriptRecord): string {
  return record.sourceHost || deriveHostFromUrl(record.sourceUrl) || '';
}

export async function renameTranscript(
  id: string,
  customTitle: string | null,
): Promise<SavedTranscriptRecord | null> {
  const all = await getAllTranscripts();
  const existing = all.find((r) => r.id === id);
  if (!existing) return null;

  const host = existing.sourceHost || deriveHostFromUrl(existing.sourceUrl);
  const existingOrig =
    existing.originalTitle && !isGenericDisplayTitle(existing.originalTitle, host)
      ? existing.originalTitle.trim()
      : existing.title && !isGenericDisplayTitle(existing.title, host)
        ? existing.title.trim()
        : undefined;

  const trimmed = customTitle ? customTitle.trim() : '';
  const updated: SavedTranscriptRecord = {
    ...existing,
    originalTitle: existingOrig,
    customTitle: trimmed ? trimmed : undefined,
  };
  await saveTranscript(updated, { isUserTitleEdit: true });
  return updated;
}

export async function deleteTranscript(id: string): Promise<void> {
  const remainingLocal = readLocalStorageRecords().filter((r) => r.id !== id);
  writeLocalStorageRecords(remainingLocal);

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error || new Error('Failed to delete transcript.'));
      };
    });
  } catch {
    // localStorage copy already updated
  }
}

export function parseTimestampToSeconds(ts: string): number {
  const clean = ts.replace(/[\[\]]/g, '').trim();
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

export function formatSecondsClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
  }
  return [mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

function isStandaloneSpeakerLine(line: string): boolean {
  return /^(?:\*\*)?(?:speaker(?:\s*\d+)?|instructor|teacher|lecturer|host|narrator|presenter|tutor)(?:\*\*)?\s*[:\-]?$/i.test(
    line.trim(),
  );
}

function stripSpeakerPrefix(text: string): string {
  const trimmed = text.trim();
  if (/^\[CHUNK FAILED - RETRY AVAILABLE\]$/i.test(trimmed)) {
    return '[CHUNK FAILED - RETRY AVAILABLE]';
  }
  if (isStandaloneSpeakerLine(trimmed)) return '';
  return trimmed
    .replace(
      /^(?:\*\*)?(?:speaker(?:\s*\d+)?|instructor|teacher|lecturer|host|narrator|presenter|tutor)(?:\*\*)?\s*[:\-]\s*/i,
      '',
    )
    .trim();
}

function fixSplitNumbers(text: string): string {
  return text.replace(/\b(\d)\s+(\d{3})\b/g, '$1$2');
}

export function isNotRecordedMarkerLine(line: string): boolean {
  return /^(?:\[\d{1,2}:\d{2}(?::\d{2})?\]\s*)?\[NOT RECORDED\b/i.test(
    String(line || '').trim(),
  );
}

export function stripNotRecordedMarkers(transcript: string): string {
  return String(transcript || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((line) => !isNotRecordedMarkerLine(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function parseTranscriptBlocks(rawTranscript: string): TranscriptBlock[] {
  const normalized = String(rawTranscript || '')
    .replace(/\r\n/g, '\n')
    .trim();
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const blocks: TranscriptBlock[] = [];
  const tsPattern = /^\[(\d{1,2}:\d{2}(?::\d{2})?)\]\s*(.*)$/;
  let current: TranscriptBlock | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (isStandaloneSpeakerLine(line)) continue;

    const match = line.match(tsPattern);
    if (match) {
      if (current && current.text.trim()) {
        blocks.push(current);
      }
      const timestamp = match[1];
      const rawRest = match[2].trim();
      const isMarker = isNotRecordedMarkerLine(rawRest);

      if (isMarker) {
        blocks.push({
          id: `blk-${blocks.length}-${timestamp}-nr`,
          timestamp,
          seconds: parseTimestampToSeconds(timestamp),
          speaker: '',
          text: rawRest,
          isNotRecordedMarker: true,
        });
        current = null;
        continue;
      }

      const rest = fixSplitNumbers(stripSpeakerPrefix(rawRest));

      current = {
        id: `blk-${blocks.length}-${timestamp}`,
        timestamp,
        seconds: parseTimestampToSeconds(timestamp),
        speaker: '',
        text: rest,
        isNotRecordedMarker: false,
      };
    } else if (isNotRecordedMarkerLine(line)) {
      if (current && current.text.trim()) {
        blocks.push(current);
        current = null;
      }
      blocks.push({
        id: `blk-${blocks.length}-00:00:00-nr`,
        timestamp: '00:00:00',
        seconds: 0,
        speaker: '',
        text: line,
        isNotRecordedMarker: true,
      });
    } else if (current) {
      const cleaned = fixSplitNumbers(stripSpeakerPrefix(line));
      if (cleaned) {
        current.text = current.text
          ? `${current.text} ${cleaned}`.replace(/\s{2,}/g, ' ').trim()
          : cleaned;
      }
    } else {
      const cleaned = fixSplitNumbers(stripSpeakerPrefix(line));
      if (cleaned) {
        current = {
          id: `blk-${blocks.length}-00:00`,
          timestamp: '00:00',
          seconds: 0,
          speaker: '',
          text: cleaned,
          isNotRecordedMarker: false,
        };
      }
    }
  }

  if (current && current.text.trim()) {
    blocks.push(current);
  }

  return blocks;
}

export function formatTranscriptPlainText(
  record: SavedTranscriptRecord,
  includeNotRecorded = true,
): string {
  const body = includeNotRecorded
    ? record.transcript.trim()
    : stripNotRecordedMarkers(record.transcript);
  const host = getRecordSourceHost(record);
  const headerLines = [
    getDisplayTitle(record),
    ...(host ? [`Source: ${host}`] : []),
    `Date: ${new Date(record.createdAt).toLocaleString()}`,
    `Duration: ${formatSecondsClock(record.durationSeconds)}`,
    '------------------------------------------------------------',
    '',
  ];
  return `${headerLines.join('\n')}${body}\n`;
}

export function countTranscriptWords(transcript: string): number {
  const cleaned = transcript.replace(/\[\d{1,2}:\d{2}(?::\d{2})?\]/g, ' ').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}
