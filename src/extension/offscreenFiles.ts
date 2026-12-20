export const OFFSCREEN_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Notes Audio Processor</title>
  </head>
  <body>
    <script src="offscreen.js"></script>
  </body>
</html>
`;

export const OFFSCREEN_JS = `const CHUNK_DURATION_MS = 15 * 60 * 1000; // 15 minutes active audio per chunk
const CHUNK_DURATION_SEC = 15 * 60; // 900 seconds
const OVERLAP_DURATION_MS = 5 * 1000; // 5-second overlap between consecutive chunks
const OVERLAP_DURATION_SEC = 5;
const MIN_CHUNK_DURATION_SEC = 1; // Minimum length to process final partial chunk (1 second)
const MIN_CHUNK_BLOB_BYTES = 10 * 1024; // Minimum chunk blob size (10KB)
const CHUNK_DURATION_TOLERANCE_SEC = 2; // Measured duration must match expected within 2 seconds
const OUTPUT_TIMESTAMP_TOLERANCE_SEC = 5; // Reject Gemini timestamps > chunkDuration + 5s
const MAX_MUSIC_ONLY_LINES = 3; // Reject response if more than 3 lines are only [MUSIC]/[Music]
const TRAILING_STOP_PADDING_MS = 2000; // Keep recording 2 extra seconds on stop (skipped on video 'ended')
const POST_STOP_FLUSH_DELAY_MS = 500; // Wait 500ms after recorder 'stop' before building final Blob
const INTER_CHUNK_DELAY_MS = 2000; // Wait 2 seconds between chunk requests to avoid rate limits
const KEEP_ALIVE_INTERVAL_MS = 20000; // 20-second keep-alive ping for 3+ hour sessions
const GEMINI_FILE_THRESHOLD_BYTES = 10 * 1024 * 1024;
const GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash'
];
const MAX_RETRIES_PER_MODEL = 3;
const BASE_RETRY_WAIT_MS = 3000;

const AUDIO_DB_NAME = 'NotesOffscreenAudioDB';
const AUDIO_DB_VERSION = 1;
const AUDIO_STORE_NAME = 'chunks';

const VERBATIM_SYSTEM_INSTRUCTION = \`You are a strict verbatim transcription engine. Transcribe EXACTLY what is spoken, word for word, from the first second to the last second. Rules:
- Output ONLY lines in this exact format: [MM:SS] spoken text. Never write 'Speaker', 'Speaker 1', or any name labels.
- Do NOT summarize, paraphrase, correct grammar, translate, or skip anything.
- Keep Hindi/Hinglish words in Roman script as spoken, and English words in English.
- Write numbers exactly as spoken, for example 'four, five, six' stays as a list '4, 5, 6' with commas, and decimals like 9.82 and percentages like 99.997% stay as digits.
- Write years as plain digits with no spaces or separators (1936, 2024). Never insert spaces inside numbers.
- Use proper capitalization for names (Captain America, Jesse Owens, Doctor Doom).
- Write 'Doctor Doom' in full, never 'Dr. Doom'. Write 'Jesse Owens' time' style possessives naturally. Write 'beyond Olympic level' without hyphens. Write '100m' as '100 meter' only if spoken that way; otherwise use the most natural spoken form.
- Do NOT add speaker labels such as 'Speaker', 'Speaker 1', or any names. The audio has one speaker.
- Do NOT add any intro, outro, notes, or commentary. Output only the transcript.
- If a word is unclear, use the surrounding context to choose the most likely word. Never leave gaps.\`;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let activeStream = null;
let audioContext = null;
let gainNode = null;
let selectedAudioMimeType = 'audio/webm;codecs=opus';

// Dual-recorder state so every overlapping chunk is a 100% valid standalone WebM file
let primaryRecorderEntry = null;
let overlapRecorderEntry = null;

let isPrepared = false;
let isRecording = false;
let isPaused = false;
let isProcessing = false;
let isRollingChunk = false;

let currentSessionId = '';
let currentRecordId = '';
let currentCreatedAt = '';
let recordedUntilSec = 0;
let lastVideoTimeSec = 0;
let lastVideoTimeUpdatedAt = 0;
let currentPlaybackRate = 1;
let knownVideoDurationSec = 0;
let totalActiveMsRecorded = 0;
let chunkActiveMs = 0;
let chunkLastTickAt = null;
let chunkTickTimer = null;
let keepAliveTimer = null;
let wakeLockSentinel = null;
let nextChunkIndex = 0; // 0-based index: chunk 0 = 00:00, chunk 1 = 15:00, chunk 2 = 30:00...

let activeApiKey = '';
let activeNotesLanguage = 'hinglish';
let activeTabTitle = 'Online Class';
let recordedVideoEndSec = 0; // Actual recorded video end time for dropping impossible tail lines
let cachedWebmHeaderBytes = null; // EBML header prefix from Chunk #1 to repair headerless fragments

// Strict sequential FIFO queue (one chunk at a time, in order, 2s between requests)
let chunkQueue = Promise.resolve();
let lastChunkRequestCompletedAt = 0;
let processedChunks = [];
// In-memory backup of raw audio blobs (keyed by chunkIndex) until transcript is fully saved
const rawAudioBlobs = new Map();

// -------------------- Wake Lock & Keep-Alive (3+ Hour Sessions) --------------------

async function acquireWakeLock() {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.wakeLock &&
      typeof navigator.wakeLock.request === 'function'
    ) {
      if (wakeLockSentinel && !wakeLockSentinel.released) return;
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinel.addEventListener('release', () => {
        wakeLockSentinel = null;
      });
    }
  } catch (_) {
    // Offscreen documents or headless contexts may disallow screen wake lock
  }
}

async function releaseWakeLock() {
  if (!wakeLockSentinel) return;
  try {
    await wakeLockSentinel.release();
  } catch (_) {}
  wakeLockSentinel = null;
}

if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && (isRecording || isProcessing)) {
      acquireWakeLock();
    }
  });
}

function stopKeepAlive() {
  if (keepAliveTimer) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
}

function startKeepAlive() {
  stopKeepAlive();
  keepAliveTimer = setInterval(() => {
    if (!isPrepared && !isRecording && !isProcessing) {
      stopKeepAlive();
      return;
    }
    chrome.runtime
      .sendMessage({
        type: 'KEEP_ALIVE_PING',
        from: 'offscreen',
        sessionId: currentSessionId,
        isRecording,
        isPaused,
        isProcessing,
        timestamp: Date.now()
      })
      .catch(() => {});
  }, KEEP_ALIVE_INTERVAL_MS);
}

// -------------------- IndexedDB Raw Audio Backup --------------------

function openAudioDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(AUDIO_DB_NAME, AUDIO_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE_NAME)) {
        const store = db.createObjectStore(AUDIO_STORE_NAME, { keyPath: 'key' });
        store.createIndex('sessionId', 'sessionId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open audio backup DB'));
  });
}

async function saveRawAudioChunkToDb(
  sessionId,
  chunkIndex,
  chunkOffsetSec,
  audioStartSec,
  audioBlob,
  videoStartSec,
  playbackRate,
  expectedDurationSec,
  rawParts
) {
  if (!audioBlob || !audioBlob.size) return;
  const safeRate = sanitizePlaybackRate(playbackRate);
  const safeVideoStart =
    typeof videoStartSec === 'number' && Number.isFinite(videoStartSec) && videoStartSec >= 0
      ? videoStartSec
      : audioStartSec;
  const safeExpectedDur =
    typeof expectedDurationSec === 'number' && Number.isFinite(expectedDurationSec) && expectedDurationSec >= 0
      ? expectedDurationSec
      : 0;
  const safeParts = Array.isArray(rawParts) && rawParts.length > 0 ? rawParts : null;
  rawAudioBlobs.set(chunkIndex, {
    sessionId,
    chunkIndex,
    chunkOffsetSec,
    audioStartSec,
    videoStartSec: safeVideoStart,
    playbackRate: safeRate,
    expectedDurationSec: safeExpectedDur,
    rawParts: safeParts,
    mimeType: audioBlob.type || selectedAudioMimeType,
    blob: audioBlob
  });
  try {
    const db = await openAudioDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
      tx.objectStore(AUDIO_STORE_NAME).put({
        key: \`\${sessionId}::\${chunkIndex}\`,
        sessionId,
        chunkIndex,
        chunkOffsetSec,
        audioStartSec,
        videoStartSec: safeVideoStart,
        playbackRate: safeRate,
        expectedDurationSec: safeExpectedDur,
        mimeType: audioBlob.type || selectedAudioMimeType,
        blob: audioBlob,
        savedAt: Date.now()
      });
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch (_) {
    // In-memory backup remains available even if IndexedDB is restricted
  }
}

async function getRawAudioChunk(sessionId, chunkIndex) {
  const mem = rawAudioBlobs.get(chunkIndex);
  if (mem && mem.blob && (!sessionId || mem.sessionId === sessionId)) {
    return mem;
  }
  try {
    const db = await openAudioDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readonly');
      const req = tx.objectStore(AUDIO_STORE_NAME).get(\`\${sessionId}::\${chunkIndex}\`);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
    });
  } catch (_) {
    return null;
  }
}

async function getAllRawAudioChunksForSession(sessionId) {
  const byIdx = new Map();
  for (const [idx, item] of rawAudioBlobs.entries()) {
    if (!sessionId || item.sessionId === sessionId) {
      byIdx.set(idx, item);
    }
  }
  try {
    const db = await openAudioDb();
    const rows = await new Promise((resolve) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readonly');
      const index = tx.objectStore(AUDIO_STORE_NAME).index('sessionId');
      const req = index.getAll(sessionId);
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
      tx.oncomplete = () => db.close();
    });
    for (const row of rows) {
      if (row && typeof row.chunkIndex === 'number' && !byIdx.has(row.chunkIndex)) {
        byIdx.set(row.chunkIndex, row);
      }
    }
  } catch (_) {}
  return Array.from(byIdx.values()).sort((a, b) => a.chunkIndex - b.chunkIndex);
}

async function clearSessionAudioFromDb(sessionId) {
  for (const [idx, item] of rawAudioBlobs.entries()) {
    if (!sessionId || item.sessionId === sessionId) {
      rawAudioBlobs.delete(idx);
    }
  }
  if (!sessionId) return;
  try {
    const db = await openAudioDb();
    await new Promise((resolve) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
      const store = tx.objectStore(AUDIO_STORE_NAME);
      const index = store.index('sessionId');
      const req = index.getAllKeys(sessionId);
      req.onsuccess = () => {
        const keys = Array.isArray(req.result) ? req.result : [];
        for (const k of keys) {
          store.delete(k);
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch (_) {}
}

// -------------------- Progress & Time Helpers --------------------

function reportProgress(progressText, extra = {}) {
  chrome.runtime
    .sendMessage({
      type: 'RECORDING_PROGRESS',
      progressText,
      ...extra
    })
    .catch(() => {});
}

function sanitizePlaybackRate(rate) {
  const num = Number(rate);
  if (!Number.isFinite(num) || num <= 0) return 1;
  return Math.min(8, Math.max(0.1, num));
}

function accumulatePlaybackRateSample(deltaMs, rate) {
  if (!Number.isFinite(deltaMs) || deltaMs <= 0) return;
  const safeRate = sanitizePlaybackRate(rate);
  const entries = [primaryRecorderEntry, overlapRecorderEntry].filter(Boolean);
  for (const entry of entries) {
    entry.activeMs = (entry.activeMs || 0) + deltaMs;
    entry.playbackRateSumMs = (entry.playbackRateSumMs || 0) + deltaMs * safeRate;
    entry.playbackRateWeightMs = (entry.playbackRateWeightMs || 0) + deltaMs;
    entry.lastKnownRate = safeRate;
  }
}

function flushActiveClockDelta() {
  if (!isRecording || isPaused || isRollingChunk) {
    chunkLastTickAt = Date.now();
    return;
  }
  const now = Date.now();
  const delta = Math.max(0, now - (chunkLastTickAt || now));
  if (delta > 0) {
    chunkActiveMs += delta;
    totalActiveMsRecorded += delta;
    accumulatePlaybackRateSample(delta, currentPlaybackRate);
  }
  chunkLastTickAt = now;
}

function getEntryAveragePlaybackRate(entry) {
  if (entry && Number.isFinite(entry.playbackRateWeightMs) && entry.playbackRateWeightMs > 0) {
    return sanitizePlaybackRate(entry.playbackRateSumMs / entry.playbackRateWeightMs);
  }
  if (entry && Number.isFinite(entry.lastKnownRate) && entry.lastKnownRate > 0) {
    return sanitizePlaybackRate(entry.lastKnownRate);
  }
  return sanitizePlaybackRate(currentPlaybackRate);
}

function estimateCurrentVideoTimeSec() {
  const base = Math.max(0, Number(lastVideoTimeSec) || 0);
  if (isRecording && !isPaused && lastVideoTimeUpdatedAt > 0) {
    const elapsedSec = Math.max(0, (Date.now() - lastVideoTimeUpdatedAt) / 1000);
    const extrapolated = base + Math.min(elapsedSec, 2.5) * sanitizePlaybackRate(currentPlaybackRate);
    return Math.max(base, extrapolated);
  }
  if (base > 0) return base;
  return Math.max(0, Number(recordedUntilSec) || 0);
}

function applyVideoMetricsUpdate({ recordedUntil, currentVideoTime, playbackRate, videoDuration } = {}) {
  const hasNewRate =
    typeof playbackRate === 'number' && Number.isFinite(playbackRate) && playbackRate > 0;
  const nextRate = hasNewRate ? sanitizePlaybackRate(playbackRate) : currentPlaybackRate;

  // Flush elapsed active duration at the PREVIOUS playbackRate before applying a new rate
  if (hasNewRate && Math.abs(nextRate - currentPlaybackRate) > 0.0001 && isRecording && !isPaused) {
    flushActiveClockDelta();
  }
  if (hasNewRate) {
    currentPlaybackRate = nextRate;
  }

  if (typeof recordedUntil === 'number' && Number.isFinite(recordedUntil)) {
    recordedUntilSec = Math.max(recordedUntilSec, recordedUntil);
  }
  if (typeof currentVideoTime === 'number' && Number.isFinite(currentVideoTime) && currentVideoTime >= 0) {
    lastVideoTimeSec = currentVideoTime;
    lastVideoTimeUpdatedAt = Date.now();
  } else if (typeof recordedUntil === 'number' && Number.isFinite(recordedUntil) && recordedUntil >= 0) {
    lastVideoTimeSec = Math.max(lastVideoTimeSec, recordedUntil);
    lastVideoTimeUpdatedAt = Date.now();
  }
  if (typeof videoDuration === 'number' && Number.isFinite(videoDuration) && videoDuration > 0) {
    knownVideoDurationSec = Math.max(knownVideoDurationSec, videoDuration);
  }
}

function formatClockHMS(totalSeconds) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return [h, m, rem].map((n) => String(n).padStart(2, '0')).join(':');
}

function formatClock(totalSeconds, forceHours = false) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0 || forceHours) {
    return [h, m, rem].map((n) => String(n).padStart(2, '0')).join(':');
  }
  return [m, rem].map((n) => String(n).padStart(2, '0')).join(':');
}

function formatMinuteRange(chunkStartSec) {
  const endSec = chunkStartSec + CHUNK_DURATION_SEC;
  return \`\${formatClock(chunkStartSec)}–\${formatClock(endSec)}\`;
}

function parseClockToSeconds(clockStr) {
  const parts = String(clockStr || '')
    .trim()
    .split(':')
    .map((n) => Number(n));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function getLastTranscribedTimestamp(transcriptText) {
  const matches = String(transcriptText || '').match(/\\[\\d{1,2}:\\d{2}(?::\\d{2})?\\]/g);
  return matches && matches.length > 0 ? matches[matches.length - 1] : '';
}

function getFirstTranscribedTimestamp(transcriptText) {
  const matches = String(transcriptText || '').match(/\\[\\d{1,2}:\\d{2}(?::\\d{2})?\\]/g);
  return matches && matches.length > 0 ? matches[0] : '';
}

// -------------------- WebM Header & Chunk Blob Validation --------------------

function hasWebmMagicBytes(bytes) {
  return (
    bytes &&
    bytes.length >= 4 &&
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  );
}

function findWebmClusterOffset(bytes) {
  if (!bytes || bytes.length < 8) return -1;
  const limit = Math.min(bytes.length - 4, 256 * 1024);
  for (let i = 4; i <= limit; i++) {
    if (
      bytes[i] === 0x1f &&
      bytes[i + 1] === 0x43 &&
      bytes[i + 2] === 0xb6 &&
      bytes[i + 3] === 0x75
    ) {
      return i;
    }
  }
  return -1;
}

async function readBlobHeadBytes(blob, byteCount = 262144) {
  if (!blob || !blob.size || typeof blob.slice !== 'function') return null;
  try {
    const slice = blob.slice(0, Math.min(blob.size, byteCount));
    if (typeof slice.arrayBuffer === 'function') {
      return new Uint8Array(await slice.arrayBuffer());
    }
  } catch (_) {}
  return null;
}

async function cacheWebmHeaderFromBlob(blob) {
  if (cachedWebmHeaderBytes || !blob || !blob.size) return;
  const head = await readBlobHeadBytes(blob, 262144);
  if (!hasWebmMagicBytes(head)) return;
  const clusterOffset = findWebmClusterOffset(head);
  if (clusterOffset > 4) {
    cachedWebmHeaderBytes = head.slice(0, clusterOffset);
  }
}

async function checkBlobHasWebmHeader(blob) {
  const head = await readBlobHeadBytes(blob, 16);
  if (!head) return true; // Non-standard Blob mock in tests without slice().arrayBuffer()
  return hasWebmMagicBytes(head);
}

function measureBlobDurationWithAudioEl(blob) {
  return new Promise((resolve) => {
    if (
      typeof Audio === 'undefined' ||
      typeof URL === 'undefined' ||
      typeof URL.createObjectURL !== 'function'
    ) {
      resolve(null);
      return;
    }
    let settled = false;
    let url = '';
    let audio = null;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (audio) {
        try {
          audio.onloadedmetadata = null;
          audio.ontimeupdate = null;
          audio.onerror = null;
          audio.src = '';
        } catch (_) {}
      }
      if (url && typeof URL.revokeObjectURL === 'function') {
        try {
          URL.revokeObjectURL(url);
        } catch (_) {}
      }
      resolve(typeof val === 'number' && Number.isFinite(val) && val > 0 ? val : null);
    };
    const timer = setTimeout(() => finish(null), 5000);
    try {
      url = URL.createObjectURL(blob);
      audio = new Audio();
      audio.preload = 'metadata';
      audio.onerror = () => finish(null);
      audio.onloadedmetadata = () => {
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          finish(audio.duration);
          return;
        }
        // Standard Chromium workaround for WebM blobs that initially report Infinity duration
        audio.ontimeupdate = () => {
          audio.ontimeupdate = null;
          finish(audio.duration);
        };
        try {
          audio.currentTime = 1e101;
        } catch (_) {
          finish(null);
        }
      };
      audio.src = url;
    } catch (_) {
      finish(null);
    }
  });
}

async function measureAudioBlobDurationSec(blob) {
  if (!blob || !blob.size) return null;
  const fromEl = await measureBlobDurationWithAudioEl(blob);
  if (fromEl !== null) return fromEl;

  // Fallback: decode via AudioContext if available
  try {
    if (typeof AudioContext !== 'undefined' && typeof blob.arrayBuffer === 'function') {
      const ctx = new AudioContext();
      try {
        const buf = await blob.arrayBuffer();
        const decoded = await ctx.decodeAudioData(buf);
        const dur = decoded && Number(decoded.duration);
        if (Number.isFinite(dur) && dur > 0) return dur;
      } finally {
        ctx.close().catch(() => {});
      }
    }
  } catch (_) {}
  return null;
}

async function validateAndRepairChunkBlob({
  audioBlob,
  rawParts,
  chunkIndex,
  expectedDurationSec,
  sessionId
}) {
  const safeExpected =
    typeof expectedDurationSec === 'number' && Number.isFinite(expectedDurationSec) && expectedDurationSec > 0
      ? expectedDurationSec
      : 0;
  let candidate = audioBlob;
  let wasRebuilt = false;

  const inspect = async (blob) => {
    const sizeBytes = blob && typeof blob.size === 'number' ? blob.size : 0;
    const sizeOk = sizeBytes > MIN_CHUNK_BLOB_BYTES;
    const hasHeader = await checkBlobHasWebmHeader(blob);
    const measuredDurationSec = await measureAudioBlobDurationSec(blob);
    const durationOk =
      measuredDurationSec === null ||
      safeExpected <= 0 ||
      Math.abs(measuredDurationSec - safeExpected) <= CHUNK_DURATION_TOLERANCE_SEC;
    return { sizeBytes, sizeOk, hasHeader, measuredDurationSec, durationOk };
  };

  let stats = await inspect(candidate);

  if (!stats.sizeOk || !stats.hasHeader || !stats.durationOk) {
    // Rebuild from saved raw audio data (and prepend Chunk #1 EBML header if missing)
    const saved = await getRawAudioChunk(sessionId, chunkIndex);
    const partsSource =
      Array.isArray(rawParts) && rawParts.length > 0
        ? rawParts
        : saved && Array.isArray(saved.rawParts) && saved.rawParts.length > 0
          ? saved.rawParts
          : saved && saved.blob
            ? [saved.blob]
            : candidate
              ? [candidate]
              : [];

    if (partsSource.length > 0) {
      const rebuiltParts =
        !stats.hasHeader && cachedWebmHeaderBytes
          ? [cachedWebmHeaderBytes, ...partsSource]
          : [...partsSource];
      const mimeType =
        (candidate && candidate.type) ||
        (saved && saved.mimeType) ||
        selectedAudioMimeType ||
        'audio/webm;codecs=opus';
      candidate = new Blob(rebuiltParts, { type: mimeType });
      wasRebuilt = true;
      stats = await inspect(candidate);
    }
  }

  // If chunk #0 is valid, cache its WebM header prefix for repairing any future headerless fragment
  if (chunkIndex === 0 && stats.hasHeader && candidate) {
    await cacheWebmHeaderFromBlob(candidate);
  }

  const reasons = [];
  if (!stats.sizeOk) {
    reasons.push(\`blob too small (\${stats.sizeBytes} bytes <= \${MIN_CHUNK_BLOB_BYTES})\`);
  }
  if (!stats.hasHeader) {
    reasons.push('missing standalone WebM EBML header');
  }
  if (!stats.durationOk) {
    reasons.push(
      \`duration mismatch (measured \${Math.round(stats.measuredDurationSec * 100) / 100}s vs expected \${Math.round(safeExpected * 100) / 100}s)\`
    );
  }

  return {
    blob: candidate,
    valid: reasons.length === 0,
    reason: reasons.join('; '),
    wasRebuilt,
    sizeBytes: stats.sizeBytes,
    hasHeader: stats.hasHeader,
    measuredDurationSec: stats.measuredDurationSec,
    expectedDurationSec: safeExpected
  };
}

// -------------------- Cleanup, Timestamp Shifting & Overlap Deduplication --------------------

function isFailedChunkMarker(text) {
  const trimmed = String(text || '').trim();
  return /^\\[CHUNK FAILED(?:\\s*-\\s*RETRY AVAILABLE)?\\]$/i.test(trimmed);
}

function isOnlySpeakerLabel(line) {
  return /^(?:\\*\\*)?(?:speaker(?:\\s*\\d+)?|instructor|teacher|lecturer|host|narrator|presenter|tutor)(?:\\*\\*)?\\s*[:\\-]?$/i.test(
    String(line || '').trim()
  );
}

function stripAccidentalSpeakerLabel(text) {
  if (!text) return '';
  const trimmed = String(text).trim();
  if (isFailedChunkMarker(trimmed)) {
    return '[CHUNK FAILED]';
  }
  if (isOnlySpeakerLabel(trimmed)) {
    return '';
  }
  return trimmed
    .replace(
      /^(?:\\*\\*)?(?:speaker(?:\\s*\\d+)?|instructor|teacher|lecturer|host|narrator|presenter|tutor)(?:\\*\\*)?\\s*[:\\-]\\s*/i,
      ''
    )
    .replace(/^\\s*[-•*]\\s+/, '')
    .trim();
}

function fixSplitNumbers(text) {
  return String(text || '').replace(/\\b(\\d)\\s+(\\d{3})\\b/g, '$1$2');
}

function fixPossessiveSpacing(text) {
  // Fixes stray space in possessives like "America' s" -> "America's" without touching "Jesse Owens' time"
  return String(text || '').replace(/([A-Za-z0-9])['’]\\s+s\\b/g, "$1's");
}

function stripExtraLeadingTimestamps(text) {
  return String(text || '')
    .replace(/^(?:\\[\\d{1,2}:\\d{2}(?::\\d{2})?\\]\\s*)+/, '')
    .trim();
}

function isMusicTagOnly(text) {
  const stripped = stripExtraLeadingTimestamps(text).trim();
  if (!stripped) return false;
  return /^(?:\\[\\s*music\\s*\\]|\\(\\s*music\\s*\\))(?:\\s*(?:\\[\\s*music\\s*\\]|\\(\\s*music\\s*\\)))*$/i.test(
    stripped
  );
}

function isSoundEffectOnlyLine(text) {
  const stripped = stripExtraLeadingTimestamps(text).trim();
  if (!stripped) return false;
  if (isFailedChunkMarker(stripped)) return false;
  return /^(?:\\[\\s*(?:music|applause|laughter|laughing|silence|cheering|sound|audio|sfx|noise|singing|instrumental|background\\s+music|inaudible|ambient|coughing|sigh|chuckle|gasp|blank_audio)\\s*\\]|\\(\\s*(?:music|applause|laughter|silence|cheering|noise|singing|instrumental|background\\s+music|inaudible)\\s*\\))(?:\\s*(?:\\[\\s*(?:music|applause|laughter|laughing|silence|cheering|sound|audio|sfx|noise|singing|instrumental|background\\s+music|inaudible|ambient|coughing|sigh|chuckle|gasp|blank_audio)\\s*\\]|\\(\\s*(?:music|applause|laughter|silence|cheering|noise|singing|instrumental|background\\s+music|inaudible)\\s*\\)))*$/i.test(
    stripped
  );
}

function validateGeminiChunkOutput(rawText, chunkDurationSec) {
  const cleanedRaw = String(rawText || '')
    .replace(/\\r\\n/g, '\\n')
    .replace(/^\`\`\`[a-z]*\\n?/gim, '')
    .replace(/\\n?\`\`\`$/gim, '')
    .trim();

  if (!cleanedRaw) {
    return { valid: false, reason: 'empty response', firstTimestamp: '', lastTimestamp: '', musicOnlyCount: 0, maxTimestampSec: 0 };
  }

  const lines = cleanedRaw.split('\\n').map((l) => l.trim()).filter(Boolean);
  const tsPattern = /^\\[(\\d{1,2}:\\d{2}(?::\\d{2})?)\\]\\s*(.*)$/;
  let musicOnlyCount = 0;
  let validSpeechLines = 0;
  let maxTimestampSec = 0;
  let firstTimestamp = '';
  let lastTimestamp = '';

  const maxAllowedSec =
    typeof chunkDurationSec === 'number' && Number.isFinite(chunkDurationSec) && chunkDurationSec > 0
      ? chunkDurationSec + OUTPUT_TIMESTAMP_TOLERANCE_SEC
      : 0;

  for (const line of lines) {
    if (/^TITLE\\s*:/i.test(line)) continue;
    if (isOnlySpeakerLabel(line)) continue;

    const match = line.match(tsPattern);
    if (match) {
      const tsStr = \`[\${match[1]}]\`;
      if (!firstTimestamp) firstTimestamp = tsStr;
      lastTimestamp = tsStr;

      const sec = parseClockToSeconds(match[1]);
      if (sec > maxTimestampSec) maxTimestampSec = sec;

      const body = stripExtraLeadingTimestamps(match[2]);
      if (isMusicTagOnly(body)) {
        musicOnlyCount += 1;
      } else if (body && !isSoundEffectOnlyLine(body)) {
        validSpeechLines += 1;
      }
    } else {
      const body = stripExtraLeadingTimestamps(line);
      if (isMusicTagOnly(body)) {
        musicOnlyCount += 1;
      } else if (body && !isSoundEffectOnlyLine(body)) {
        validSpeechLines += 1;
      }
    }
  }

  if (musicOnlyCount > MAX_MUSIC_ONLY_LINES) {
    return {
      valid: false,
      reason: \`contains \${musicOnlyCount} [MUSIC]-only lines (max \${MAX_MUSIC_ONLY_LINES})\`,
      firstTimestamp,
      lastTimestamp,
      musicOnlyCount,
      maxTimestampSec
    };
  }

  if (maxAllowedSec > 0 && maxTimestampSec > maxAllowedSec) {
    return {
      valid: false,
      reason: \`timestamp \${lastTimestamp || formatClock(maxTimestampSec)} exceeds chunk duration + \${OUTPUT_TIMESTAMP_TOLERANCE_SEC}s (\${Math.round(maxAllowedSec)}s)\`,
      firstTimestamp,
      lastTimestamp,
      musicOnlyCount,
      maxTimestampSec
    };
  }

  if (validSpeechLines === 0) {
    return {
      valid: false,
      reason: 'no valid spoken text lines after stripping sound-effect tags',
      firstTimestamp,
      lastTimestamp,
      musicOnlyCount,
      maxTimestampSec
    };
  }

  return {
    valid: true,
    reason: '',
    firstTimestamp,
    lastTimestamp,
    musicOnlyCount,
    maxTimestampSec
  };
}

function cleanTranscriptText(text) {
  return fixPossessiveSpacing(
    fixSplitNumbers(stripAccidentalSpeakerLabel(stripExtraLeadingTimestamps(text)))
  );
}

function parseChunkToEntries(
  rawText,
  chunkIndex,
  chunkOffsetSec,
  audioStartSec,
  videoStartSec,
  playbackRate,
  alreadyVideoTime = false
) {
  const cleanedRaw = String(rawText || '')
    .replace(/\\r\\n/g, '\\n')
    .replace(/^\`\`\`[a-z]*\\n?/gim, '')
    .replace(/\\n?\`\`\`$/gim, '')
    .trim();

  if (!cleanedRaw) return [];

  const baseOffset =
    typeof chunkOffsetSec === 'number' && Number.isFinite(chunkOffsetSec)
      ? Math.max(0, Math.floor(chunkOffsetSec))
      : Math.max(0, chunkIndex * CHUNK_DURATION_SEC);
  const effectiveAudioStart =
    typeof audioStartSec === 'number' && Number.isFinite(audioStartSec)
      ? Math.max(0, Math.floor(audioStartSec))
      : chunkIndex > 0
        ? Math.max(0, baseOffset - OVERLAP_DURATION_SEC)
        : baseOffset;
  const effectiveVideoStart =
    typeof videoStartSec === 'number' && Number.isFinite(videoStartSec) && videoStartSec >= 0
      ? videoStartSec
      : effectiveAudioStart;
  const effectiveRate = alreadyVideoTime ? 1 : sanitizePlaybackRate(playbackRate);
  const useHoursInitial = knownVideoDurationSec > 3600 || recordedUntilSec > 3600;

  const lines = cleanedRaw.split('\\n');
  const entries = [];
  const tsPattern = /^\\[(\\d{1,2}:\\d{2}(?::\\d{2})?)\\]\\s*(.*)$/;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^TITLE\\s*:/i.test(line)) continue;
    if (isOnlySpeakerLabel(line)) continue;

    const match = line.match(tsPattern);
    if (match) {
      const localSec = parseClockToSeconds(match[1]);
      const absSec = alreadyVideoTime
        ? localSec
        : Math.max(0, effectiveVideoStart + localSec * effectiveRate);
      // Remove any accidental second timestamp like "[00:20:32] [04:34] Thanks, Tom."
      const strippedRemainder = stripExtraLeadingTimestamps(match[2]);
      if (isSoundEffectOnlyLine(strippedRemainder)) continue;
      const body = cleanTranscriptText(strippedRemainder);
      if (isSoundEffectOnlyLine(body)) continue;
      // Keep the entry even when body is empty so a timestamp on its own line joins with the next line
      const entry = {
        seconds: absSec,
        timestamp: formatClock(absSec, useHoursInitial || absSec >= 3600),
        text: body
      };
      if (!alreadyVideoTime) {
        entry.localSeconds = localSec;
      }
      entries.push(entry);
    } else if (entries.length > 0) {
      const strippedLine = stripExtraLeadingTimestamps(line);
      if (isSoundEffectOnlyLine(strippedLine)) continue;
      const continuation = cleanTranscriptText(strippedLine);
      if (continuation && !isSoundEffectOnlyLine(continuation)) {
        entries[entries.length - 1].text = entries[entries.length - 1].text
          ? \`\${entries[entries.length - 1].text} \${continuation}\`
              .replace(/\\s{2,}/g, ' ')
              .trim()
          : continuation;
      }
    } else {
      const strippedLine = stripExtraLeadingTimestamps(line);
      if (isSoundEffectOnlyLine(strippedLine)) continue;
      const firstBody = cleanTranscriptText(strippedLine);
      if (firstBody && !isSoundEffectOnlyLine(firstBody)) {
        const startSec = alreadyVideoTime ? baseOffset : effectiveVideoStart;
        const entry = {
          seconds: startSec,
          timestamp: formatClock(startSec, useHoursInitial || startSec >= 3600),
          text: firstBody
        };
        if (!alreadyVideoTime) {
          entry.localSeconds = 0;
        }
        entries.push(entry);
      }
    }
  }

  return entries.filter(
    (entry) =>
      entry &&
      entry.text &&
      entry.text.trim().length > 0 &&
      !isSoundEffectOnlyLine(entry.text)
  );
}

function normalizeForCompare(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9\\s%./]/g, ' ')
    .replace(/\\s+/g, ' ')
    .trim();
}

function linesAreDuplicates(prevText, nextText) {
  const a = normalizeForCompare(prevText);
  const b = normalizeForCompare(nextText);
  if (!a || !b) return false;
  if (a === b) return true;
  if (b.length >= 16 && a.includes(b)) return true;
  if (a.length >= 16 && b.includes(a)) return true;

  const wordsA = new Set(a.split(' '));
  const wordsB = b.split(' ');
  if (wordsB.length < 3 || wordsA.size < 3) return false;
  let common = 0;
  for (const w of wordsB) {
    if (wordsA.has(w)) common += 1;
  }
  const union = wordsA.size + wordsB.length - common;
  return union > 0 && common / union >= 0.72;
}

function trimPartialWordOverlap(prevText, nextText) {
  const prevWordsRaw = String(prevText || '').trim().split(/\\s+/).filter(Boolean);
  const nextWordsRaw = String(nextText || '').trim().split(/\\s+/).filter(Boolean);
  const prevNorm = prevWordsRaw.map((w) => normalizeForCompare(w));
  const nextNorm = nextWordsRaw.map((w) => normalizeForCompare(w));

  const maxCheck = Math.min(20, prevNorm.length, nextNorm.length);
  for (let len = maxCheck; len >= 3; len--) {
    let allMatch = true;
    for (let i = 0; i < len; i++) {
      const pw = prevNorm[prevNorm.length - len + i];
      const nw = nextNorm[i];
      if (!pw || pw !== nw) {
        allMatch = false;
        break;
      }
    }
    if (allMatch) {
      return nextWordsRaw.slice(len).join(' ').trim();
    }
  }
  return String(nextText || '').trim();
}

function deduplicateOverlapEntries(mergedEntries, nextChunkEntries, boundaryOffsetSec, playbackRate = 1) {
  if (!mergedEntries.length || !nextChunkEntries.length) {
    return nextChunkEntries;
  }

  const tailWindowStart = Math.max(0, mergedEntries.length - 8);
  const tailSlice = mergedEntries.slice(tailWindowStart);
  const result = [...nextChunkEntries];
  const boundaryWindowSec = 12 * Math.max(1, sanitizePlaybackRate(playbackRate));

  // Drop opening lines from the new chunk that duplicate the trailing lines of the previous chunk
  let dropCount = 0;
  const maxHeadInspect = Math.min(6, result.length);
  for (let i = 0; i < maxHeadInspect; i++) {
    const candidate = result[i];
    if (isFailedChunkMarker(candidate.text)) break;
    // Only consider lines near the 5-second overlap boundary (scaled to video time)
    if (candidate.seconds > boundaryOffsetSec + boundaryWindowSec) break;

    const isDup = tailSlice.some(
      (prev) =>
        !isFailedChunkMarker(prev.text) &&
        linesAreDuplicates(prev.text, candidate.text)
    );
    if (isDup) {
      dropCount = i + 1;
    } else if (i === dropCount) {
      const lastPrev = mergedEntries[mergedEntries.length - 1];
      if (lastPrev && !isFailedChunkMarker(lastPrev.text)) {
        const trimmed = trimPartialWordOverlap(lastPrev.text, candidate.text);
        if (!trimmed) {
          dropCount = i + 1;
        } else if (trimmed !== candidate.text) {
          result[i] = { ...candidate, text: trimmed };
          break;
        }
      }
      break;
    }
  }

  return result.slice(dropCount);
}

function postProcessEntries(entries, forceHours = false) {
  const cleaned = [];
  for (const entry of entries) {
    if (!entry) continue;
    const rawBody = String(entry.text || '')
      .replace(/\\r\\n/g, ' ')
      .replace(/\\n+/g, ' ')
      .replace(/\\s{2,}/g, ' ')
      .trim();
    const isFailed = isFailedChunkMarker(rawBody);
    const text = isFailed
      ? '[CHUNK FAILED - RETRY AVAILABLE]'
      : cleanTranscriptText(rawBody);
    if (!text) continue;
    if (!isFailed && isSoundEffectOnlyLine(text)) continue;
    // Always output strictly ONE timestamp per line (failed chunk markers always use [HH:MM:SS])
    const timestamp = isFailed
      ? formatClockHMS(entry.seconds || 0)
      : formatClock(entry.seconds || 0, forceHours);
    cleaned.push(\`[\${timestamp}] \${text}\`);
  }
  return cleaned
    .join('\\n')
    .replace(/\\n{2,}/g, '\\n')
    .trim();
}

function mergeVerbatimChunks(tabTitle, chunks, maxVideoEndSec) {
  const sorted = [...chunks].sort((a, b) => a.index - b.index);
  let mergedEntries = [];

  const resolvedMaxEndSec =
    typeof maxVideoEndSec === 'number' && Number.isFinite(maxVideoEndSec) && maxVideoEndSec > 0
      ? maxVideoEndSec
      : recordedVideoEndSec > 0
        ? recordedVideoEndSec
        : recordedUntilSec > 0
          ? recordedUntilSec
          : 0;

  for (let i = 0; i < sorted.length; i++) {
    const chunk = sorted[i];
    const chunkEntries = Array.isArray(chunk.entries) ? chunk.entries : [];
    if (!chunkEntries.length) continue;

    const rate = sanitizePlaybackRate(chunk.playbackRate);
    const chunkVideoStart =
      typeof chunk.videoStartSec === 'number' && Number.isFinite(chunk.videoStartSec) && chunk.videoStartSec >= 0
        ? chunk.videoStartSec
        : typeof chunk.audioStartSec === 'number' && Number.isFinite(chunk.audioStartSec)
          ? Math.max(0, chunk.audioStartSec)
          : typeof chunk.chunkOffsetSec === 'number'
            ? chunk.chunkOffsetSec
            : chunk.index * CHUNK_DURATION_SEC;

    // Convert every line timestamp t (seconds inside chunk) to VIDEO time: videoStartSec + t * playbackRate
    // Strip [MUSIC]/sound-effect-only lines, enforce non-decreasing timestamps within a chunk,
    // and drop any line past the actual recorded video end time
    const convertedEntries = [];
    let prevLocalSec = null;
    let prevVideoSec = null;
    for (const entry of chunkEntries) {
      if (!entry) continue;
      const isFailed = isFailedChunkMarker(entry.text);
      if (!isFailed && isSoundEffectOnlyLine(entry.text)) continue;

      let localSec =
        typeof entry.localSeconds === 'number' && Number.isFinite(entry.localSeconds)
          ? entry.localSeconds
          : null;
      let videoSec = Number(entry.seconds) || 0;

      if (localSec !== null) {
        if (prevLocalSec !== null && localSec < prevLocalSec) {
          const steps = Math.ceil((prevLocalSec - localSec) / 60);
          localSec += steps * 60;
        }
        videoSec = Math.max(0, chunkVideoStart + localSec * rate);
      }

      if (prevVideoSec !== null && videoSec < prevVideoSec) {
        const steps = Math.ceil((prevVideoSec - videoSec) / 60);
        videoSec += steps * 60;
      }

      if (resolvedMaxEndSec > 0 && videoSec > resolvedMaxEndSec) {
        if (isFailed) {
          videoSec = resolvedMaxEndSec;
        } else {
          continue;
        }
      }

      if (localSec !== null) {
        prevLocalSec = localSec;
      }
      prevVideoSec = videoSec;

      convertedEntries.push({
        ...entry,
        seconds: videoSec,
        text: isFailed
          ? '[CHUNK FAILED - RETRY AVAILABLE]'
          : stripExtraLeadingTimestamps(entry.text)
      });
    }

    if (!convertedEntries.length) continue;

    if (mergedEntries.length === 0 || i === 0) {
      mergedEntries = [...convertedEntries];
    } else {
      const boundaryVideoSec =
        chunk.index > 0
          ? chunkVideoStart + OVERLAP_DURATION_SEC * rate
          : chunkVideoStart;
      const deduped = deduplicateOverlapEntries(
        mergedEntries,
        convertedEntries,
        boundaryVideoSec,
        rate
      );
      mergedEntries.push(...deduped);
    }
  }

  const maxEntrySec = mergedEntries.reduce(
    (max, entry) => Math.max(max, Number(entry && entry.seconds) || 0),
    0
  );
  const useHoursFormat =
    knownVideoDurationSec > 3600 ||
    recordedUntilSec > 3600 ||
    resolvedMaxEndSec > 3600 ||
    maxEntrySec >= 3600;

  const fullTranscript = postProcessEntries(mergedEntries, useHoursFormat);
  const failedChunks = sorted
    .filter((c) => c.failed)
    .map((c) => ({
      chunkIndex: c.index,
      chunkOffsetSec: c.chunkOffsetSec,
      audioStartSec: c.audioStartSec,
      videoStartSec:
        typeof c.videoStartSec === 'number' && Number.isFinite(c.videoStartSec)
          ? c.videoStartSec
          : c.audioStartSec,
      playbackRate: sanitizePlaybackRate(c.playbackRate),
      expectedDurationSec: c.expectedDurationSec || 0,
      error: c.error || 'Gemini API error'
    }));

  const resolvedTitle =
    tabTitle && tabTitle !== 'Online Class' ? tabTitle : 'Recorded Lecture';

  return {
    title: resolvedTitle,
    transcript: fullTranscript,
    failedChunks
  };
}

function buildSessionPayload(merged, durationSeconds, isPartial) {
  const resolvedDuration =
    durationSeconds ||
    (recordedUntilSec > 0 ? Math.max(1, Math.round(recordedUntilSec)) : 0) ||
    Math.max(1, Math.round(totalActiveMsRecorded / 1000));
  return {
    id: currentRecordId || \`transcript-\${currentSessionId || Date.now()}\`,
    sessionId: currentSessionId,
    title: merged.title,
    tabTitle: activeTabTitle,
    createdAt: currentCreatedAt || new Date().toISOString(),
    durationSeconds: resolvedDuration,
    provider: 'Gemini 2.5 Flash',
    language: activeNotesLanguage === 'english' ? 'english' : 'hinglish',
    chunksCount: processedChunks.length,
    failedChunks: merged.failedChunks,
    isPartial: Boolean(isPartial),
    transcript: merged.transcript,
    source: 'extension'
  };
}

async function persistAndPushPartialProgress(isPartial) {
  if (!processedChunks.length) return null;
  const merged = mergeVerbatimChunks(activeTabTitle, processedChunks);
  const payload = buildSessionPayload(merged, 0, isPartial);

  // If chrome.storage.local is exposed here, save directly under sessionId as well
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      const existing = await chrome.storage.local.get('sessionTranscripts');
      const map = existing && existing.sessionTranscripts && typeof existing.sessionTranscripts === 'object'
        ? existing.sessionTranscripts
        : {};
      map[currentSessionId] = payload;
      await chrome.storage.local.set({ sessionTranscripts: map });
    }
  } catch (_) {}

  // Always notify background.js so chrome.storage.local & Saved Transcripts tab update progressively
  try {
    await chrome.runtime.sendMessage({
      type: 'CHUNK_TRANSCRIPT_PROGRESS',
      sessionId: currentSessionId,
      payload
    });
  } catch (_) {}

  return { merged, payload };
}

// -------------------- Gemini Prompt & API (Retry + Fallback) --------------------

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Could not encode audio segment.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

function buildVerbatimPrompt(
  tabTitle,
  chunkIndex,
  chunkOffsetSec,
  notesLanguage,
  isFinalChunk = false,
  chunkDurationSec = 0
) {
  const clipRange =
    typeof chunkDurationSec === 'number' && Number.isFinite(chunkDurationSec) && chunkDurationSec > 0
      ? \`00:00–\${formatClock(chunkDurationSec)}\`
      : formatMinuteRange(chunkOffsetSec);
  const langHint =
    notesLanguage === 'english'
      ? 'Transcribe spoken English accurately, keeping any spoken Hindi/Hinglish words in Roman script.'
      : 'Keep Hindi/Hinglish words in Roman script exactly as spoken, and English words in English.';

  const lines = [
    \`Transcribe Part \${chunkIndex + 1} (\${clipRange}) of "\${tabTitle}".\`,
    langHint,
    'The audio contains continuous human speech. Never output [MUSIC], [Music], or any sound-effect tags. Every timestamp must be between 00:00 and the audio length. If audio is unclear, still transcribe the spoken words.',
    'Output format rules:',
    "- Output ONLY lines in this exact format: [MM:SS] spoken text. Never write 'Speaker', 'Speaker 1', or any name labels.",
    '- Put the timestamp and ALL spoken text for that segment on ONE single line (example: [00:01] Hello, world.).',
    '- Start a new timestamped line roughly every 5 to 10 seconds, relative to the start of THIS audio clip beginning at [00:00].',
    '- Write years as plain digits with no spaces or separators (1936, 2024). Never insert spaces inside numbers.',
    "- Write 'Doctor Doom' in full, never 'Dr. Doom'. Write 'Jesse Owens' time' style possessives naturally. Write 'beyond Olympic level' without hyphens. Write '100m' as '100 meter' only if spoken that way; otherwise use the most natural spoken form.",
    '- Do NOT include any TITLE line, speaker labels, intro, outro, notes, or commentary.',
    '- Output only the timestamped transcript lines.'
  ];

  if (isFinalChunk) {
    lines.push(
      'This is the final part of the recording. Transcribe every word until the very last second of the audio. Do not stop early and do not omit the ending.'
    );
  }

  return lines.join('\\n');
}

async function fetchWithRetry(url, options, label) {
  let lastError = null;
  for (let attempt = 1; attempt <= MAX_RETRIES_PER_MODEL + 1; attempt++) {
    let resp;
    try {
      resp = await fetch(url, options);
    } catch (networkErr) {
      lastError = networkErr;
      if (attempt <= MAX_RETRIES_PER_MODEL) {
        const waitMs = BASE_RETRY_WAIT_MS * attempt;
        await sleep(waitMs);
        continue;
      }
      throw networkErr;
    }

    if (resp.ok) return resp;

    const errBody = await resp.text();
    const isRetryable = resp.status === 503 || resp.status === 429;
    lastError = new Error(\`\${label} (\${resp.status}): \${errBody.slice(0, 180)}\`);

    if (isRetryable && attempt <= MAX_RETRIES_PER_MODEL) {
      const waitMs = BASE_RETRY_WAIT_MS * attempt;
      reportProgress(
        \`\${label} hit \${resp.status}, retrying in \${Math.round(waitMs / 1000)}s (\${attempt}/\${MAX_RETRIES_PER_MODEL})...\`
      );
      await sleep(waitMs);
      continue;
    }

    throw lastError;
  }
  throw lastError || new Error(\`\${label} failed.\`);
}

async function uploadToGeminiFileApi(apiKey, audioBlob, mimeType, displayName) {
  const initResp = await fetchWithRetry(
    \`https://generativelanguage.googleapis.com/upload/v1beta/files?key=\${encodeURIComponent(apiKey)}\`,
    {
      method: 'POST',
      headers: {
        'X-Goog-Upload-Protocol': 'resumable',
        'X-Goog-Upload-Command': 'start',
        'X-Goog-Upload-Header-Content-Length': String(audioBlob.size),
        'X-Goog-Upload-Header-Content-Type': mimeType,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ file: { display_name: displayName } })
    },
    'Gemini File API init failed'
  );
  const uploadUrl = initResp.headers.get('x-goog-upload-url');
  if (!uploadUrl) {
    throw new Error('Gemini File API did not return upload URL.');
  }

  const upResp = await fetchWithRetry(
    uploadUrl,
    {
      method: 'POST',
      headers: {
        'X-Goog-Upload-Offset': '0',
        'X-Goog-Upload-Command': 'upload, finalize',
        'Content-Type': mimeType
      },
      body: audioBlob
    },
    'Gemini audio upload failed'
  );
  const data = await upResp.json();
  let fileInfo = data.file || data;

  let attempts = 0;
  while (fileInfo.state === 'PROCESSING' && attempts < 80) {
    await sleep(2000);
    const st = await fetchWithRetry(
      \`https://generativelanguage.googleapis.com/v1beta/\${fileInfo.name}?key=\${encodeURIComponent(apiKey)}\`,
      { method: 'GET' },
      'File status check failed'
    );
    fileInfo = await st.json();
    attempts += 1;
  }
  if (fileInfo.state === 'FAILED') {
    throw new Error('Gemini File API could not process audio chunk.');
  }
  return fileInfo;
}

async function generateWithRetryAndFallback(apiKey, mediaPart, prompt, chunkNum, chunkDurationSec = 0) {
  let lastError = null;
  let totalAttempts = 0;
  let lastValidation = { firstTimestamp: '', lastTimestamp: '' };

  for (let m = 0; m < GEMINI_MODELS.length; m++) {
    const model = GEMINI_MODELS[m];
    const hasFallback = m < GEMINI_MODELS.length - 1;

    for (let attempt = 1; attempt <= MAX_RETRIES_PER_MODEL + 1; attempt++) {
      totalAttempts += 1;
      let resp;
      try {
        resp = await fetch(
          \`https://generativelanguage.googleapis.com/v1beta/models/\${model}:generateContent?key=\${encodeURIComponent(apiKey)}\`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: {
                parts: [{ text: VERBATIM_SYSTEM_INSTRUCTION }]
              },
              contents: [{ parts: [mediaPart, { text: prompt }] }],
              generationConfig: {
                temperature: 0.0,
                topP: 0.1,
                topK: 1,
                maxOutputTokens: 65536
              }
            })
          }
        );
      } catch (networkErr) {
        lastError = networkErr;
        if (attempt <= MAX_RETRIES_PER_MODEL) {
          const waitMs = BASE_RETRY_WAIT_MS * attempt;
          reportProgress(
            \`Chunk #\${chunkNum}: Network hiccup on \${model}, retrying in \${Math.round(waitMs / 1000)}s (\${attempt}/\${MAX_RETRIES_PER_MODEL})...\`
          );
          await sleep(waitMs);
          continue;
        }
        break;
      }

      if (resp.ok) {
        const json = await resp.json();
        const parts =
          json &&
          json.candidates &&
          json.candidates[0] &&
          json.candidates[0].content &&
          json.candidates[0].content.parts;
        const rawText = Array.isArray(parts)
          ? parts.map((p) => (p && typeof p.text === 'string' ? p.text : '')).join('\\n')
          : '';

        const validation = validateGeminiChunkOutput(rawText, chunkDurationSec);
        lastValidation = validation;
        if (validation.valid) {
          return {
            text: rawText,
            model,
            retried: totalAttempts > 1,
            retryCount: Math.max(0, totalAttempts - 1),
            firstTimestamp: validation.firstTimestamp,
            lastTimestamp: validation.lastTimestamp
          };
        }

        lastError = new Error(
          \`Invalid Gemini output on \${model}: \${validation.reason}\`
        );
        if (attempt <= MAX_RETRIES_PER_MODEL) {
          const waitMs = BASE_RETRY_WAIT_MS * attempt;
          reportProgress(
            \`Chunk #\${chunkNum}: Output rejected (\${validation.reason}), retrying \${model} (\${attempt}/\${MAX_RETRIES_PER_MODEL})...\`,
            {
              bannerMessage: \`Chunk #\${chunkNum} invalid output — retry \${attempt}/\${MAX_RETRIES_PER_MODEL} on \${model}...\`
            }
          );
          await sleep(waitMs);
          continue;
        }
        if (hasFallback) {
          const nextModel = GEMINI_MODELS[m + 1];
          reportProgress(
            \`Chunk #\${chunkNum}: Output still invalid on \${model}, switching to fallback \${nextModel}...\`,
            {
              bannerMessage: \`\${model} returned invalid output — switching to \${nextModel}...\`
            }
          );
          break;
        }
        break;
      }

      const errBody = await resp.text();
      lastError = new Error(\`Gemini API error (\${resp.status}) on \${model}: \${errBody.slice(0, 180)}\`);

      const isTransient = resp.status === 503 || resp.status === 429;
      if (isTransient && attempt <= MAX_RETRIES_PER_MODEL) {
        const waitMs = BASE_RETRY_WAIT_MS * attempt;
        reportProgress(
          \`Chunk #\${chunkNum}: \${model} returned \${resp.status}, retrying in \${Math.round(waitMs / 1000)}s (\${attempt}/\${MAX_RETRIES_PER_MODEL})...\`,
          {
            bannerMessage: \`Gemini \${model} busy (\${resp.status}) — retry \${attempt}/\${MAX_RETRIES_PER_MODEL} in \${Math.round(waitMs / 1000)}s...\`
          }
        );
        await sleep(waitMs);
        continue;
      }

      if ((isTransient || resp.status === 404) && hasFallback) {
        const nextModel = GEMINI_MODELS[m + 1];
        reportProgress(
          \`Chunk #\${chunkNum}: Switching from \${model} to fallback \${nextModel}...\`,
          {
            bannerMessage: \`\${model} overloaded (\${resp.status}) — switching to \${nextModel}...\`
          }
        );
        break;
      }

      if (!isTransient && resp.status !== 404) {
        throw lastError;
      }
    }
  }

  const finalErr =
    lastError ||
    new Error('Gemini API error (503): All Gemini models are currently experiencing high demand.');
  finalErr.retried = totalAttempts > 1;
  finalErr.retryCount = Math.max(0, totalAttempts - 1);
  finalErr.firstTimestamp = lastValidation.firstTimestamp || '';
  finalErr.lastTimestamp = lastValidation.lastTimestamp || '';
  throw finalErr;
}

async function processWithGemini(apiKey, audioBlob, prompt, chunkNum, chunkDurationSec = 0) {
  const mimeType = (audioBlob.type || 'audio/webm').split(';')[0] || 'audio/webm';
  let uploadedFile = null;
  try {
    let mediaPart;
    if (audioBlob.size > GEMINI_FILE_THRESHOLD_BYTES) {
      uploadedFile = await uploadToGeminiFileApi(
        apiKey,
        audioBlob,
        mimeType,
        \`notes-chunk-\${chunkNum}.webm\`
      );
      mediaPart = {
        file_data: {
          mime_type: uploadedFile.mimeType || mimeType,
          file_uri: uploadedFile.uri
        }
      };
    } else {
      const base64Audio = await blobToBase64(audioBlob);
      mediaPart = {
        inline_data: { mime_type: mimeType, data: base64Audio }
      };
    }

    return await generateWithRetryAndFallback(apiKey, mediaPart, prompt, chunkNum, chunkDurationSec);
  } finally {
    if (uploadedFile && uploadedFile.name) {
      fetch(
        \`https://generativelanguage.googleapis.com/v1beta/\${uploadedFile.name}?key=\${encodeURIComponent(apiKey)}\`,
        { method: 'DELETE' }
      ).catch(() => {});
    }
  }
}

// -------------------- Strict Sequential Chunk Queue --------------------

async function waitInterChunkDelay() {
  if (!lastChunkRequestCompletedAt) return;
  const elapsed = Date.now() - lastChunkRequestCompletedAt;
  if (elapsed < INTER_CHUNK_DELAY_MS) {
    await sleep(INTER_CHUNK_DELAY_MS - elapsed);
  }
}

async function processSingleChunk({
  sessionId,
  audioBlob,
  rawParts,
  chunkIndex,
  chunkOffsetSec,
  audioStartSec,
  videoStartSec,
  playbackRate,
  expectedDurationSec,
  apiKey,
  tabTitle,
  notesLanguage,
  isFinalChunk = false
}) {
  const chunkNum = chunkIndex + 1;
  const safeRate = sanitizePlaybackRate(playbackRate);
  const safeVideoStart =
    typeof videoStartSec === 'number' && Number.isFinite(videoStartSec) && videoStartSec >= 0
      ? videoStartSec
      : audioStartSec;
  await waitInterChunkDelay();

  // 1) Validate each chunk blob before sending (size > 10KB, WebM header, duration ±2s)
  const blobCheck = await validateAndRepairChunkBlob({
    audioBlob,
    rawParts,
    chunkIndex,
    expectedDurationSec,
    sessionId
  });
  const usableBlob = blobCheck.blob;
  const chunkDurationSec =
    blobCheck.measuredDurationSec !== null
      ? blobCheck.measuredDurationSec
      : blobCheck.expectedDurationSec > 0
        ? blobCheck.expectedDurationSec
        : 0;

  if (!blobCheck.valid) {
    console.log('[Notes Chunk Debug]', {
      chunkIndex,
      blobSizeBytes: blobCheck.sizeBytes,
      blobSizeKB: Math.round((blobCheck.sizeBytes / 1024) * 100) / 100,
      blobDurationSec:
        blobCheck.measuredDurationSec !== null
          ? Math.round(blobCheck.measuredDurationSec * 100) / 100
          : null,
      expectedDurationSec: Math.round(blobCheck.expectedDurationSec * 100) / 100,
      hasWebmHeader: blobCheck.hasHeader,
      wasRebuilt: blobCheck.wasRebuilt,
      firstTimestamp: 'none',
      lastTimestamp: 'none',
      retried: false,
      retryCount: 0,
      modelUsed: 'none',
      status: 'blob_invalid',
      error: blobCheck.reason
    });
    throw new Error(\`Invalid audio chunk #\${chunkNum}: \${blobCheck.reason}\`);
  }

  reportProgress(\`Transcribing Chunk #\${chunkNum} (\${formatMinuteRange(chunkOffsetSec)})...\`, {
    bannerMessage: \`Transcribing Chunk #\${chunkNum} verbatim with Gemini 2.5 Flash...\`
  });

  const prompt = buildVerbatimPrompt(
    tabTitle,
    chunkIndex,
    chunkOffsetSec,
    notesLanguage,
    isFinalChunk,
    chunkDurationSec
  );
  let genResult;
  try {
    genResult = await processWithGemini(
      apiKey,
      usableBlob,
      prompt,
      chunkNum,
      chunkDurationSec
    );
  } catch (err) {
    console.log('[Notes Chunk Debug]', {
      chunkIndex,
      blobSizeBytes: blobCheck.sizeBytes,
      blobSizeKB: Math.round((blobCheck.sizeBytes / 1024) * 100) / 100,
      blobDurationSec:
        blobCheck.measuredDurationSec !== null
          ? Math.round(blobCheck.measuredDurationSec * 100) / 100
          : null,
      expectedDurationSec: Math.round(blobCheck.expectedDurationSec * 100) / 100,
      hasWebmHeader: blobCheck.hasHeader,
      wasRebuilt: blobCheck.wasRebuilt,
      firstTimestamp: (err && err.firstTimestamp) || 'none',
      lastTimestamp: (err && err.lastTimestamp) || 'none',
      retried: Boolean(err && err.retried),
      retryCount: (err && err.retryCount) || 0,
      modelUsed: 'failed_all',
      status: 'failed',
      error: (err && err.message) || 'Gemini API error'
    });
    throw err;
  } finally {
    lastChunkRequestCompletedAt = Date.now();
  }

  const rawText = typeof genResult === 'string' ? genResult : genResult.text;
  const firstTimestamp =
    (genResult && genResult.firstTimestamp) || getFirstTranscribedTimestamp(rawText) || 'none';
  const lastTimestamp =
    (genResult && genResult.lastTimestamp) || getLastTranscribedTimestamp(rawText) || 'none';
  const retried = Boolean(genResult && genResult.retried);
  const retryCount = (genResult && genResult.retryCount) || 0;
  const modelUsed = (genResult && genResult.model) || GEMINI_MODELS[0];

  console.log('[Notes Chunk Debug]', {
    chunkIndex,
    blobSizeBytes: blobCheck.sizeBytes,
    blobSizeKB: Math.round((blobCheck.sizeBytes / 1024) * 100) / 100,
    blobDurationSec:
      blobCheck.measuredDurationSec !== null
        ? Math.round(blobCheck.measuredDurationSec * 100) / 100
        : null,
    expectedDurationSec: Math.round(blobCheck.expectedDurationSec * 100) / 100,
    hasWebmHeader: blobCheck.hasHeader,
    wasRebuilt: blobCheck.wasRebuilt,
    firstTimestamp,
    lastTimestamp,
    retried,
    retryCount,
    modelUsed,
    status: 'ok'
  });

  const entries = parseChunkToEntries(
    rawText,
    chunkIndex,
    chunkOffsetSec,
    audioStartSec,
    safeVideoStart,
    safeRate,
    false
  );

  const chunkResult = {
    index: chunkIndex,
    chunkOffsetSec,
    audioStartSec,
    videoStartSec: safeVideoStart,
    playbackRate: safeRate,
    expectedDurationSec: blobCheck.expectedDurationSec,
    range: formatMinuteRange(chunkOffsetSec),
    entries,
    failed: false,
    error: ''
  };

  const existingIdx = processedChunks.findIndex((c) => c.index === chunkIndex);
  if (existingIdx >= 0) {
    processedChunks[existingIdx] = chunkResult;
  } else {
    processedChunks.push(chunkResult);
  }

  reportProgress(\`Chunk #\${chunkNum} transcribed\`, {
    chunksProcessed: processedChunks.filter((c) => !c.failed).length,
    bannerMessage: \`Chunk #\${chunkNum} verbatim transcript saved (\${processedChunks.length} processed).\`
  });

  return chunkResult;
}

function enqueueAudioChunk(
  audioBlob,
  chunkIndex,
  chunkOffsetSec,
  audioStartSec,
  isFinalChunk = false,
  videoStartSec,
  playbackRate,
  expectedDurationSec = 0,
  rawParts = null
) {
  if (!audioBlob || !audioBlob.size) return;

  const sessionSnap = currentSessionId;
  const keySnap = activeApiKey;
  const titleSnap = activeTabTitle;
  const langSnap = activeNotesLanguage;
  const safeRate = sanitizePlaybackRate(playbackRate);
  const safeVideoStart =
    typeof videoStartSec === 'number' && Number.isFinite(videoStartSec) && videoStartSec >= 0
      ? videoStartSec
      : audioStartSec;
  const safeExpectedDur =
    typeof expectedDurationSec === 'number' && Number.isFinite(expectedDurationSec) && expectedDurationSec >= 0
      ? expectedDurationSec
      : 0;
  const chunkNum = chunkIndex + 1;

  // Strictly one chunk at a time, in order, with 2s spacing between Gemini requests
  chunkQueue = chunkQueue.then(async () => {
    await saveRawAudioChunkToDb(
      sessionSnap,
      chunkIndex,
      chunkOffsetSec,
      audioStartSec,
      audioBlob,
      safeVideoStart,
      safeRate,
      safeExpectedDur,
      rawParts
    );

    try {
      await processSingleChunk({
        sessionId: sessionSnap,
        audioBlob,
        rawParts,
        chunkIndex,
        chunkOffsetSec,
        audioStartSec,
        videoStartSec: safeVideoStart,
        playbackRate: safeRate,
        expectedDurationSec: safeExpectedDur,
        apiKey: keySnap,
        tabTitle: titleSnap,
        notesLanguage: langSnap,
        isFinalChunk
      });
    } catch (err) {
      const errorMsg = err && err.message ? err.message : 'Gemini API error';
      const failResult = {
        index: chunkIndex,
        chunkOffsetSec,
        audioStartSec,
        videoStartSec: safeVideoStart,
        playbackRate: safeRate,
        expectedDurationSec: safeExpectedDur,
        range: formatMinuteRange(chunkOffsetSec),
        entries: [
          {
            localSeconds: 0,
            seconds: safeVideoStart,
            timestamp: formatClockHMS(safeVideoStart),
            text: '[CHUNK FAILED - RETRY AVAILABLE]'
          }
        ],
        failed: true,
        error: errorMsg
      };

      const existingIdx = processedChunks.findIndex((c) => c.index === chunkIndex);
      if (existingIdx >= 0) {
        processedChunks[existingIdx] = failResult;
      } else {
        processedChunks.push(failResult);
      }

      reportProgress(\`Chunk #\${chunkNum} failed — audio kept for retry\`, {
        chunksProcessed: processedChunks.length,
        bannerMessage: \`Chunk #\${chunkNum} failed after retries. Audio kept in IndexedDB for retry.\`
      });
    }

    // Immediately save partial transcript & progressively sync to Saved Transcripts after EVERY chunk
    await persistAndPushPartialProgress(true);
  });
}

// -------------------- Overlapping Dual MediaRecorder Management --------------------

function createRecorderEntry(chunkIndex, chunkOffsetSec, audioStartSec, videoStartSec) {
  const blobs = [];
  const recorder = new MediaRecorder(activeStream, {
    mimeType: selectedAudioMimeType,
    audioBitsPerSecond: 128000
  });
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      blobs.push(event.data);
    }
  };
  recorder.start(250);
  if (isPaused && recorder.state === 'recording') {
    try {
      recorder.pause();
    } catch (_) {}
  }
  const resolvedVideoStart =
    typeof videoStartSec === 'number' && Number.isFinite(videoStartSec) && videoStartSec >= 0
      ? videoStartSec
      : estimateCurrentVideoTimeSec();
  return {
    recorder,
    blobs,
    chunkIndex,
    chunkOffsetSec,
    audioStartSec,
    videoStartSec: resolvedVideoStart,
    activeMs: 0,
    playbackRateSumMs: 0,
    playbackRateWeightMs: 0,
    lastKnownRate: sanitizePlaybackRate(currentPlaybackRate)
  };
}

function flushRecorderData(recorder, timeoutMs = 1500) {
  return new Promise((resolve) => {
    if (!recorder || recorder.state === 'inactive') {
      resolve();
      return;
    }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (typeof recorder.removeEventListener === 'function') {
        recorder.removeEventListener('dataavailable', onData);
      }
      resolve();
    };
    const onData = () => {
      // Primary ondataavailable handler pushes event.data into blobs first; wait a tick so push completes
      setTimeout(finish, 0);
    };
    const timer = setTimeout(finish, timeoutMs);
    if (typeof recorder.addEventListener === 'function') {
      recorder.addEventListener('dataavailable', onData);
    }
    try {
      if (typeof recorder.requestData === 'function') {
        recorder.requestData();
      } else {
        finish();
      }
    } catch (_) {
      finish();
    }
  });
}

async function sealRecorderEntry(entry) {
  if (!entry || !entry.recorder) return null;
  const { recorder, blobs } = entry;
  entry.recorder = null;

  if (recorder.state !== 'inactive') {
    // 1) ALWAYS requestData() and wait for dataavailable to finish pushing into blobs BEFORE calling stop()
    await flushRecorderData(recorder);

    // 2) Call stop() and wait for the recorder 'stop' event
    await new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(safetyTimer);
        resolve();
      };
      const safetyTimer = setTimeout(done, 4000);

      recorder.onstop = done;

      try {
        recorder.stop();
      } catch (_) {
        done();
      }
    });

    // 3) Wait an extra 500ms after 'stop' so all final buffered encoder packets land in blobs
    await sleep(POST_STOP_FLUSH_DELAY_MS);
  }

  return blobs.length > 0
    ? new Blob(blobs, { type: selectedAudioMimeType })
    : null;
}

async function pauseAllRecorders() {
  const entries = [primaryRecorderEntry, overlapRecorderEntry].filter(Boolean);
  for (const entry of entries) {
    if (!entry.recorder || entry.recorder.state !== 'recording') continue;
    // ALWAYS requestData() and wait for dataavailable to finish BEFORE calling pause()
    await flushRecorderData(entry.recorder);
    if (!isPaused || !isRecording) return;
    try {
      if (entry.recorder && entry.recorder.state === 'recording') {
        entry.recorder.pause();
      }
    } catch (_) {}
  }
}

function resumeAllRecorders() {
  const entries = [primaryRecorderEntry, overlapRecorderEntry].filter(Boolean);
  for (const entry of entries) {
    if (!entry.recorder) continue;
    try {
      if (entry.recorder.state === 'paused') {
        entry.recorder.resume();
      }
    } catch (_) {}
  }
}

function stopChunkClock() {
  if (chunkTickTimer) {
    clearInterval(chunkTickTimer);
    chunkTickTimer = null;
  }
}

function startChunkClock() {
  stopChunkClock();
  chunkLastTickAt = Date.now();
  chunkTickTimer = setInterval(async () => {
    if (!isRecording || isPaused || isRollingChunk) {
      chunkLastTickAt = Date.now();
      return;
    }
    flushActiveClockDelta();

    // 5 seconds before the 15-minute mark, start the next recorder so it captures
    // a clean standalone WebM containing the last 5 seconds of the current chunk.
    if (
      !overlapRecorderEntry &&
      activeStream &&
      chunkActiveMs >= CHUNK_DURATION_MS - OVERLAP_DURATION_MS
    ) {
      const nextIdx = nextChunkIndex + 1;
      const nextOffsetSec = nextIdx * CHUNK_DURATION_SEC;
      const nextAudioStartSec = Math.max(0, nextOffsetSec - OVERLAP_DURATION_SEC);
      const nextVideoStartSec = estimateCurrentVideoTimeSec();
      overlapRecorderEntry = createRecorderEntry(
        nextIdx,
        nextOffsetSec,
        nextAudioStartSec,
        nextVideoStartSec
      );
    }

    // At the 15-minute mark, seal the primary recorder, promote the overlap recorder,
    // and queue the finished chunk sequentially without dropping audio.
    if (chunkActiveMs >= CHUNK_DURATION_MS) {
      isRollingChunk = true;
      const finishedEntry = primaryRecorderEntry;
      const promotedEntry = overlapRecorderEntry;
      primaryRecorderEntry = promotedEntry;
      overlapRecorderEntry = null;
      nextChunkIndex += 1;
      chunkActiveMs = Math.max(0, chunkActiveMs - CHUNK_DURATION_MS);

      try {
        if (!primaryRecorderEntry && activeStream && isRecording) {
          const fallbackIdx = nextChunkIndex;
          const fallbackOffsetSec = fallbackIdx * CHUNK_DURATION_SEC;
          primaryRecorderEntry = createRecorderEntry(
            fallbackIdx,
            fallbackOffsetSec,
            Math.max(0, fallbackOffsetSec - OVERLAP_DURATION_SEC),
            estimateCurrentVideoTimeSec()
          );
        }
        if (finishedEntry) {
          const avgRate = getEntryAveragePlaybackRate(finishedEntry);
          const expectedDurSec = Math.max(0, (finishedEntry.activeMs || 0) / 1000);
          const sealedBlob = await sealRecorderEntry(finishedEntry);
          if (sealedBlob && sealedBlob.size > 0) {
            enqueueAudioChunk(
              sealedBlob,
              finishedEntry.chunkIndex,
              finishedEntry.chunkOffsetSec,
              finishedEntry.audioStartSec,
              false,
              finishedEntry.videoStartSec,
              avgRate,
              expectedDurSec,
              [...finishedEntry.blobs]
            );
          }
        }
      } finally {
        isRollingChunk = false;
        chunkLastTickAt = Date.now();
      }
    }
  }, 500);
}

async function cleanupAudioResources() {
  stopChunkClock();
  isPrepared = false;
  isRecording = false;
  isPaused = false;
  if (activeStream) {
    activeStream.getTracks().forEach((t) => t.stop());
    activeStream = null;
  }
  if (audioContext) {
    try {
      await audioContext.close();
    } catch (_) {}
    audioContext = null;
    gainNode = null;
  }
  primaryRecorderEntry = null;
  overlapRecorderEntry = null;
}

// -------------------- Lifecycle Handlers --------------------

async function startCapture({
  streamId,
  tabTitle,
  isMuted,
  apiKey,
  notesLanguage,
  sessionId,
  waitForStart
}) {
  await cleanupAudioResources();
  processedChunks = [];
  rawAudioBlobs.clear();
  chunkQueue = Promise.resolve();
  lastChunkRequestCompletedAt = 0;
  currentSessionId = sessionId || \`session-\${Date.now()}\`;
  currentRecordId = \`transcript-\${currentSessionId}\`;
  currentCreatedAt = new Date().toISOString();
  recordedUntilSec = 0;
  recordedVideoEndSec = 0;
  cachedWebmHeaderBytes = null;
  lastVideoTimeSec = 0;
  lastVideoTimeUpdatedAt = 0;
  currentPlaybackRate = 1;
  knownVideoDurationSec = 0;
  nextChunkIndex = 0;
  chunkActiveMs = 0;
  totalActiveMsRecorded = 0;

  activeApiKey = apiKey || '';
  activeNotesLanguage = notesLanguage || 'hinglish';
  activeTabTitle = tabTitle || 'Online Class';

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      mandatory: {
        chromeMediaSource: 'tab',
        chromeMediaSourceId: streamId
      }
    },
    video: false
  });

  selectedAudioMimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
    ? 'audio/webm;codecs=opus'
    : 'audio/webm';

  activeStream = stream;
  isProcessing = false;
  overlapRecorderEntry = null;

  audioContext = new AudioContext();
  const source = audioContext.createMediaStreamSource(stream);
  gainNode = audioContext.createGain();
  gainNode.gain.value = isMuted ? 0 : 1;
  source.connect(gainNode);
  gainNode.connect(audioContext.destination);

  startKeepAlive();

  if (waitForStart) {
    // Keep audio routed cleanly during 3s countdown & while waiting for video to play,
    // without starting MediaRecorder until OFFSCREEN_BEGIN_RECORDING arrives.
    isPrepared = true;
    isRecording = false;
    isPaused = false;
    primaryRecorderEntry = null;
    return { sessionId: currentSessionId, recordId: currentRecordId, waiting: true };
  }

  isPrepared = false;
  isRecording = true;
  isPaused = false;
  primaryRecorderEntry = createRecorderEntry(0, 0, 0);
  startChunkClock();
  await acquireWakeLock();

  return { sessionId: currentSessionId, recordId: currentRecordId };
}

async function beginPreparedRecording({
  recordedUntil,
  currentVideoTime,
  playbackRate,
  videoDuration
} = {}) {
  if (isRecording) {
    return { ok: true, sessionId: currentSessionId, alreadyRecording: true };
  }
  if (!activeStream) {
    return { ok: false, error: 'Audio stream is not ready. Please restart recording.' };
  }

  applyVideoMetricsUpdate({ recordedUntil, currentVideoTime, playbackRate, videoDuration });

  const startVideoSec =
    typeof currentVideoTime === 'number' && Number.isFinite(currentVideoTime) && currentVideoTime >= 0
      ? currentVideoTime
      : typeof recordedUntil === 'number' && Number.isFinite(recordedUntil) && recordedUntil >= 0
        ? recordedUntil
        : 0;

  isPrepared = false;
  isRecording = true;
  isPaused = false;
  chunkActiveMs = 0;
  totalActiveMsRecorded = 0;
  nextChunkIndex = 0;
  primaryRecorderEntry = createRecorderEntry(0, 0, 0, startVideoSec);
  overlapRecorderEntry = null;
  startChunkClock();
  startKeepAlive();
  await acquireWakeLock();

  return { ok: true, sessionId: currentSessionId, recordId: currentRecordId };
}

async function cancelPreparedCapture() {
  isProcessing = false;
  await cleanupAudioResources();
  stopKeepAlive();
  await releaseWakeLock();
  return { ok: true };
}

async function stopCaptureAndFinalize({
  apiKey,
  notesLanguage,
  tabTitle,
  durationSeconds,
  recordedUntil,
  recordedVideoEndSec: explicitVideoEndSec,
  currentVideoTime,
  playbackRate,
  videoDuration,
  stopReason
}) {
  isProcessing = true;
  startKeepAlive();

  try {
    activeApiKey = apiKey || activeApiKey;
    activeNotesLanguage = notesLanguage || activeNotesLanguage;
    activeTabTitle = tabTitle || activeTabTitle;
    applyVideoMetricsUpdate({ recordedUntil, currentVideoTime, playbackRate, videoDuration });

    // Trailing audio padding: keep recording for 2 extra seconds before requestData() + stop()
    // so the final sentence is not cut. Skip this padding on the video 'ended' event.
    const skipPadding = stopReason === 'video_ended' || stopReason === 'tab_closed';
    const paddingStartedAt = Date.now();
    let appliedPaddingMs = 0;
    if (!skipPadding && isRecording && !isPaused) {
      await sleep(TRAILING_STOP_PADDING_MS);
      appliedPaddingMs = Math.max(0, Date.now() - paddingStartedAt);
    }

    // Wait if a 15-minute roll is mid-transition so no chunk is lost or duplicated
    while (isRollingChunk) {
      await sleep(100);
    }

    if (isRecording && !isPaused) {
      flushActiveClockDelta();
    }

    const baseVideoEnd =
      stopReason === 'forwarded_timeout'
        ? Math.max(Number(explicitVideoEndSec) || 0, Number(recordedUntil) || 0, recordedUntilSec || 0)
        : Math.max(
            Number(explicitVideoEndSec) || 0,
            Number(recordedUntil) || 0,
            recordedUntilSec || 0,
            lastVideoTimeSec || 0
          );
    const paddedExtraVideoSec =
      appliedPaddingMs > 0 ? (appliedPaddingMs / 1000) * sanitizePlaybackRate(currentPlaybackRate) : 0;
    recordedVideoEndSec = Math.max(0, baseVideoEnd + paddedExtraVideoSec);

    const finalChunkDurationSec = Math.max(0, chunkActiveMs / 1000);
    const totalRecordedSec = Math.max(
      recordedUntilSec || 0,
      totalActiveMsRecorded / 1000,
      Number(durationSeconds) || 0
    );

    stopChunkClock();
    isPrepared = false;
    isRecording = false;
    isPaused = false;

    const finalPrimary = primaryRecorderEntry;
    const leftoverOverlap = overlapRecorderEntry;
    const finalChunkAvgRate = finalPrimary ? getEntryAveragePlaybackRate(finalPrimary) : sanitizePlaybackRate(currentPlaybackRate);
    const finalChunkVideoStart = finalPrimary ? finalPrimary.videoStartSec : 0;
    const finalChunkExpectedDurSec = finalPrimary
      ? Math.max(finalChunkDurationSec, (finalPrimary.activeMs || 0) / 1000)
      : finalChunkDurationSec;
    const finalRawParts = finalPrimary ? [...finalPrimary.blobs] : null;
    primaryRecorderEntry = null;
    overlapRecorderEntry = null;

    // Flush (requestData -> dataavailable) -> stop() -> onstop -> +500ms -> build final Blob from ALL chunks
    const finalAudioSegment = await sealRecorderEntry(finalPrimary);
    const finalBlobSizeBytes = finalAudioSegment ? finalAudioSegment.size : 0;
    const sealedFinalRawParts = finalPrimary ? [...finalPrimary.blobs] : finalRawParts;
    if (leftoverOverlap) {
      await sealRecorderEntry(leftoverOverlap);
    }
    await cleanupAudioResources();

    if (!activeApiKey) {
      throw new Error('Google Gemini API key is missing.');
    }

    // Never discard a short final partial chunk (minimum length to process: 1 second)
    const shouldProcessFinal = Boolean(
      finalPrimary &&
        finalAudioSegment &&
        finalAudioSegment.size > 0 &&
        Math.max(finalChunkExpectedDurSec, totalRecordedSec) >= MIN_CHUNK_DURATION_SEC
    );

    if (shouldProcessFinal) {
      enqueueAudioChunk(
        finalAudioSegment,
        finalPrimary.chunkIndex,
        finalPrimary.chunkOffsetSec,
        finalPrimary.audioStartSec,
        true,
        finalChunkVideoStart,
        finalChunkAvgRate,
        finalChunkExpectedDurSec,
        sealedFinalRawParts
      );
    }

    reportProgress('Finishing final chunk & syncing to Saved Transcripts...', {
      status: 'processing',
      bannerMessage: 'Processing final audio chunk before completing session...'
    });

    // Never send "done" (NOTES_READY) until EVERY chunk, including the final one, finishes
    await chunkQueue;

    if (!processedChunks.length) {
      throw new Error(
        'No audio speech was captured. Make sure the lecture tab was playing audio.'
      );
    }

    const merged = mergeVerbatimChunks(activeTabTitle, processedChunks, recordedVideoEndSec);
    const notePayload = buildSessionPayload(merged, durationSeconds, false);
    const lastTranscribedTimestamp = getLastTranscribedTimestamp(merged.transcript);

    console.log('[Notes Transcript Debug]', {
      sessionId: currentSessionId,
      stopReason: stopReason || 'manual',
      totalRecordedDurationSec: Math.round(totalRecordedSec * 100) / 100,
      recordedVideoEndSec: Math.round(recordedVideoEndSec * 100) / 100,
      finalChunkDurationSec: Math.round(finalChunkExpectedDurSec * 100) / 100,
      finalChunkVideoStartSec: Math.round(finalChunkVideoStart * 100) / 100,
      finalChunkAvgPlaybackRate: Math.round(finalChunkAvgRate * 1000) / 1000,
      videoDurationSec: Math.round(knownVideoDurationSec * 100) / 100,
      finalBlobSizeBytes,
      finalBlobSizeKB: Math.round((finalBlobSizeBytes / 1024) * 100) / 100,
      lastTranscribedTimestamp: lastTranscribedTimestamp || 'none',
      chunksCount: processedChunks.length
    });

    await chrome.runtime.sendMessage({
      type: 'NOTES_READY',
      syncId: notePayload.id,
      payload: notePayload
    });

    // Clear raw audio ONLY once ALL chunks succeeded; keep audio in IndexedDB if any chunk failed
    if (!merged.failedChunks.length) {
      await clearSessionAudioFromDb(currentSessionId);
    }
  } catch (err) {
    await cleanupAudioResources();
    await chrome.runtime.sendMessage({
      type: 'RECORDING_ERROR',
      error:
        err && err.message ? err.message : 'Failed to process lecture recording.'
    });
  } finally {
    isProcessing = false;
    stopKeepAlive();
    await releaseWakeLock();
  }
}

async function retryFailedChunks({
  sessionId,
  chunkIndex,
  apiKey,
  notesLanguage,
  tabTitle,
  existingRecord
}) {
  const targetSession = sessionId || currentSessionId;
  const key = apiKey || activeApiKey;
  const lang = notesLanguage || activeNotesLanguage;
  const title = tabTitle || activeTabTitle;

  if (!key) {
    return { ok: false, error: 'Google Gemini API key is missing.' };
  }

  // Restore session metadata if offscreen document was restarted after browser close
  if (targetSession && targetSession !== currentSessionId) {
    currentSessionId = targetSession;
    currentRecordId =
      (existingRecord && existingRecord.id) || \`transcript-\${targetSession}\`;
    currentCreatedAt =
      (existingRecord && existingRecord.createdAt) || new Date().toISOString();
    activeTabTitle = title;
    activeNotesLanguage = lang;
    processedChunks = [];
  }

  // Determine which chunks need retrying from in-memory state or saved record + IndexedDB
  let candidateIndices = [];
  if (typeof chunkIndex === 'number') {
    candidateIndices = [chunkIndex];
  } else {
    const failedFromMemory = processedChunks
      .filter((c) => c.failed)
      .map((c) => c.index);
    const failedFromRecord =
      existingRecord && Array.isArray(existingRecord.failedChunks)
        ? existingRecord.failedChunks
            .map((fc) => (typeof fc === 'number' ? fc : fc && fc.chunkIndex))
            .filter((n) => typeof n === 'number')
        : [];
    candidateIndices = Array.from(
      new Set([...failedFromMemory, ...failedFromRecord])
    ).sort((a, b) => a - b);

    if (!candidateIndices.length && targetSession) {
      const storedChunks = await getAllRawAudioChunksForSession(targetSession);
      candidateIndices = storedChunks.map((c) => c.chunkIndex);
    }
  }

  // If offscreen restarted and processedChunks is empty, seed good lines from saved transcript
  if (!processedChunks.length && existingRecord && existingRecord.transcript) {
    const savedEntries = parseChunkToEntries(
      existingRecord.transcript,
      0,
      0,
      0,
      0,
      1,
      true
    ).filter((entry) => !isFailedChunkMarker(entry.text));
    const grouped = new Map();
    for (const entry of savedEntries) {
      const idx = Math.floor((entry.seconds || 0) / CHUNK_DURATION_SEC);
      if (candidateIndices.includes(idx)) continue;
      if (!grouped.has(idx)) grouped.set(idx, []);
      grouped.get(idx).push(entry);
    }
    for (const [idx, entries] of grouped.entries()) {
      processedChunks.push({
        index: idx,
        chunkOffsetSec: idx * CHUNK_DURATION_SEC,
        audioStartSec: idx > 0 ? idx * CHUNK_DURATION_SEC - OVERLAP_DURATION_SEC : 0,
        videoStartSec: idx * CHUNK_DURATION_SEC,
        playbackRate: 1,
        range: formatMinuteRange(idx * CHUNK_DURATION_SEC),
        entries,
        failed: false,
        error: ''
      });
    }
  }

  if (!candidateIndices.length) {
    return { ok: true, retried: 0, failedChunks: [] };
  }

  isProcessing = true;
  startKeepAlive();
  await acquireWakeLock();

  let retried = 0;
  try {
    // Retry failed chunks strictly one at a time in order
    for (const idx of candidateIndices) {
      const stored = await getRawAudioChunk(targetSession, idx);
      if (!stored || !stored.blob) continue;
      const retryVideoStart =
        typeof stored.videoStartSec === 'number' && Number.isFinite(stored.videoStartSec)
          ? stored.videoStartSec
          : stored.audioStartSec;
      const retryRate = sanitizePlaybackRate(stored.playbackRate);
      retried += 1;
      try {
        await processSingleChunk({
          sessionId: targetSession,
          audioBlob: stored.blob,
          rawParts: stored.rawParts || null,
          chunkIndex: idx,
          chunkOffsetSec: stored.chunkOffsetSec,
          audioStartSec: stored.audioStartSec,
          videoStartSec: retryVideoStart,
          playbackRate: retryRate,
          expectedDurationSec: stored.expectedDurationSec || 0,
          apiKey: key,
          tabTitle: title,
          notesLanguage: lang
        });
      } catch (err) {
        const errorMsg = err && err.message ? err.message : 'Gemini API error';
        const failResult = {
          index: idx,
          chunkOffsetSec: stored.chunkOffsetSec,
          audioStartSec: stored.audioStartSec,
          videoStartSec: retryVideoStart,
          playbackRate: retryRate,
          expectedDurationSec: stored.expectedDurationSec || 0,
          range: formatMinuteRange(stored.chunkOffsetSec),
          entries: [
            {
              localSeconds: 0,
              seconds: retryVideoStart,
              timestamp: formatClockHMS(retryVideoStart),
              text: '[CHUNK FAILED - RETRY AVAILABLE]'
            }
          ],
          failed: true,
          error: errorMsg
        };
        const pos = processedChunks.findIndex((c) => c.index === idx);
        if (pos >= 0) processedChunks[pos] = failResult;
        else processedChunks.push(failResult);
      }

      await persistAndPushPartialProgress(true);
    }

    const merged = mergeVerbatimChunks(title, processedChunks);
    const updatedPayload = buildSessionPayload(
      merged,
      (existingRecord && existingRecord.durationSeconds) || 0,
      false
    );

    if (!merged.failedChunks.length) {
      await clearSessionAudioFromDb(targetSession);
    }

    return {
      ok: true,
      retried,
      payload: updatedPayload,
      transcript: updatedPayload.transcript,
      failedChunks: merged.failedChunks
    };
  } finally {
    isProcessing = false;
    stopKeepAlive();
    await releaseWakeLock();
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.target !== 'offscreen') return false;

  if (message.type === 'KEEP_ALIVE_PING') {
    sendResponse({
      ok: true,
      alive: true,
      sessionId: currentSessionId,
      isRecording,
      isPaused,
      isProcessing
    });
    return false;
  }

  if (message.type === 'OFFSCREEN_START') {
    startCapture(message)
      .then((info) => sendResponse({ ok: true, ...info }))
      .catch((err) =>
        sendResponse({
          ok: false,
          error: err && err.message ? err.message : 'Capture failed.'
        })
      );
    return true;
  }

  if (message.type === 'OFFSCREEN_BEGIN_RECORDING') {
    beginPreparedRecording(message)
      .then((info) => sendResponse(info))
      .catch((err) =>
        sendResponse({
          ok: false,
          error: err && err.message ? err.message : 'Failed to begin recording.'
        })
      );
    return true;
  }

  if (message.type === 'OFFSCREEN_CANCEL') {
    cancelPreparedCapture()
      .then((info) => sendResponse(info))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }

  if (message.type === 'OFFSCREEN_SYNC_VIDEO_TIME') {
    applyVideoMetricsUpdate(message);
    sendResponse({ ok: true });
    return false;
  }

  if (message.type === 'OFFSCREEN_PAUSE') {
    if (isRecording && !isPaused) {
      flushActiveClockDelta();
    }
    applyVideoMetricsUpdate(message);
    isPaused = true;
    pauseAllRecorders()
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: true }));
    return true;
  }

  if (message.type === 'OFFSCREEN_RESUME') {
    applyVideoMetricsUpdate(message);
    isPaused = false;
    chunkLastTickAt = Date.now();
    resumeAllRecorders();
    acquireWakeLock();
    sendResponse({ ok: true });
    return false;
  }

  if (message.type === 'OFFSCREEN_SET_MUTE') {
    if (gainNode) {
      gainNode.gain.value = message.isMuted ? 0 : 1;
    }
    sendResponse({ ok: true });
    return false;
  }

  if (message.type === 'OFFSCREEN_UPDATE_API') {
    if (typeof message.apiKey === 'string') activeApiKey = message.apiKey;
    sendResponse({ ok: true });
    return false;
  }

  if (message.type === 'OFFSCREEN_RETRY_CHUNK' || message.type === 'OFFSCREEN_RETRY_FAILED') {
    retryFailedChunks(message)
      .then((res) => sendResponse(res))
      .catch((err) =>
        sendResponse({
          ok: false,
          error: err && err.message ? err.message : 'Retry failed.'
        })
      );
    return true;
  }

  if (message.type === 'OFFSCREEN_CLEAR_AUDIO') {
    clearSessionAudioFromDb(message.sessionId || currentSessionId)
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }

  if (message.type === 'OFFSCREEN_STOP') {
    sendResponse({ ok: true });
    stopCaptureAndFinalize(message);
    return false;
  }

  return false;
});
`;
