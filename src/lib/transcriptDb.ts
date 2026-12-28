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
  title: string;
  tabTitle: string;
  createdAt: string;
  durationSeconds: number;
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

  return {
    id,
    title:
      typeof item.title === 'string' && item.title.trim()
        ? item.title.trim()
        : typeof item.tabTitle === 'string' && item.tabTitle.trim()
          ? item.tabTitle.trim()
          : 'Online Class Transcript',
    tabTitle: typeof item.tabTitle === 'string' ? item.tabTitle : '',
    createdAt:
      typeof item.createdAt === 'string' && item.createdAt
        ? item.createdAt
        : new Date().toISOString(),
    durationSeconds:
      typeof item.durationSeconds === 'number' && Number.isFinite(item.durationSeconds)
        ? Math.max(0, Math.round(item.durationSeconds))
        : 0,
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
    byId.set(row.id, row);
  }

  return sortNewestFirst(Array.from(byId.values()));
}

export async function saveTranscript(record: SavedTranscriptRecord): Promise<void> {
  const clean = normalizeRecord(record);
  if (!clean) return;
  await saveManyTranscripts([clean]);
}

export async function saveManyTranscripts(records: unknown[]): Promise<void> {
  const normalized = records
    .map(normalizeRecord)
    .filter((r): r is SavedTranscriptRecord => r !== null);
  if (!normalized.length) return;

  const existingLocal = readLocalStorageRecords();
  const incomingIds = new Set(normalized.map((r) => r.id));
  const mergedLocal = [
    ...normalized,
    ...existingLocal.filter((r) => !incomingIds.has(r.id)),
  ];
  writeLocalStorageRecords(mergedLocal);

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const rec of normalized) {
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
  const header = [
    record.title || record.tabTitle || 'Lecture Transcript',
    `Date: ${new Date(record.createdAt).toLocaleString()}`,
    `Duration: ${formatSecondsClock(record.durationSeconds)}`,
    '------------------------------------------------------------',
    '',
  ].join('\n');
  return `${header}${body}\n`;
}

export function countTranscriptWords(transcript: string): number {
  const cleaned = transcript.replace(/\[\d{1,2}:\d{2}(?::\d{2})?\]/g, ' ').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}
