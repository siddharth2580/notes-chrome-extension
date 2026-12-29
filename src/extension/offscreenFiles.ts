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

export const PRE_ROLL_WORKLET_JS = `class PreRollProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs && inputs[0];
    const channel = input && input[0];
    if (channel && channel.length > 0) {
      const copy = new Float32Array(channel);
      this.port.postMessage(copy, [copy.buffer]);
    }
    return true;
  }
}

registerProcessor('pre-roll-processor', PreRollProcessor);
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
const PENDING_RETRY_INTERVAL_MS = 5 * 60 * 1000; // Auto-retry pending chunks every 5 minutes
const SILENCE_POLL_MS = 100; // Analyse tab audio every 100ms
const SILENCE_THRESHOLD_MS = 20 * 1000; // 20 continuous seconds of silence pauses recording
const SILENCE_RMS_THRESHOLD = 0.0045; // Sensitive threshold so quiet speech is not treated as silence
const PRE_ROLL_DURATION_SEC = 5; // Rolling 5-second audio buffer kept during silence so words are never cut
const PRE_ROLL_SAMPLE_RATE = 16000; // 16kHz mono 16-bit PCM WAV (5s = 160KB > 10KB standalone header)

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
let analyserNode = null;
let silenceBuffer = null;
let silencePollTimer = null;
let silenceStartedAtWall = null;
let silenceStartedVideoTime = 0;
let silentPausedAtVideoSec = 0;
let isSilentPaused = false;
let preRollProcessor = null;
let preRollSinkGain = null;
let preRollRing = new Float32Array(PRE_ROLL_SAMPLE_RATE * PRE_ROLL_DURATION_SEC);
let preRollWriteIdx = 0;
let preRollFilled = 0;
let preRollSampleCarry = 0;
let selectedAudioMimeType = 'audio/webm;codecs=opus';

// Dual-recorder state so every overlapping chunk is a 100% valid standalone WebM file
let primaryRecorderEntry = null;
let overlapRecorderEntry = null;

let isPrepared = false;
let isRecording = false;
let isPaused = false;
let isProcessing = false;
let isRollingChunk = false;
let isRetryingPending = false;
let pendingRetryTimer = null;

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
let activeOriginalTitle = '';
let activeSourceUrl = '';
let activeSourceHost = '';
let recordedVideoEndSec = 0; // Actual recorded video end time for dropping impossible tail lines
let cachedWebmHeaderBytes = null; // EBML header prefix from Chunk #1 to repair headerless fragments
let sessionRecordedRanges = [];
let sessionGaps = [];
let sessionRecordingEvents = [];
let lastRecordedTimeSec = 0;
let lastErrorKind = '';
let appendBaseEntries = [];
let pendingChunksMap = new Map(); // chunkIndex -> pending chunk metadata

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
    if (!isPrepared && !isRecording && !isProcessing && pendingChunksMap.size === 0) {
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
        pendingCount: pendingChunksMap.size,
        timestamp: Date.now()
      })
      .catch(() => {});
  }, KEEP_ALIVE_INTERVAL_MS);
}

// -------------------- Silence Detection & Rolling 5s Pre-Roll Buffer --------------------

function resetPreRollBuffer() {
  preRollWriteIdx = 0;
  preRollFilled = 0;
  preRollSampleCarry = 0;
}

function pushPcmToPreRoll(inputChannel, inputSampleRate) {
  if (!inputChannel || !inputChannel.length || !Number.isFinite(inputSampleRate) || inputSampleRate <= 0) {
    return;
  }
  const step = inputSampleRate / PRE_ROLL_SAMPLE_RATE;
  const maxLen = preRollRing.length;
  let pos = preRollSampleCarry;
  while (pos < inputChannel.length) {
    const idx = Math.floor(pos);
    preRollRing[preRollWriteIdx] = inputChannel[idx];
    preRollWriteIdx = (preRollWriteIdx + 1) % maxLen;
    if (preRollFilled < maxLen) preRollFilled += 1;
    pos += step;
  }
  preRollSampleCarry = pos - inputChannel.length;
}

function encodePcmToWavBlob(samples, sampleRate = PRE_ROLL_SAMPLE_RATE) {
  const count = samples ? samples.length : 0;
  const dataBytes = count * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);
  for (let i = 0; i < count; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] || 0));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

function extractAndEnqueuePreRoll(resumeVideoSec, gapStartSec) {
  const availableSec = preRollFilled / PRE_ROLL_SAMPLE_RATE;
  const maxGapSec = Math.max(0, resumeVideoSec - Math.max(0, gapStartSec));
  const rate = sanitizePlaybackRate(currentPlaybackRate);
  const actualPreRollSec = Math.min(
    PRE_ROLL_DURATION_SEC,
    availableSec,
    rate > 0 ? maxGapSec / rate : maxGapSec
  );
  const sampleCount = Math.floor(actualPreRollSec * PRE_ROLL_SAMPLE_RATE);

  if (sampleCount <= 0 || actualPreRollSec < MIN_CHUNK_DURATION_SEC) {
    resetPreRollBuffer();
    return { preRollSec: 0, gapCloseVideoTime: resumeVideoSec };
  }

  const maxLen = preRollRing.length;
  const startRead = (preRollWriteIdx - sampleCount + maxLen) % maxLen;
  const ordered = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    ordered[i] = preRollRing[(startRead + i) % maxLen];
  }
  resetPreRollBuffer();

  const preRollVideoSpan = actualPreRollSec * rate;
  const gapCloseVideoTime = Math.max(gapStartSec, resumeVideoSec - preRollVideoSpan);
  const wavBlob = encodePcmToWavBlob(ordered, PRE_ROLL_SAMPLE_RATE);

  if (wavBlob && wavBlob.size > MIN_CHUNK_BLOB_BYTES) {
    const preRollIdx = nextChunkIndex;
    nextChunkIndex += 1;
    enqueueAudioChunk(
      wavBlob,
      preRollIdx,
      Math.floor(gapCloseVideoTime),
      Math.floor(gapCloseVideoTime),
      false,
      gapCloseVideoTime,
      rate,
      actualPreRollSec,
      [wavBlob],
      true
    );
    return { preRollSec: actualPreRollSec, gapCloseVideoTime };
  }

  return { preRollSec: 0, gapCloseVideoTime: resumeVideoSec };
}

function stopSilenceDetector() {
  if (silencePollTimer) {
    clearInterval(silencePollTimer);
    silencePollTimer = null;
  }
  silenceStartedAtWall = null;
  silenceStartedVideoTime = 0;
  silentPausedAtVideoSec = 0;
  isSilentPaused = false;
  resetPreRollBuffer();
}

function resetSilenceWindow() {
  silenceStartedAtWall = null;
  silenceStartedVideoTime = 0;
}

function startSilenceDetector() {
  if (silencePollTimer) return;
  if (!analyserNode) return;
  if (!silenceBuffer || silenceBuffer.length !== analyserNode.fftSize) {
    silenceBuffer = new Float32Array(analyserNode.fftSize);
  }
  silencePollTimer = setInterval(() => {
    if (!analyserNode || !isRecording) {
      resetSilenceWindow();
      return;
    }
    // Only evaluate silence while actively recording OR while paused due to silence
    if (isPaused && !isSilentPaused) {
      resetSilenceWindow();
      return;
    }
    if (isRollingChunk) return;

    analyserNode.getFloatTimeDomainData(silenceBuffer);
    let sumSq = 0;
    for (let i = 0; i < silenceBuffer.length; i++) {
      const sample = silenceBuffer[i];
      sumSq += sample * sample;
    }
    const rms = Math.sqrt(sumSq / silenceBuffer.length);
    const hasAudio = rms >= SILENCE_RMS_THRESHOLD;

    if (isSilentPaused) {
      if (hasAudio) {
        const resumeVideoSec = estimateCurrentVideoTimeSec();
        const gapStartSec = silentPausedAtVideoSec || Math.max(0, resumeVideoSec - PRE_ROLL_DURATION_SEC);
        const { preRollSec, gapCloseVideoTime } = extractAndEnqueuePreRoll(resumeVideoSec, gapStartSec);
        isSilentPaused = false;
        silentPausedAtVideoSec = 0;
        resetSilenceWindow();
        chrome.runtime
          .sendMessage({
            type: 'SILENCE_EVENT',
            event: 'silent_end',
            videoTime: resumeVideoSec,
            gapCloseVideoTime,
            preRollSec
          })
          .catch(() => {});
      }
      return;
    }

    if (hasAudio) {
      resetSilenceWindow();
      return;
    }

    const now = Date.now();
    if (silenceStartedAtWall === null) {
      silenceStartedAtWall = now;
      silenceStartedVideoTime = estimateCurrentVideoTimeSec();
      return;
    }

    if (now - silenceStartedAtWall >= SILENCE_THRESHOLD_MS) {
      const startedAtSec = silenceStartedVideoTime;
      const currentSec = estimateCurrentVideoTimeSec();
      isSilentPaused = true;
      silentPausedAtVideoSec = startedAtSec;
      silenceStartedAtWall = null;
      resetPreRollBuffer();
      chrome.runtime
        .sendMessage({
          type: 'SILENCE_EVENT',
          event: 'silent_start',
          silenceStartVideoTime: startedAtSec,
          videoTime: currentSec
        })
        .catch(() => {});
    }
  }, SILENCE_POLL_MS);
}

// -------------------- API Error Classification & Pending Retry Timer --------------------

function classifyGeminiError(err, statusCode) {
  const code = Number(statusCode || (err && err.statusCode) || 0);
  const msg = String((err && err.message) || err || '').toLowerCase();
  if (
    code === 401 ||
    code === 403 ||
    msg.includes('api_key_invalid') ||
    msg.includes('invalid api key') ||
    msg.includes('api key not valid') ||
    msg.includes('permission_denied') ||
    msg.includes('unauthenticated')
  ) {
    return 'auth';
  }
  if (
    code === 429 ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit')
  ) {
    return 'quota';
  }
  if (
    code === 500 ||
    code === 502 ||
    code === 503 ||
    code === 504 ||
    msg.includes('503') ||
    msg.includes('502') ||
    msg.includes('504') ||
    msg.includes('overloaded') ||
    msg.includes('high demand') ||
    msg.includes('unavailable')
  ) {
    return 'provider';
  }
  if (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network') ||
    msg.includes('offline') ||
    msg.includes('err_')
  ) {
    return 'network';
  }
  return 'unknown';
}

const REAL_PENDING_ERROR_KINDS = new Set(['quota', 'provider', 'auth', 'network']);

function isRealPendingError(err, statusCode) {
  if (!err && !statusCode) return false;
  if (typeof err === 'string' && REAL_PENDING_ERROR_KINDS.has(err)) {
    return true;
  }
  const explicitKind =
    err && typeof err === 'object' && typeof err.errorKind === 'string'
      ? err.errorKind
      : '';
  if (explicitKind && REAL_PENDING_ERROR_KINDS.has(explicitKind)) {
    return true;
  }
  return REAL_PENDING_ERROR_KINDS.has(classifyGeminiError(err, statusCode));
}

function isRealPendingEntry(item) {
  if (!item) return false;
  if (item.noSpeech || item.status === 'completed (no speech)' || item.status === 'no_speech') {
    return false;
  }
  if (typeof item.errorKind === 'string' && item.errorKind) {
    return REAL_PENDING_ERROR_KINDS.has(item.errorKind);
  }
  return isRealPendingError(item.error || '', item.statusCode || 0);
}

function isChunkCoveredBySilentOrPausedGap(videoStartSec, videoEndSec, gaps = sessionGaps) {
  const start = Number(videoStartSec);
  const end = Number(videoEndSec);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start + 0.5) {
    return false;
  }
  const gapList = Array.isArray(gaps) ? gaps : [];
  if (!gapList.length) return false;
  const coveringTypes = new Set(['silent', 'paused', 'frozen', 'ad', 'skipped']);
  const clipped = [];
  for (const g of gapList) {
    if (!g || !coveringTypes.has(g.type)) continue;
    const gf = Number(g.from);
    const gt = Number(g.to);
    if (!Number.isFinite(gf) || !Number.isFinite(gt) || gt <= gf) continue;
    const lo = Math.max(start, gf);
    const hi = Math.min(end, gt);
    if (hi > lo) clipped.push({ from: lo, to: hi });
  }
  if (!clipped.length) return false;
  clipped.sort((a, b) => a.from - b.from);
  let coveredSec = 0;
  let curFrom = clipped[0].from;
  let curTo = clipped[0].to;
  for (let i = 1; i < clipped.length; i++) {
    if (clipped[i].from <= curTo + 0.5) {
      curTo = Math.max(curTo, clipped[i].to);
    } else {
      coveredSec += curTo - curFrom;
      curFrom = clipped[i].from;
      curTo = clipped[i].to;
    }
  }
  coveredSec += curTo - curFrom;
  const span = end - start;
  return coveredSec >= span * 0.95 || span - coveredSec <= 1;
}

async function measureAudioBlobActivity(blob) {
  try {
    if (!blob || !blob.size || typeof blob.arrayBuffer !== 'function') {
      return { isAlmostSilent: false, skippedCheck: true };
    }
    const AudioCtx =
      typeof AudioContext !== 'undefined'
        ? AudioContext
        : typeof webkitAudioContext !== 'undefined'
          ? webkitAudioContext
          : null;
    if (!AudioCtx) {
      return { isAlmostSilent: false, skippedCheck: true };
    }
    const arrayBuf = await blob.arrayBuffer();
    if (!arrayBuf || !arrayBuf.byteLength) {
      return { isAlmostSilent: true, overallRms: 0, maxFrameRms: 0, activeFrameRatio: 0 };
    }
    const tempCtx = new AudioCtx();
    try {
      const decoded = await tempCtx.decodeAudioData(arrayBuf.slice(0));
      const sampleRate = decoded.sampleRate || 16000;
      const frameSize = Math.max(1, Math.floor(sampleRate * 0.1));
      const totalSamples = decoded.length || 0;
      if (!totalSamples) {
        return { isAlmostSilent: true, overallRms: 0, maxFrameRms: 0, activeFrameRatio: 0 };
      }
      const channels = [];
      for (let c = 0; c < decoded.numberOfChannels; c++) {
        channels.push(decoded.getChannelData(c));
      }
      let totalSumSq = 0;
      let maxFrameRms = 0;
      let activeFrames = 0;
      let totalFrames = 0;
      for (let offset = 0; offset < totalSamples; offset += frameSize) {
        const len = Math.min(frameSize, totalSamples - offset);
        let frameSumSq = 0;
        for (let i = 0; i < len; i++) {
          let mono = 0;
          for (let c = 0; c < channels.length; c++) {
            mono += channels[c][offset + i] || 0;
          }
          mono /= channels.length;
          frameSumSq += mono * mono;
        }
        totalSumSq += frameSumSq;
        const frameRms = Math.sqrt(frameSumSq / len);
        if (frameRms > maxFrameRms) maxFrameRms = frameRms;
        if (frameRms >= SILENCE_RMS_THRESHOLD) activeFrames += 1;
        totalFrames += 1;
      }
      const overallRms = Math.sqrt(totalSumSq / totalSamples);
      const activeFrameRatio = totalFrames > 0 ? activeFrames / totalFrames : 0;
      const isAlmostSilent =
        (activeFrameRatio < 0.01 && maxFrameRms < SILENCE_RMS_THRESHOLD * 2) ||
        overallRms < 0.0012;
      return { isAlmostSilent, overallRms, maxFrameRms, activeFrameRatio };
    } finally {
      try {
        await tempCtx.close();
      } catch (_) {}
    }
  } catch (_) {
    return { isAlmostSilent: false, skippedCheck: true };
  }
}

function getPendingChunksArray() {
  return Array.from(pendingChunksMap.values())
    .filter(isRealPendingEntry)
    .sort((a, b) => a.chunkIndex - b.chunkIndex);
}

function stopPendingRetryTimer() {
  if (pendingRetryTimer) {
    clearInterval(pendingRetryTimer);
    pendingRetryTimer = null;
  }
}

function ensurePendingRetryTimer() {
  if (pendingChunksMap.size === 0) {
    stopPendingRetryTimer();
    return;
  }
  if (pendingRetryTimer) return;
  pendingRetryTimer = setInterval(() => {
    if (pendingChunksMap.size === 0) {
      stopPendingRetryTimer();
      return;
    }
    if (isRetryingPending || isProcessing || !activeApiKey) return;
    runAutoPendingRetry();
  }, PENDING_RETRY_INTERVAL_MS);
}

function emitPendingChunksUpdated(errorKind = '', errorMsg = '') {
  const pending = getPendingChunksArray();
  if (errorKind) lastErrorKind = errorKind;
  if (pending.length === 0) {
    lastErrorKind = '';
    stopPendingRetryTimer();
  } else {
    ensurePendingRetryTimer();
  }
  chrome.runtime
    .sendMessage({
      type: 'PENDING_CHUNKS_UPDATED',
      sessionId: currentSessionId,
      recordId: currentRecordId,
      pendingChunks: pending,
      errorKind: pending.length > 0 ? lastErrorKind || errorKind : '',
      error: errorMsg || ''
    })
    .catch(() => {});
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
  videoEndSec,
  playbackRate,
  expectedDurationSec,
  rawParts,
  status = 'pending'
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
  const safeVideoEnd =
    typeof videoEndSec === 'number' && Number.isFinite(videoEndSec) && videoEndSec >= safeVideoStart
      ? videoEndSec
      : safeVideoStart + safeExpectedDur * safeRate;
  const safeParts = Array.isArray(rawParts) && rawParts.length > 0 ? rawParts : null;
  rawAudioBlobs.set(chunkIndex, {
    sessionId,
    chunkIndex,
    chunkOffsetSec,
    audioStartSec,
    videoStartSec: safeVideoStart,
    videoEndSec: safeVideoEnd,
    playbackRate: safeRate,
    expectedDurationSec: safeExpectedDur,
    rawParts: safeParts,
    mimeType: audioBlob.type || selectedAudioMimeType,
    blob: audioBlob,
    status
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
        videoEndSec: safeVideoEnd,
        playbackRate: safeRate,
        expectedDurationSec: safeExpectedDur,
        mimeType: audioBlob.type || selectedAudioMimeType,
        blob: audioBlob,
        status,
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

async function deleteRawAudioChunkFromDb(sessionId, chunkIndex) {
  const mem = rawAudioBlobs.get(chunkIndex);
  if (mem && (!sessionId || mem.sessionId === sessionId)) {
    rawAudioBlobs.delete(chunkIndex);
  }
  if (!sessionId || typeof chunkIndex !== 'number') return;
  try {
    const db = await openAudioDb();
    await new Promise((resolve) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
      tx.objectStore(AUDIO_STORE_NAME).delete(\`\${sessionId}::\${chunkIndex}\`);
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

async function clearSessionAudioFromDb(sessionId, skipPending = true) {
  const pendingSet = skipPending
    ? new Set(Array.from(pendingChunksMap.keys()))
    : new Set();
  for (const [idx, item] of rawAudioBlobs.entries()) {
    if ((!sessionId || item.sessionId === sessionId) && !pendingSet.has(idx)) {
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
          const idxStr = String(k).split('::')[1];
          const idxNum = Number(idxStr);
          if (skipPending && Number.isFinite(idxNum) && pendingSet.has(idxNum)) continue;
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

function hasWavMagicBytes(bytes) {
  return (
    bytes &&
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x41 && // A
    bytes[10] === 0x56 && // V
    bytes[11] === 0x45 // E
  );
}

async function checkBlobHasWebmHeader(blob) {
  const head = await readBlobHeadBytes(blob, 16);
  if (!head) return true; // Non-standard Blob mock in tests without slice().arrayBuffer()
  if (blob && typeof blob.type === 'string' && blob.type.toLowerCase().includes('wav')) {
    return hasWavMagicBytes(head);
  }
  return hasWebmMagicBytes(head) || hasWavMagicBytes(head);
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

function isNotRecordedMarker(text) {
  const trimmed = String(text || '').trim();
  return /^\\[NOT RECORDED\\s+\\d{2}:\\d{2}:\\d{2}\\s*-\\s*\\d{2}:\\d{2}:\\d{2}\\s*:/i.test(trimmed);
}

function getGapMarkerReason(type) {
  if (type === 'paused') return 'video paused';
  if (type === 'frozen') return 'video froze';
  if (type === 'ad') return 'ad';
  if (type === 'silent') return 'no speech or break';
  if (type === 'skipped') return 'skipped';
  return '';
}

function normalizeRanges(ranges) {
  const clean = (Array.isArray(ranges) ? ranges : [])
    .map((r) => ({
      from: Math.max(0, Number(r && r.from) || 0),
      to: Math.max(0, Number(r && r.to) || 0)
    }))
    .filter((r) => r.to > r.from + 0.4)
    .sort((a, b) => a.from - b.from);
  const merged = [];
  for (const r of clean) {
    if (!merged.length || r.from > merged[merged.length - 1].to + 1.5) {
      merged.push({ ...r });
    } else {
      merged[merged.length - 1].to = Math.max(merged[merged.length - 1].to, r.to);
    }
  }
  return merged;
}

function buildGapMarkerEntries(gaps) {
  const seen = new Set();
  const markers = [];
  for (const gap of Array.isArray(gaps) ? gaps : []) {
    if (!gap || !gap.type) continue;
    const reason = getGapMarkerReason(gap.type);
    if (!reason) continue; // rewound / rewound-wait is display-only
    const fromSec = Math.max(0, Math.floor(Number(gap.from) || 0));
    const toSec = Math.max(fromSec, Math.floor(Number(gap.to) || 0));
    if (toSec <= fromSec && gap.type !== 'frozen' && gap.type !== 'ad') continue;
    const fromHMS = formatClockHMS(fromSec);
    const toHMS = formatClockHMS(toSec);
    const text = \`[NOT RECORDED \${fromHMS} - \${toHMS}: \${reason}]\`;
    const key = \`\${fromHMS}|\${toHMS}|\${gap.type}\`;
    if (seen.has(key)) continue;
    seen.add(key);
    markers.push({
      seconds: fromSec,
      timestamp: fromHMS,
      isGapMarker: true,
      gapType: gap.type,
      text
    });
  }
  return markers;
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
  if (isNotRecordedMarker(trimmed)) {
    return trimmed;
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
  if (isNotRecordedMarker(stripped) || /^\\[not\\s+recorded\\b.*\\]$/i.test(stripped)) {
    return true;
  }
  return /^(?:\\[\\s*(?:music|applause|laughter|laughing|silence|cheering|sound|audio|sfx|noise|singing|instrumental|background\\s+music|inaudible|ambient|coughing|sigh|chuckle|gasp|blank_audio|not\\s+recorded)\\s*\\]|\\(\\s*(?:music|applause|laughter|silence|cheering|noise|singing|instrumental|background\\s+music|inaudible|not\\s+recorded)\\s*\\))(?:\\s*(?:\\[\\s*(?:music|applause|laughter|laughing|silence|cheering|sound|audio|sfx|noise|singing|instrumental|background\\s+music|inaudible|ambient|coughing|sigh|chuckle|gasp|blank_audio|not\\s+recorded)\\s*\\]|\\(\\s*(?:music|applause|laughter|silence|cheering|noise|singing|instrumental|background\\s+music|inaudible|not\\s+recorded)\\s*\\)))*$/i.test(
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
    return {
      valid: true,
      noSpeech: true,
      reason: 'completed (no speech)',
      firstTimestamp: '',
      lastTimestamp: '',
      musicOnlyCount: 0,
      maxTimestampSec: 0
    };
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

  if (
    musicOnlyCount > MAX_MUSIC_ONLY_LINES &&
    (validSpeechLines > 0 || (maxAllowedSec > 0 && maxTimestampSec > maxAllowedSec))
  ) {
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
      valid: true,
      noSpeech: true,
      reason: 'completed (no speech)',
      firstTimestamp,
      lastTimestamp,
      musicOnlyCount,
      maxTimestampSec
    };
  }

  return {
    valid: true,
    noSpeech: false,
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
  const seenMarkers = new Set();
  for (const entry of entries) {
    if (!entry) continue;
    const rawBody = String(entry.text || '')
      .replace(/\\r\\n/g, ' ')
      .replace(/\\n+/g, ' ')
      .replace(/\\s{2,}/g, ' ')
      .trim();
    const isFailed = isFailedChunkMarker(rawBody);
    const isMarker = Boolean(entry.isGapMarker) || isNotRecordedMarker(rawBody);
    const text = isFailed
      ? '[CHUNK FAILED - RETRY AVAILABLE]'
      : isMarker
        ? rawBody
        : cleanTranscriptText(rawBody);
    if (!text) continue;
    if (!isFailed && !isMarker && isSoundEffectOnlyLine(text)) continue;
    // Always output strictly ONE timestamp per line (failed/not-recorded markers always use [HH:MM:SS])
    const timestamp = isFailed || isMarker
      ? formatClockHMS(entry.seconds || 0)
      : formatClock(entry.seconds || 0, forceHours);
    if (isMarker) {
      const mKey = \`\${timestamp}|\${text}\`;
      if (seenMarkers.has(mKey)) continue;
      seenMarkers.add(mKey);
    }
    cleaned.push(\`[\${timestamp}] \${text}\`);
  }
  return cleaned
    .join('\\n')
    .replace(/\\n{2,}/g, '\\n')
    .trim();
}

function mergeVerbatimChunks(tabTitle, chunks, maxVideoEndSec) {
  const sorted = [...chunks].sort((a, b) => {
    const va =
      typeof a.videoStartSec === 'number' && Number.isFinite(a.videoStartSec)
        ? a.videoStartSec
        : Number(a.audioStartSec) || 0;
    const vb =
      typeof b.videoStartSec === 'number' && Number.isFinite(b.videoStartSec)
        ? b.videoStartSec
        : Number(b.audioStartSec) || 0;
    if (va !== vb) return va - vb;
    return a.index - b.index;
  });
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
    } else if (chunk.isPreRoll) {
      mergedEntries.push(...convertedEntries);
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

  // Include any previously saved entries when continuing an existing session (D5)
  const baseEntries = Array.isArray(appendBaseEntries)
    ? appendBaseEntries.filter((e) => e && !isFailedChunkMarker(e.text) && !isNotRecordedMarker(e.text))
    : [];
  const gapMarkers = buildGapMarkerEntries(sessionGaps);

  // Merge base entries + new chunk entries + gap markers cleanly on the video timeline
  const combined = [...baseEntries, ...mergedEntries, ...gapMarkers].sort((a, b) => {
    const sa = Number(a && a.seconds) || 0;
    const sb = Number(b && b.seconds) || 0;
    if (sa !== sb) return sa - sb;
    const ma = a && a.isGapMarker ? 1 : 0;
    const mb = b && b.isGapMarker ? 1 : 0;
    return ma - mb;
  });

  // Deduplicate adjacent identical non-marker speech entries (important on retry/continue)
  const finalEntries = [];
  for (const item of combined) {
    if (!item) continue;
    if (!item.isGapMarker && !isFailedChunkMarker(item.text) && finalEntries.length > 0) {
      const prev = finalEntries[finalEntries.length - 1];
      if (
        prev &&
        !prev.isGapMarker &&
        !isFailedChunkMarker(prev.text) &&
        Math.abs((prev.seconds || 0) - (item.seconds || 0)) <= 2 &&
        linesAreDuplicates(prev.text, item.text)
      ) {
        continue;
      }
    }
    finalEntries.push(item);
  }

  const maxEntrySec = finalEntries.reduce(
    (max, entry) => Math.max(max, Number(entry && entry.seconds) || 0),
    0
  );
  const useHoursFormat =
    knownVideoDurationSec > 3600 ||
    recordedUntilSec > 3600 ||
    resolvedMaxEndSec > 3600 ||
    maxEntrySec >= 3600;

  const fullTranscript = postProcessEntries(finalEntries, useHoursFormat);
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
      videoEndSec:
        typeof c.videoEndSec === 'number' && Number.isFinite(c.videoEndSec)
          ? c.videoEndSec
          : (typeof c.videoStartSec === 'number' ? c.videoStartSec : c.audioStartSec) +
            (c.expectedDurationSec || 0) * sanitizePlaybackRate(c.playbackRate),
      playbackRate: sanitizePlaybackRate(c.playbackRate),
      expectedDurationSec: c.expectedDurationSec || 0,
      error: c.error || 'Gemini API error',
      errorKind: c.errorKind || classifyGeminiError(c.error, 0)
    }));

  const resolvedTitle =
    tabTitle && tabTitle !== 'Online Class' ? tabTitle : 'Recorded Lecture';

  return {
    title: resolvedTitle,
    transcript: fullTranscript,
    failedChunks
  };
}

function isGenericSessionTitle(raw) {
  const t = String(raw || '').trim().toLowerCase();
  if (!t || t.length < 2) return true;
  return new Set([
    'online class', 'online class transcript', 'untitled', 'untitled class',
    'recorded lecture', 'home', 'dashboard', 'course', 'courses', 'lesson',
    'lecture', 'player', 'video', 'watch', 'live', 'class'
  ]).has(t);
}

function getSafeSessionTitle(fallback) {
  for (const c of [activeOriginalTitle, activeTabTitle, fallback]) {
    const t = typeof c === 'string' ? c.trim() : '';
    if (t) return t;
  }
  return 'Online Class';
}

function buildSessionPayload(merged, durationSeconds, isPartial) {
  const pendingList = getPendingChunksArray();
  const realFailedChunks = (merged.failedChunks || []).filter(isRealPendingEntry);
  const hasPending = pendingList.length > 0 || realFailedChunks.length > 0;
  const resolvedDuration =
    durationSeconds ||
    (recordedUntilSec > 0 ? Math.max(1, Math.round(recordedUntilSec)) : 0) ||
    Math.max(1, Math.round(totalActiveMsRecorded / 1000));
  const successfulEnds = processedChunks
    .filter((c) => !c.failed)
    .map((c) => {
      const start = Number(c.videoStartSec) || 0;
      const dur = Number(c.expectedDurationSec) || 0;
      const rate = sanitizePlaybackRate(c.playbackRate);
      return Number(c.videoEndSec) || start + dur * rate;
    });
  const computedLastRecorded = Math.max(
    lastRecordedTimeSec || 0,
    ...successfulEnds,
    0
  );
  const sessionTitle =
    typeof activeOriginalTitle === 'string' && activeOriginalTitle.trim()
      ? activeOriginalTitle.trim()
      : getSafeSessionTitle(merged && merged.title);
  if (!activeOriginalTitle && sessionTitle) {
    activeOriginalTitle = sessionTitle;
  }
  return {
    id: currentRecordId || \`transcript-\${currentSessionId || Date.now()}\`,
    sessionId: currentSessionId,
    title: sessionTitle,
    originalTitle: sessionTitle,
    tabTitle: sessionTitle,
    sourceUrl: activeSourceUrl || '',
    sourceHost: activeSourceHost || '',
    createdAt: currentCreatedAt || new Date().toISOString(),
    durationSeconds: resolvedDuration,
    provider: 'Gemini 2.5 Flash',
    language: activeNotesLanguage === 'english' ? 'english' : 'hinglish',
    chunksCount: Math.max(1, processedChunks.length),
    failedChunks: realFailedChunks,
    pendingChunks: pendingList,
    status: hasPending ? 'incomplete' : 'complete',
    lastRecordedTime: Math.round(computedLastRecorded),
    continueFromSec: Math.round(Math.max(computedLastRecorded, recordedUntilSec || 0)),
    recordedRanges: normalizeRanges(sessionRecordedRanges),
    gaps: Array.isArray(sessionGaps) ? [...sessionGaps] : [],
    recordingEvents: Array.isArray(sessionRecordingEvents) ? [...sessionRecordingEvents] : [],
    errorKind: hasPending ? lastErrorKind || '' : '',
    isPartial: Boolean(isPartial),
    transcript: merged.transcript,
    source: 'extension'
  };
}

function hasSpokenTranscriptText(transcript) {
  const raw = String(transcript || '').trim();
  if (!raw) return false;
  const lines = raw.split(/\\r?\\n/);
  for (const line of lines) {
    let body = line.trim();
    if (!body) continue;
    if (/^TITLE\\s*:/i.test(body)) continue;
    body = stripExtraLeadingTimestamps(body).trim();
    if (!body) continue;
    if (isNotRecordedMarker(body) || /^\\[not\\s+recorded\\b.*\\]$/i.test(body)) continue;
    if (isFailedChunkMarker(body)) continue;
    if (isOnlySpeakerLabel(body)) continue;
    if (isSoundEffectOnlyLine(body)) continue;
    return true;
  }
  return false;
}

async function persistAndPushPartialProgress(isPartial) {
  if (!processedChunks.length) return null;
  const merged = mergeVerbatimChunks(activeTabTitle, processedChunks);
  const payload = buildSessionPayload(merged, 0, isPartial);
  const hasSpeech = hasSpokenTranscriptText(payload.transcript);
  const hasRealPending = Array.isArray(payload.pendingChunks) && payload.pendingChunks.length > 0;

  if (!hasSpeech && !hasRealPending) {
    return null;
  }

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
    lastError.statusCode = resp.status;
    lastError.errorKind = classifyGeminiError(lastError, resp.status);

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
          if (validation.noSpeech) {
            return {
              text: '',
              noSpeech: true,
              status: 'completed (no speech)',
              model,
              retried: totalAttempts > 1,
              retryCount: Math.max(0, totalAttempts - 1),
              firstTimestamp: validation.firstTimestamp,
              lastTimestamp: validation.lastTimestamp
            };
          }
          return {
            text: rawText,
            noSpeech: false,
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
      lastError.statusCode = resp.status;
      lastError.errorKind = classifyGeminiError(lastError, resp.status);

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
  if (!finalErr.errorKind) {
    finalErr.errorKind = classifyGeminiError(finalErr, finalErr.statusCode);
  }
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
      const ext = mimeType.includes('wav') ? 'wav' : 'webm';
      uploadedFile = await uploadToGeminiFileApi(
        apiKey,
        audioBlob,
        mimeType,
        \`notes-chunk-\${chunkNum}.\${ext}\`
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
  isFinalChunk = false,
  isPreRoll = false
}) {
  const chunkNum = chunkIndex + 1;
  const safeRate = sanitizePlaybackRate(playbackRate);
  const safeVideoStart =
    typeof videoStartSec === 'number' && Number.isFinite(videoStartSec) && videoStartSec >= 0
      ? videoStartSec
      : audioStartSec;
  const estimatedEndSec = Math.max(
    safeVideoStart,
    safeVideoStart + (Number(expectedDurationSec) || 0) * safeRate
  );

  // Helper to mark a silent / empty / gap-only chunk as completed (no speech)
  async function completeChunkNoSpeech(reasonLabel, endSecOverride) {
    const endSec = Math.max(safeVideoStart, Number(endSecOverride) || estimatedEndSec);
    const chunkResult = {
      index: chunkIndex,
      chunkOffsetSec,
      audioStartSec,
      videoStartSec: safeVideoStart,
      videoEndSec: endSec,
      playbackRate: safeRate,
      expectedDurationSec: Number(expectedDurationSec) || 0,
      range: formatMinuteRange(chunkOffsetSec),
      entries: [],
      isPreRoll: Boolean(isPreRoll),
      failed: false,
      noSpeech: true,
      status: 'completed (no speech)',
      error: '',
      errorKind: ''
    };
    const existingIdx = processedChunks.findIndex((c) => c.index === chunkIndex);
    if (existingIdx >= 0) {
      processedChunks[existingIdx] = chunkResult;
    } else {
      processedChunks.push(chunkResult);
    }
    if (endSec > lastRecordedTimeSec) {
      lastRecordedTimeSec = endSec;
    }
    const wasPending = pendingChunksMap.has(chunkIndex);
    pendingChunksMap.delete(chunkIndex);
    await deleteRawAudioChunkFromDb(sessionId, chunkIndex);
    if (wasPending) {
      emitPendingChunksUpdated('', '');
    }
    console.log('[Notes Chunk Debug]', {
      chunkIndex,
      status: 'completed (no speech)',
      reason: reasonLabel || 'no speech'
    });
    reportProgress(\`Chunk #\${chunkNum} completed (no speech)\`, {
      chunksProcessed: processedChunks.filter((c) => !c.failed).length,
      bannerMessage: \`Chunk #\${chunkNum} completed (no speech).\`
    });
    return chunkResult;
  }

  // If the chunk covers only a silent/paused/frozen/ad/skipped gap, skip the API call
  if (isChunkCoveredBySilentOrPausedGap(safeVideoStart, estimatedEndSec, sessionGaps)) {
    return await completeChunkNoSpeech('covered by silent/paused gap', estimatedEndSec);
  }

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
  const chunkVideoEndSec = Math.max(
    safeVideoStart,
    safeVideoStart + (blobCheck.expectedDurationSec || chunkDurationSec || 0) * safeRate
  );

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

  // Check audio level before sending to Gemini; if almost entirely silent, skip API call
  const audioActivity = await measureAudioBlobActivity(usableBlob);
  if (audioActivity && audioActivity.isAlmostSilent) {
    return await completeChunkNoSpeech('audio almost silent', chunkVideoEndSec);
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

  if (genResult && genResult.noSpeech) {
    return await completeChunkNoSpeech('completed (no speech)', chunkVideoEndSec);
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

  if (!entries.length) {
    return await completeChunkNoSpeech('empty parsed transcript', chunkVideoEndSec);
  }

  const chunkResult = {
    index: chunkIndex,
    chunkOffsetSec,
    audioStartSec,
    videoStartSec: safeVideoStart,
    videoEndSec: chunkVideoEndSec,
    playbackRate: safeRate,
    expectedDurationSec: blobCheck.expectedDurationSec,
    range: formatMinuteRange(chunkOffsetSec),
    entries,
    isPreRoll: Boolean(isPreRoll),
    failed: false,
    noSpeech: false,
    status: 'completed',
    error: '',
    errorKind: ''
  };

  const existingIdx = processedChunks.findIndex((c) => c.index === chunkIndex);
  if (existingIdx >= 0) {
    processedChunks[existingIdx] = chunkResult;
  } else {
    processedChunks.push(chunkResult);
  }
  if (chunkVideoEndSec > lastRecordedTimeSec) {
    lastRecordedTimeSec = chunkVideoEndSec;
  }

  // D7: Remove audio from device immediately once its transcript is saved
  const wasPending = pendingChunksMap.has(chunkIndex);
  pendingChunksMap.delete(chunkIndex);
  await deleteRawAudioChunkFromDb(sessionId, chunkIndex);
  if (wasPending) {
    emitPendingChunksUpdated('', '');
  }

  reportProgress(\`Chunk #\${chunkNum} transcribed\`, {
    chunksProcessed: processedChunks.filter((c) => !c.failed).length,
    bannerMessage: \`Chunk #\${chunkNum} verbatim transcript saved (\${processedChunks.filter((c) => !c.failed).length} processed).\`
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
  rawParts = null,
  isPreRoll = false
) {
  if (!audioBlob || !audioBlob.size) return;

  const sessionSnap = currentSessionId;
  const recordSnap = currentRecordId;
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
  const safeVideoEnd = safeVideoStart + safeExpectedDur * safeRate;
  const chunkNum = chunkIndex + 1;

  // Strictly one chunk at a time, in order, with 2s spacing between Gemini requests
  chunkQueue = chunkQueue.then(async () => {
    // D1: ALWAYS save audio chunk to IndexedDB with video-time range BEFORE sending to Gemini
    await saveRawAudioChunkToDb(
      sessionSnap,
      chunkIndex,
      chunkOffsetSec,
      audioStartSec,
      audioBlob,
      safeVideoStart,
      safeVideoEnd,
      safeRate,
      safeExpectedDur,
      rawParts,
      'pending'
    );

    const liveKey = activeApiKey || keySnap;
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
        apiKey: liveKey,
        tabTitle: titleSnap,
        notesLanguage: langSnap,
        isFinalChunk,
        isPreRoll
      });
    } catch (err) {
      const errorMsg = err && err.message ? err.message : 'Gemini API error';
      const errorKind = classifyGeminiError(err, err && err.statusCode);
      if (!isRealPendingError(err, err && err.statusCode)) {
        const noSpeechResult = {
          index: chunkIndex,
          chunkOffsetSec,
          audioStartSec,
          videoStartSec: safeVideoStart,
          videoEndSec: safeVideoEnd,
          playbackRate: safeRate,
          expectedDurationSec: safeExpectedDur,
          range: formatMinuteRange(chunkOffsetSec),
          entries: [],
          isPreRoll: Boolean(isPreRoll),
          failed: false,
          noSpeech: true,
          status: 'completed (no speech)',
          error: '',
          errorKind: ''
        };
        const existingIdx = processedChunks.findIndex((c) => c.index === chunkIndex);
        if (existingIdx >= 0) {
          processedChunks[existingIdx] = noSpeechResult;
        } else {
          processedChunks.push(noSpeechResult);
        }
        pendingChunksMap.delete(chunkIndex);
        await deleteRawAudioChunkFromDb(sessionSnap, chunkIndex);
        reportProgress(\`Chunk #\${chunkNum} completed (no speech)\`, {
          chunksProcessed: processedChunks.filter((c) => !c.failed).length,
          bannerMessage: \`Chunk #\${chunkNum} completed (no speech).\`
        });
      } else {
        const prevPending = pendingChunksMap.get(chunkIndex);
        pendingChunksMap.set(chunkIndex, {
          sessionId: sessionSnap,
          recordId: recordSnap,
          chunkIndex,
          chunkOffsetSec,
          audioStartSec,
          videoStartSec: safeVideoStart,
          videoEndSec: safeVideoEnd,
          playbackRate: safeRate,
          expectedDurationSec: safeExpectedDur,
          status: 'pending',
          error: errorMsg,
          errorKind,
          attempts: (prevPending ? prevPending.attempts : 0) + 1,
          updatedAt: Date.now()
        });

        const failResult = {
          index: chunkIndex,
          chunkOffsetSec,
          audioStartSec,
          videoStartSec: safeVideoStart,
          videoEndSec: safeVideoEnd,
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
          error: errorMsg,
          errorKind
        };

        const existingIdx = processedChunks.findIndex((c) => c.index === chunkIndex);
        if (existingIdx >= 0) {
          processedChunks[existingIdx] = failResult;
        } else {
          processedChunks.push(failResult);
        }

        emitPendingChunksUpdated(errorKind, errorMsg);
        reportProgress(\`Chunk #\${chunkNum} pending — audio kept for retry\`, {
          chunksProcessed: processedChunks.filter((c) => !c.failed).length,
          bannerMessage: \`Chunk #\${chunkNum} waiting for API. Recording continues.\`
        });
      }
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
  stopSilenceDetector();
  isPrepared = false;
  isRecording = false;
  isPaused = false;
  if (activeStream) {
    activeStream.getTracks().forEach((t) => t.stop());
    activeStream = null;
  }
  if (preRollProcessor) {
    try {
      preRollProcessor.port.onmessage = null;
      preRollProcessor.port.close();
    } catch (_) {}
    try {
      preRollProcessor.disconnect();
    } catch (_) {}
    preRollProcessor = null;
  }
  if (preRollSinkGain) {
    try {
      preRollSinkGain.disconnect();
    } catch (_) {}
    preRollSinkGain = null;
  }
  resetPreRollBuffer();
  if (audioContext) {
    try {
      await audioContext.close();
    } catch (_) {}
    audioContext = null;
    gainNode = null;
    analyserNode = null;
    silenceBuffer = null;
  }
  primaryRecorderEntry = null;
  overlapRecorderEntry = null;
}

// -------------------- Lifecycle Handlers --------------------

async function startCapture({
  streamId,
  tabTitle,
  title,
  originalTitle,
  sourceUrl,
  sourceHost,
  isMuted,
  apiKey,
  notesLanguage,
  sessionId,
  waitForStart,
  appendRecord
}) {
  await cleanupAudioResources();
  stopPendingRetryTimer();
  pendingChunksMap.clear();
  processedChunks = [];
  rawAudioBlobs.clear();
  chunkQueue = Promise.resolve();
  lastChunkRequestCompletedAt = 0;

  if (appendRecord && appendRecord.id && appendRecord.transcript) {
    // D5: Continue previous session — append into the SAME saved transcript record
    currentSessionId = appendRecord.sessionId || sessionId || \`session-\${Date.now()}\`;
    currentRecordId = appendRecord.id;
    currentCreatedAt = appendRecord.createdAt || new Date().toISOString();
    sessionRecordedRanges = Array.isArray(appendRecord.recordedRanges) ? [...appendRecord.recordedRanges] : [];
    sessionGaps = Array.isArray(appendRecord.gaps) ? [...appendRecord.gaps] : [];
    sessionRecordingEvents = Array.isArray(appendRecord.recordingEvents) ? [...appendRecord.recordingEvents] : [];
    lastRecordedTimeSec = Number(appendRecord.lastRecordedTime) || 0;
    appendBaseEntries = parseChunkToEntries(appendRecord.transcript, 0, 0, 0, 0, 1, true).filter(
      (e) => !isFailedChunkMarker(e.text) && !isNotRecordedMarker(e.text)
    );
    nextChunkIndex = Math.max(1, Number(appendRecord.chunksCount) || 1);
  } else {
    currentSessionId = sessionId || \`session-\${Date.now()}\`;
    currentRecordId = \`transcript-\${currentSessionId}\`;
    currentCreatedAt = new Date().toISOString();
    sessionRecordedRanges = [];
    sessionGaps = [];
    sessionRecordingEvents = [];
    lastRecordedTimeSec = 0;
    appendBaseEntries = [];
    nextChunkIndex = 0;
  }

  lastErrorKind = '';
  recordedUntilSec = lastRecordedTimeSec;
  recordedVideoEndSec = 0;
  cachedWebmHeaderBytes = null;
  lastVideoTimeSec = lastRecordedTimeSec;
  lastVideoTimeUpdatedAt = 0;
  currentPlaybackRate = 1;
  knownVideoDurationSec = 0;
  chunkActiveMs = 0;
  totalActiveMsRecorded = 0;

  activeApiKey = apiKey || '';
  activeNotesLanguage = notesLanguage || 'hinglish';
  const titleCandidates = [
    appendRecord && appendRecord.originalTitle,
    appendRecord && appendRecord.title,
    appendRecord && appendRecord.tabTitle,
    originalTitle,
    title,
    tabTitle
  ];
  let resolvedStartTitle = '';
  for (const c of titleCandidates) {
    const t = typeof c === 'string' ? c.trim() : '';
    if (t && !isGenericSessionTitle(t)) {
      resolvedStartTitle = t;
      break;
    }
  }
  if (!resolvedStartTitle) {
    for (const c of titleCandidates) {
      const t = typeof c === 'string' ? c.trim() : '';
      if (t) {
        resolvedStartTitle = t;
        break;
      }
    }
  }
  if (!resolvedStartTitle) resolvedStartTitle = 'Online Class';
  activeTabTitle = resolvedStartTitle;
  activeOriginalTitle = resolvedStartTitle;
  activeSourceUrl = (appendRecord && appendRecord.sourceUrl) || sourceUrl || '';
  activeSourceHost = (appendRecord && appendRecord.sourceHost) || sourceHost || '';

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
  analyserNode = audioContext.createAnalyser();
  analyserNode.fftSize = 2048;
  source.connect(analyserNode); // Tap raw audio BEFORE mute gain so silence detection works even when tab is muted

  // Rolling 5-second PCM pre-roll buffer tapped BEFORE mute gain (active only during silent pause)
  if (audioContext.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
    try {
      await audioContext.audioWorklet.addModule(chrome.runtime.getURL('pre-roll-worklet.js'));
      preRollProcessor = new AudioWorkletNode(audioContext, 'pre-roll-processor', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [1]
      });
      preRollSinkGain = audioContext.createGain();
      preRollSinkGain.gain.value = 0;
      preRollProcessor.port.onmessage = (ev) => {
        if (!isRecording || !isSilentPaused) return;
        if (!audioContext) return;
        pushPcmToPreRoll(ev.data, audioContext.sampleRate);
      };
      source.connect(preRollProcessor);
      preRollProcessor.connect(preRollSinkGain);
      preRollSinkGain.connect(audioContext.destination);
    } catch (err) {
      console.error('[Notes offscreen] Failed to initialize pre-roll AudioWorklet:', err);
      if (preRollProcessor) {
        try {
          preRollProcessor.port.onmessage = null;
          preRollProcessor.port.close();
        } catch (_) {}
        try {
          preRollProcessor.disconnect();
        } catch (_) {}
        preRollProcessor = null;
      }
      if (preRollSinkGain) {
        try {
          preRollSinkGain.disconnect();
        } catch (_) {}
        preRollSinkGain = null;
      }
    }
  }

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
  primaryRecorderEntry = createRecorderEntry(nextChunkIndex, nextChunkIndex * CHUNK_DURATION_SEC, 0, lastRecordedTimeSec);
  startChunkClock();
  startSilenceDetector();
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
  isSilentPaused = false;
  silentPausedAtVideoSec = 0;
  resetPreRollBuffer();
  resetSilenceWindow();
  chunkActiveMs = 0;
  totalActiveMsRecorded = 0;
  primaryRecorderEntry = createRecorderEntry(
    nextChunkIndex,
    nextChunkIndex * CHUNK_DURATION_SEC,
    0,
    startVideoSec
  );
  overlapRecorderEntry = null;
  startChunkClock();
  startSilenceDetector();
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
  title,
  originalTitle,
  sourceUrl,
  sourceHost,
  durationSeconds,
  recordedUntil,
  recordedVideoEndSec: explicitVideoEndSec,
  currentVideoTime,
  playbackRate,
  videoDuration,
  stopReason,
  recordedRanges,
  gaps,
  recordingEvents
}) {
  isProcessing = true;
  startKeepAlive();

  try {
    activeApiKey = apiKey || activeApiKey;
    activeNotesLanguage = notesLanguage || activeNotesLanguage;
    // Keep the session title/source locked from Start; only fill if missing or generic
    const incomingStopTitle = [originalTitle, title, tabTitle].find(
      (c) => typeof c === 'string' && c.trim() && !isGenericSessionTitle(c)
    );
    if (!activeOriginalTitle || isGenericSessionTitle(activeOriginalTitle)) {
      activeOriginalTitle =
        (incomingStopTitle && incomingStopTitle.trim()) ||
        activeOriginalTitle ||
        originalTitle ||
        title ||
        tabTitle ||
        activeTabTitle ||
        'Online Class';
    }
    if (!activeTabTitle || isGenericSessionTitle(activeTabTitle)) {
      activeTabTitle = activeOriginalTitle || tabTitle || 'Online Class';
    }
    if (!activeSourceUrl && sourceUrl) activeSourceUrl = sourceUrl;
    if (!activeSourceHost && sourceHost) activeSourceHost = sourceHost;
    if (Array.isArray(recordedRanges)) sessionRecordedRanges = recordedRanges;
    if (Array.isArray(gaps)) sessionGaps = gaps;
    if (Array.isArray(recordingEvents)) sessionRecordingEvents = recordingEvents;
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

    const baseVideoEnd = Math.max(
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

    if (!processedChunks.length && !pendingChunksMap.size && !appendBaseEntries.length) {
      await clearSessionAudioFromDb(currentSessionId, false);
      stopPendingRetryTimer();
      await chrome.runtime.sendMessage({
        type: 'NOTES_READY',
        noSpeechOnly: true,
        payload: null
      });
      return;
    }

    const merged = mergeVerbatimChunks(activeTabTitle, processedChunks, recordedVideoEndSec);
    const notePayload = buildSessionPayload(merged, durationSeconds, false);
    const lastTranscribedTimestamp = getLastTranscribedTimestamp(merged.transcript);
    const hasSpeech = hasSpokenTranscriptText(merged.transcript);
    const hasRealPending = notePayload.pendingChunks.length > 0;

    console.log('[Notes Transcript Debug]', {
      sessionId: currentSessionId,
      stopReason: stopReason || 'manual',
      status: notePayload.status,
      hasSpeech,
      pendingCount: notePayload.pendingChunks.length,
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

    if (!hasSpeech && !hasRealPending) {
      await clearSessionAudioFromDb(currentSessionId, false);
      stopPendingRetryTimer();
      await chrome.runtime.sendMessage({
        type: 'NOTES_READY',
        noSpeechOnly: true,
        sessionId: currentSessionId,
        payload: notePayload
      });
      return;
    }

    await chrome.runtime.sendMessage({
      type: 'NOTES_READY',
      syncId: notePayload.id,
      noSpeechOnly: false,
      payload: notePayload
    });

    // D7: Clear ONLY non-pending raw audio; keep pending audio in IndexedDB until transcribed
    if (!notePayload.failedChunks.length && !hasRealPending) {
      await clearSessionAudioFromDb(currentSessionId, false);
      stopPendingRetryTimer();
    } else {
      ensurePendingRetryTimer();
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
    if (pendingChunksMap.size === 0) {
      stopKeepAlive();
    }
    await releaseWakeLock();
  }
}

async function runAutoPendingRetry() {
  if (isRetryingPending || isProcessing || pendingChunksMap.size === 0 || !activeApiKey) return;
  isRetryingPending = true;
  try {
    const safeTitle = getSafeSessionTitle(activeTabTitle);
    const res = await retryFailedChunks({
      sessionId: currentSessionId,
      apiKey: activeApiKey,
      notesLanguage: activeNotesLanguage,
      title: safeTitle,
      originalTitle: safeTitle,
      tabTitle: safeTitle,
      sourceUrl: activeSourceUrl,
      sourceHost: activeSourceHost
    });
    if (res && res.ok && res.payload) {
      await chrome.runtime.sendMessage({
        type: 'CHUNK_TRANSCRIPT_PROGRESS',
        sessionId: currentSessionId,
        payload: res.payload
      }).catch(() => {});
      emitPendingChunksUpdated(res.errorKind || '', res.error || '');
    }
  } finally {
    isRetryingPending = false;
  }
}

async function retryFailedChunks({
  sessionId,
  chunkIndex,
  apiKey,
  notesLanguage,
  title: passedTitle,
  originalTitle: passedOriginalTitle,
  tabTitle,
  sourceUrl: passedSourceUrl,
  sourceHost: passedSourceHost,
  existingRecord
}) {
  const targetSession = sessionId || currentSessionId;
  const key = apiKey || activeApiKey;
  const lang = notesLanguage || activeNotesLanguage;
  const retryTitleCandidate = [
    existingRecord && existingRecord.originalTitle,
    existingRecord && existingRecord.title,
    existingRecord && existingRecord.tabTitle,
    passedOriginalTitle,
    passedTitle,
    tabTitle
  ].find((c) => typeof c === 'string' && c.trim() && !isGenericSessionTitle(c));
  const title =
    (retryTitleCandidate && retryTitleCandidate.trim()) ||
    passedOriginalTitle ||
    passedTitle ||
    tabTitle ||
    activeOriginalTitle ||
    activeTabTitle ||
    'Online Class';

  if (!key) {
    return { ok: false, error: 'Google Gemini API key is missing.' };
  }

  // Always fill missing/generic metadata even on same-session retry
  if (!activeOriginalTitle || isGenericSessionTitle(activeOriginalTitle)) {
    activeOriginalTitle = title;
  }
  if (!activeTabTitle || isGenericSessionTitle(activeTabTitle)) {
    activeTabTitle = activeOriginalTitle || title;
  }
  if (!activeSourceUrl) {
    activeSourceUrl = (existingRecord && existingRecord.sourceUrl) || passedSourceUrl || '';
  }
  if (!activeSourceHost) {
    activeSourceHost = (existingRecord && existingRecord.sourceHost) || passedSourceHost || '';
  }

  // Restore session metadata if offscreen document was restarted after browser close
  if (targetSession && targetSession !== currentSessionId) {
    currentSessionId = targetSession;
    currentRecordId =
      (existingRecord && existingRecord.id) || \`transcript-\${targetSession}\`;
    currentCreatedAt =
      (existingRecord && existingRecord.createdAt) || new Date().toISOString();
    activeTabTitle = title;
    activeOriginalTitle = title;
    activeSourceUrl = (existingRecord && existingRecord.sourceUrl) || passedSourceUrl || activeSourceUrl || '';
    activeSourceHost = (existingRecord && existingRecord.sourceHost) || passedSourceHost || activeSourceHost || '';
    activeNotesLanguage = lang;
    processedChunks = [];
    pendingChunksMap.clear();
    appendBaseEntries = [];
    sessionRecordedRanges =
      existingRecord && Array.isArray(existingRecord.recordedRanges)
        ? [...existingRecord.recordedRanges]
        : [];
    sessionGaps =
      existingRecord && Array.isArray(existingRecord.gaps)
        ? [...existingRecord.gaps]
        : [];
    sessionRecordingEvents =
      existingRecord && Array.isArray(existingRecord.recordingEvents)
        ? [...existingRecord.recordingEvents]
        : [];
    lastRecordedTimeSec =
      existingRecord && typeof existingRecord.lastRecordedTime === 'number'
        ? existingRecord.lastRecordedTime
        : 0;
  } else if (existingRecord) {
    if (!sessionRecordedRanges.length && Array.isArray(existingRecord.recordedRanges)) {
      sessionRecordedRanges = [...existingRecord.recordedRanges];
    }
    if (!sessionGaps.length && Array.isArray(existingRecord.gaps)) {
      sessionGaps = [...existingRecord.gaps];
    }
    if (!sessionRecordingEvents.length && Array.isArray(existingRecord.recordingEvents)) {
      sessionRecordingEvents = [...existingRecord.recordingEvents];
    }
  }

  // Determine which chunks need retrying from in-memory state, pendingChunks, failedChunks, or IndexedDB
  let candidateIndices = [];
  if (typeof chunkIndex === 'number') {
    candidateIndices = [chunkIndex];
  } else {
    const failedFromMemory = processedChunks
      .filter((c) => c.failed)
      .map((c) => c.index);
    const pendingFromMap = Array.from(pendingChunksMap.keys());
    const pendingFromRecord =
      existingRecord && Array.isArray(existingRecord.pendingChunks)
        ? existingRecord.pendingChunks
            .map((pc) => (typeof pc === 'number' ? pc : pc && pc.chunkIndex))
            .filter((n) => typeof n === 'number')
        : [];
    const failedFromRecord =
      existingRecord && Array.isArray(existingRecord.failedChunks)
        ? existingRecord.failedChunks
            .map((fc) => (typeof fc === 'number' ? fc : fc && fc.chunkIndex))
            .filter((n) => typeof n === 'number')
        : [];
    const storedChunks = targetSession
      ? await getAllRawAudioChunksForSession(targetSession)
      : [];
    const storedIndices = storedChunks.map((c) => c.chunkIndex);

    candidateIndices = Array.from(
      new Set([
        ...failedFromMemory,
        ...pendingFromMap,
        ...pendingFromRecord,
        ...failedFromRecord,
        ...storedIndices
      ])
    ).sort((a, b) => a - b);
  }

  // If offscreen restarted and processedChunks is empty, seed good non-marker lines into appendBaseEntries
  // so retried chunks merge cleanly at their exact video-time position without duplicates!
  if (!processedChunks.length && existingRecord && existingRecord.transcript) {
    appendBaseEntries = parseChunkToEntries(
      existingRecord.transcript,
      0,
      0,
      0,
      0,
      1,
      true
    ).filter((entry) => !isFailedChunkMarker(entry.text) && !isNotRecordedMarker(entry.text));
  }

  if (!candidateIndices.length) {
    return {
      ok: true,
      retried: 0,
      failedChunks: [],
      pendingChunks: [],
      status: 'complete'
    };
  }

  const prevProcessing = isProcessing;
  isProcessing = true;
  startKeepAlive();
  await acquireWakeLock();

  let retried = 0;
  let lastRetryErrKind = '';
  let lastRetryErrMsg = '';
  try {
    // Retry pending/failed chunks strictly one at a time in order
    for (const idx of candidateIndices) {
      const stored = await getRawAudioChunk(targetSession, idx);
      if (!stored || !stored.blob) {
        pendingChunksMap.delete(idx);
        continue;
      }
      const retryVideoStart =
        typeof stored.videoStartSec === 'number' && Number.isFinite(stored.videoStartSec)
          ? stored.videoStartSec
          : stored.audioStartSec;
      const retryRate = sanitizePlaybackRate(stored.playbackRate);
      const retryVideoEnd =
        typeof stored.videoEndSec === 'number' && Number.isFinite(stored.videoEndSec)
          ? stored.videoEndSec
          : retryVideoStart + (stored.expectedDurationSec || 0) * retryRate;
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
        const errorKind = classifyGeminiError(err, err && err.statusCode);
        if (!isRealPendingError(err, err && err.statusCode)) {
          pendingChunksMap.delete(idx);
          await deleteRawAudioChunkFromDb(targetSession, idx);
          const noSpeechResult = {
            index: idx,
            chunkOffsetSec: stored.chunkOffsetSec,
            audioStartSec: stored.audioStartSec,
            videoStartSec: retryVideoStart,
            videoEndSec: retryVideoEnd,
            playbackRate: retryRate,
            expectedDurationSec: stored.expectedDurationSec || 0,
            range: formatMinuteRange(stored.chunkOffsetSec),
            entries: [],
            failed: false,
            noSpeech: true,
            status: 'completed (no speech)',
            error: '',
            errorKind: ''
          };
          const pos = processedChunks.findIndex((c) => c.index === idx);
          if (pos >= 0) processedChunks[pos] = noSpeechResult;
          else processedChunks.push(noSpeechResult);
        } else {
          lastRetryErrKind = errorKind;
          lastRetryErrMsg = errorMsg;
          const prevPending = pendingChunksMap.get(idx);
          pendingChunksMap.set(idx, {
            sessionId: targetSession,
            recordId: currentRecordId,
            chunkIndex: idx,
            chunkOffsetSec: stored.chunkOffsetSec,
            audioStartSec: stored.audioStartSec,
            videoStartSec: retryVideoStart,
            videoEndSec: retryVideoEnd,
            playbackRate: retryRate,
            expectedDurationSec: stored.expectedDurationSec || 0,
            status: 'pending',
            error: errorMsg,
            errorKind,
            attempts: (prevPending ? prevPending.attempts : 0) + 1,
            updatedAt: Date.now()
          });
          const failResult = {
            index: idx,
            chunkOffsetSec: stored.chunkOffsetSec,
            audioStartSec: stored.audioStartSec,
            videoStartSec: retryVideoStart,
            videoEndSec: retryVideoEnd,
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
            error: errorMsg,
            errorKind
          };
          const pos = processedChunks.findIndex((c) => c.index === idx);
          if (pos >= 0) processedChunks[pos] = failResult;
          else processedChunks.push(failResult);
        }
      }

      await persistAndPushPartialProgress(getPendingChunksArray().length > 0);
    }

    const merged = mergeVerbatimChunks(title, processedChunks);
    const updatedPayload = buildSessionPayload(
      merged,
      (existingRecord && existingRecord.durationSeconds) || 0,
      false
    );
    const realPendingList = getPendingChunksArray();

    if (!updatedPayload.failedChunks.length && realPendingList.length === 0) {
      await clearSessionAudioFromDb(targetSession, false);
      stopPendingRetryTimer();
    } else {
      ensurePendingRetryTimer();
    }

    emitPendingChunksUpdated(lastRetryErrKind, lastRetryErrMsg);

    return {
      ok: true,
      retried,
      payload: updatedPayload,
      transcript: updatedPayload.transcript,
      failedChunks: updatedPayload.failedChunks,
      pendingChunks: realPendingList,
      status: updatedPayload.status,
      errorKind: realPendingList.length > 0 ? lastRetryErrKind : '',
      error: realPendingList.length > 0 ? lastRetryErrMsg : ''
    };
  } finally {
    isProcessing = prevProcessing;
    if (pendingChunksMap.size === 0 && !isRecording) {
      stopKeepAlive();
    }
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

  if (message.type === 'OFFSCREEN_UPDATE_TIMELINE') {
    if (Array.isArray(message.recordedRanges)) sessionRecordedRanges = message.recordedRanges;
    if (Array.isArray(message.gaps)) sessionGaps = message.gaps;
    if (Array.isArray(message.recordingEvents)) sessionRecordingEvents = message.recordingEvents;
    sendResponse({ ok: true });
    return false;
  }

  if (message.type === 'OFFSCREEN_PAUSE') {
    if (isRecording && !isPaused) {
      flushActiveClockDelta();
    }
    applyVideoMetricsUpdate(message);
    isPaused = true;
    if (message.pauseSource === 'silent') {
      isSilentPaused = true;
      silentPausedAtVideoSec =
        typeof message.silenceStartVideoTime === 'number'
          ? message.silenceStartVideoTime
          : estimateCurrentVideoTimeSec();
      resetPreRollBuffer();
    } else {
      isSilentPaused = false;
      silentPausedAtVideoSec = 0;
      resetPreRollBuffer();
      resetSilenceWindow();
    }
    pauseAllRecorders()
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: true }));
    return true;
  }

  if (message.type === 'OFFSCREEN_RESUME') {
    applyVideoMetricsUpdate(message);
    isPaused = false;
    isSilentPaused = false;
    silentPausedAtVideoSec = 0;
    resetPreRollBuffer();
    resetSilenceWindow();
    chunkLastTickAt = Date.now();
    resumeAllRecorders();
    startSilenceDetector();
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

  if (message.type === 'OFFSCREEN_UPDATE_METADATA') {
    const incomingTitle =
      (typeof message.originalTitle === 'string' && message.originalTitle.trim()) ||
      (typeof message.title === 'string' && message.title.trim()) ||
      '';
    if (
      incomingTitle &&
      !isGenericSessionTitle(incomingTitle) &&
      (!activeOriginalTitle || isGenericSessionTitle(activeOriginalTitle))
    ) {
      activeOriginalTitle = incomingTitle;
      activeTabTitle = incomingTitle;
    }
    if (!activeSourceUrl && typeof message.sourceUrl === 'string' && message.sourceUrl.trim()) {
      activeSourceUrl = message.sourceUrl.trim();
    }
    if (!activeSourceHost && typeof message.sourceHost === 'string' && message.sourceHost.trim()) {
      activeSourceHost = message.sourceHost.trim();
    }
    sendResponse({ ok: true });
    return false;
  }

  if (
    message.type === 'OFFSCREEN_RETRY_CHUNK' ||
    message.type === 'OFFSCREEN_RETRY_FAILED' ||
    message.type === 'OFFSCREEN_RETRY_PENDING'
  ) {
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

  if (message.type === 'OFFSCREEN_CLEAR_PENDING_PART') {
    const targetSession = message.sessionId || currentSessionId;
    const targetChunkIdx =
      typeof message.chunkIndex === 'number' ? message.chunkIndex : -1;
    (async () => {
      if (targetChunkIdx >= 0) {
        pendingChunksMap.delete(targetChunkIdx);
        const pos = processedChunks.findIndex((c) => c.index === targetChunkIdx);
        if (pos >= 0 && processedChunks[pos].failed) {
          processedChunks.splice(pos, 1);
        }
        await deleteRawAudioChunkFromDb(targetSession, targetChunkIdx);
      }
      const remaining = getPendingChunksArray();
      if (remaining.length === 0) {
        stopPendingRetryTimer();
        if (!isRecording && !isProcessing) {
          stopKeepAlive();
        }
      }
      emitPendingChunksUpdated(
        remaining.length > 0 ? lastErrorKind || '' : '',
        ''
      );
      sendResponse({ ok: true, remainingCount: remaining.length, pendingChunks: remaining });
    })().catch(() => sendResponse({ ok: false }));
    return true;
  }

  if (message.type === 'OFFSCREEN_CLEAR_AUDIO') {
    clearSessionAudioFromDb(message.sessionId || currentSessionId, false)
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
