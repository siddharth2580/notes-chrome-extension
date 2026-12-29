export const MANIFEST_JSON = `{
  "manifest_version": 3,
  "name": "Notes",
  "version": "2.3.0",
  "description": "Record any online class tab in the background, generate a complete word-for-word verbatim transcript with Google Gemini 2.5 Flash, and auto-sync directly to Saved Transcripts.",
  "permissions": [
    "tabCapture",
    "offscreen",
    "storage",
    "activeTab",
    "tabs",
    "scripting"
  ],
  "host_permissions": [
    "https://generativelanguage.googleapis.com/*"
  ],
  "content_scripts": [
    {
      "matches": ["<all_urls>"],
      "js": ["website-bridge.js"],
      "all_frames": true,
      "run_at": "document_idle"
    },
    {
      "matches": ["<all_urls>"],
      "js": ["content.js"],
      "all_frames": false,
      "run_at": "document_idle"
    }
  ],
  "background": {
    "service_worker": "background.js"
  },
  "action": {
    "default_popup": "popup.html",
    "default_title": "Notes"
  }
}
`;

export const BACKGROUND_JS = `const OFFSCREEN_DOCUMENT_PATH = 'offscreen.html';
const KEEP_ALIVE_INTERVAL_MS = 20000; // 20-second keep-alive ping between background.js and offscreen.js

const DEFAULT_SETTINGS = {
  uiLanguage: 'en',
  rememberOnDevice: true,
  notesLanguage: 'hinglish'
};

const DEFAULT_STATE = {
  isRecording: false,
  isPaused: false,
  pauseSource: null,
  status: 'idle',
  uiLanguage: 'en',
  elapsedMs: 0,
  lastResumeAt: null,
  hasStartedCapture: false,
  countdownSeconds: 0,
  recordedUntil: 0,
  currentVideoTime: 0,
  playbackRate: 1,
  videoDuration: 0,
  forwardRemainingSec: 0,
  stopReason: '',
  savedUpToSec: 0,
  tabId: null,
  tabTitle: '',
  title: '',
  originalTitle: '',
  sourceUrl: '',
  sourceHost: '',
  interruptedByRefresh: false,
  sessionId: '',
  targetDurationSec: 0,
  notesLanguage: 'hinglish',
  chunksProcessed: 0,
  failedChunksCount: 0,
  pendingChunksCount: 0,
  apiIssueErrorKind: '',
  recordedRanges: [],
  gaps: [],
  recordingEvents: [],
  lastRecordedTime: 0,
  sessionStatus: 'complete',
  continueRecordId: '',
  continueFromSec: 0,
  progressText: '',
  bannerMessage: '',
  error: ''
};

let creatingOffscreenPromise = null;
let durationCheckTimer = null;
let keepAliveTimer = null;
let lastPlaybackRate = 1;
let lastVideoDuration = 0;
let lastRateSampleWallAt = 0;
let lastRateSampleVideoTime = null;

function sanitizePlaybackRate(rate) {
  const num = Number(rate);
  if (!Number.isFinite(num) || num <= 0) return 1;
  return Math.min(8, Math.max(0.1, num));
}

async function sampleTabVideoMetrics(tabId) {
  if (typeof tabId !== 'number' || !chrome.scripting || !chrome.scripting.executeScript) {
    return null;
  }
  const probe = () => {
    try {
      const videos = Array.from(document.querySelectorAll('video'));
      if (!videos.length) return null;
      const playing = videos.filter((v) => !v.paused && !v.ended && v.readyState >= 2);
      const pool = playing.length ? playing : videos;
      pool.sort((a, b) => {
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        return rb.width * rb.height - ra.width * ra.height;
      });
      const v = pool[0];
      if (!v) return null;
      const rate = Number(v.playbackRate);
      const cur = Number(v.currentTime);
      const dur = Number(v.duration);
      return {
        playbackRate: Number.isFinite(rate) && rate > 0 ? rate : 1,
        currentTime: Number.isFinite(cur) && cur >= 0 ? cur : null,
        duration: Number.isFinite(dur) && dur > 0 ? dur : 0,
        paused: Boolean(v.paused)
      };
    } catch (_) {
      return null;
    }
  };

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: probe
    });
    if (Array.isArray(results)) {
      const candidates = results
        .map((r) => r && r.result)
        .filter((m) => m && typeof m.playbackRate === 'number');
      if (candidates.length > 0) {
        return candidates.find((c) => !c.paused) || candidates[0];
      }
    }
  } catch (_) {
    try {
      const mainResults = await chrome.scripting.executeScript({
        target: { tabId },
        func: probe
      });
      const res = mainResults && mainResults[0] && mainResults[0].result;
      if (res && typeof res.playbackRate === 'number') return res;
    } catch (__) {}
  }
  return null;
}

async function resolveLiveVideoMetrics(tabId, fallbackVideoTime, allowRateInference, explicitRate) {
  const now = Date.now();
  const sampled = await sampleTabVideoMetrics(tabId);
  let rate = sanitizePlaybackRate(lastPlaybackRate);
  let videoTime =
    typeof fallbackVideoTime === 'number' && Number.isFinite(fallbackVideoTime) && fallbackVideoTime >= 0
      ? fallbackVideoTime
      : null;
  let videoDuration = lastVideoDuration;

  if (typeof explicitRate === 'number' && Number.isFinite(explicitRate) && explicitRate > 0) {
    rate = sanitizePlaybackRate(explicitRate);
  } else if (sampled && typeof sampled.playbackRate === 'number' && sampled.playbackRate > 0) {
    rate = sanitizePlaybackRate(sampled.playbackRate);
    if (typeof sampled.currentTime === 'number' && Number.isFinite(sampled.currentTime)) {
      videoTime = sampled.currentTime;
    }
    if (typeof sampled.duration === 'number' && Number.isFinite(sampled.duration) && sampled.duration > 0) {
      videoDuration = sampled.duration;
    }
  } else if (
    allowRateInference &&
    videoTime !== null &&
    lastRateSampleVideoTime !== null &&
    lastRateSampleWallAt > 0
  ) {
    const dtSec = (now - lastRateSampleWallAt) / 1000;
    const dvSec = videoTime - lastRateSampleVideoTime;
    if (dtSec >= 0.4 && dvSec > 0) {
      const inferred = dvSec / dtSec;
      if (inferred >= 0.25 && inferred <= 4.0) {
        const stdRates = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
        const nearest = stdRates.find((r) => Math.abs(inferred - r) <= 0.04);
        rate = nearest || Math.round(inferred * 100) / 100;
      }
    }
  }

  lastPlaybackRate = rate;
  lastVideoDuration = videoDuration;
  if (allowRateInference && videoTime !== null) {
    lastRateSampleVideoTime = videoTime;
    lastRateSampleWallAt = now;
  }

  return { playbackRate: rate, currentVideoTime: videoTime, videoDuration };
}

function formatHMS(totalSeconds) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return [h, m, rem].map((n) => String(n).padStart(2, '0')).join(':');
}

function stopKeepAlivePing() {
  if (keepAliveTimer) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
}

function startKeepAlivePing() {
  stopKeepAlivePing();
  keepAliveTimer = setInterval(async () => {
    const state = await getRecordingState();
    const isActive =
      state.isRecording ||
      state.status === 'processing' ||
      state.status === 'countdown' ||
      state.status === 'waiting_for_play';
    if (!isActive) {
      stopKeepAlivePing();
      return;
    }
    try {
      if (await hasOffscreenDocument()) {
        await chrome.runtime.sendMessage({
          target: 'offscreen',
          type: 'KEEP_ALIVE_PING',
          from: 'background',
          timestamp: Date.now()
        });
      }
    } catch (_) {}
  }, KEEP_ALIVE_INTERVAL_MS);
}

async function getPendingWebsiteSync() {
  const stored = await chrome.storage.local.get('pendingWebsiteSync');
  return Array.isArray(stored.pendingWebsiteSync)
    ? stored.pendingWebsiteSync
    : [];
}

async function queuePendingWebsiteSync(record) {
  if (!record || !record.id) return [];
  const current = await getPendingWebsiteSync();
  const next = [record, ...current.filter((r) => r && r.id !== record.id)].slice(0, 20);
  await chrome.storage.local.set({ pendingWebsiteSync: next });
  return next;
}

async function ackPendingWebsiteSync(ids) {
  const idList = Array.isArray(ids) ? ids : ids ? [ids] : [];
  if (!idList.length) return;
  const current = await getPendingWebsiteSync();
  const remaining = current.filter((r) => r && !idList.includes(r.id));
  await chrome.storage.local.set({ pendingWebsiteSync: remaining });
}

const REAL_PENDING_ERROR_KINDS = new Set(['quota', 'provider', 'auth', 'network']);

function isRealPendingChunk(chunk, fallbackErrorKind) {
  if (!chunk) return false;
  if (chunk.noSpeech || chunk.status === 'completed (no speech)' || chunk.status === 'no_speech') {
    return false;
  }
  const kind = String((chunk && chunk.errorKind) || fallbackErrorKind || '').toLowerCase();
  if (kind) {
    return REAL_PENDING_ERROR_KINDS.has(kind);
  }
  const msg = String((chunk && chunk.error) || '').toLowerCase();
  if (!msg) return false;
  return /quota|rate limit|resource_exhausted|429|401|403|invalid api key|api_key_invalid|api key not valid|permission_denied|unauthenticated|500|502|503|504|overloaded|high demand|unavailable|failed to fetch|networkerror|network|offline|err_/.test(msg);
}

function getRealPendingChunksFromRecord(rec) {
  if (!rec) return [];
  const pList = Array.isArray(rec.pendingChunks) ? rec.pendingChunks : [];
  const fList = Array.isArray(rec.failedChunks) ? rec.failedChunks : [];
  const source = pList.length > 0 ? pList : fList;
  return source.filter((ch) => isRealPendingChunk(ch, rec.errorKind));
}

function stripFailedMarkersFromTranscript(transcript, chunkStartSec) {
  const lines = String(transcript || '').split('\\n');
  const hasSpecificTime = typeof chunkStartSec === 'number' && Number.isFinite(chunkStartSec) && chunkStartSec >= 0;
  return lines
    .filter((line) => {
      if (!/\\[CHUNK FAILED(?:\\s*-\\s*RETRY AVAILABLE)?\\]/i.test(line)) return true;
      if (!hasSpecificTime) return false;
      const m = line.match(/^\\[(\\d{1,2}):(\\d{2})(?::(\\d{2}))?\\]/);
      if (!m) return false;
      const sec = m[3] !== undefined
        ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])
        : Number(m[1]) * 60 + Number(m[2]);
      return Math.abs(sec - chunkStartSec) > 5;
    })
    .join('\\n')
    .replace(/\\n{3,}/g, '\\n\\n')
    .trim();
}

function hasSpokenTranscriptText(transcript) {
  const raw = String(transcript || '').trim();
  if (!raw) return false;
  const lines = raw.split(/\\r?\\n/);
  for (const line of lines) {
    let body = line.trim();
    if (!body) continue;
    if (/^TITLE\\s*:/i.test(body)) continue;
    body = body.replace(/^(?:\\[\\d{1,2}:\\d{2}(?::\\d{2})?\\]\\s*)+/, '').trim();
    if (!body) continue;
    if (/^\\[NOT\\s+RECORDED\\b.*\\]$/i.test(body)) continue;
    if (/^\\[CHUNK\\s+FAILED(?:\\s*-\\s*RETRY\\s+AVAILABLE)?\\]$/i.test(body)) continue;
    if (/^(?:speaker\\s*\\d+|teacher|host|instructor|student|interviewer|narrator)\\s*:?$/i.test(body)) continue;
    if (/^(?:\\[\\s*(?:music|applause|laughter|laughing|silence|cheering|sound|audio|sfx|noise|singing|instrumental|background\\s+music|inaudible|ambient|coughing|sigh|chuckle|gasp|blank_audio|not\\s+recorded)\\s*\\]|\\(\\s*(?:music|applause|laughter|silence|cheering|noise|singing|instrumental|background\\s+music|inaudible|not\\s+recorded)\\s*\\))(?:\\s*(?:\\[\\s*(?:music|applause|laughter|laughing|silence|cheering|sound|audio|sfx|noise|singing|instrumental|background\\s+music|inaudible|ambient|coughing|sigh|chuckle|gasp|blank_audio|not\\s+recorded)\\s*\\]|\\(\\s*(?:music|applause|laughter|silence|cheering|noise|singing|instrumental|background\\s+music|inaudible|not\\s+recorded)\\s*\\)))*$/i.test(body)) continue;
    return true;
  }
  return false;
}

async function saveSessionTranscriptRecord(noteRecord) {
  if (!noteRecord || !noteRecord.id) return { history: [], pendingRecords: [] };
  const stored = await chrome.storage.local.get([
    'notesHistory',
    'sessionTranscripts'
  ]);
  const history = Array.isArray(stored.notesHistory) ? stored.notesHistory : [];
  const sessionMap =
    stored.sessionTranscripts && typeof stored.sessionTranscripts === 'object'
      ? { ...stored.sessionTranscripts }
      : {};
  const existing =
    (noteRecord.sessionId && sessionMap[noteRecord.sessionId]) ||
    history.find(
      (r) =>
        r &&
        (r.id === noteRecord.id ||
          (noteRecord.sessionId && r.sessionId === noteRecord.sessionId))
    ) ||
    null;

  const mergedRecord = existing
    ? withSessionMetadata(
        {
          ...noteRecord,
          id: existing.id || noteRecord.id,
          createdAt: existing.createdAt || noteRecord.createdAt
        },
        null,
        existing
      )
    : withSessionMetadata(noteRecord, null, null);

  const updatedHistory = [
    mergedRecord,
    ...history.filter(
      (r) =>
        r &&
        r.id !== mergedRecord.id &&
        !(mergedRecord.sessionId && r.sessionId === mergedRecord.sessionId)
    )
  ].slice(0, 30);

  if (mergedRecord.sessionId) {
    sessionMap[mergedRecord.sessionId] = mergedRecord;
  }

  await chrome.storage.local.set({
    latestNotes: mergedRecord,
    notesHistory: updatedHistory,
    sessionTranscripts: sessionMap
  });

  const pendingRecords = await queuePendingWebsiteSync(mergedRecord);
  return { history: updatedHistory, pendingRecords, record: mergedRecord };
}

async function pushPartialSyncToOpenWebsiteTabs(pendingRecords) {
  try {
    const candidateTabs = await chrome.tabs.query({
      url: [
        'http://localhost:*/*',
        'http://127.0.0.1:*/*',
        'https://*.vercel.app/*',
        'https://*.run.app/*',
        'https://aistudio.google.com/*'
      ]
    });
    for (const tab of candidateTabs) {
      if (typeof tab.id !== 'number') continue;
      chrome.tabs
        .sendMessage(tab.id, {
          type: 'SYNC_NEW_RECORDING',
          records: pendingRecords,
          isPartial: true
        })
        .catch(() => {});
    }
  } catch (_) {}
}

async function openOrFocusSavedTranscriptsWebsite(pendingRecords) {
  const stored = await chrome.storage.local.get([
    'lastWebsiteUrl',
    'lastWebsiteOrigin',
    'lastWebsiteTabId'
  ]);
  const savedUrl =
    typeof stored.lastWebsiteUrl === 'string' ? stored.lastWebsiteUrl : '';
  const savedOrigin =
    typeof stored.lastWebsiteOrigin === 'string' ? stored.lastWebsiteOrigin : '';
  const savedTabId =
    typeof stored.lastWebsiteTabId === 'number' ? stored.lastWebsiteTabId : null;

  try {
    const candidateTabs = await chrome.tabs.query({
      url: [
        'http://localhost:*/*',
        'http://127.0.0.1:*/*',
        'https://*.vercel.app/*',
        'https://*.run.app/*',
        'https://aistudio.google.com/*'
      ]
    });

    const preferredTab =
      (savedTabId && candidateTabs.find((t) => t.id === savedTabId)) ||
      (savedOrigin &&
        candidateTabs.find((t) => (t.url || '').startsWith(savedOrigin))) ||
      candidateTabs[0];

    if (preferredTab && typeof preferredTab.id === 'number') {
      await chrome.tabs.update(preferredTab.id, { active: true });
      if (typeof preferredTab.windowId === 'number') {
        await chrome.windows
          .update(preferredTab.windowId, { focused: true })
          .catch(() => {});
      }
      chrome.tabs
        .sendMessage(preferredTab.id, {
          type: 'SYNC_NEW_RECORDING',
          records: pendingRecords
        })
        .catch(() => {});
      return true;
    }
  } catch (_) {}

  const openBase = savedUrl || savedOrigin;
  if (openBase) {
    try {
      const target = new URL(openBase);
      target.searchParams.set('tab', 'transcripts');
      await chrome.tabs.create({ url: target.toString() });
      return true;
    } catch (_) {
      const clean = openBase.replace(/\\/$/, '');
      await chrome.tabs.create({ url: \`\${clean}/?tab=transcripts\` });
      return true;
    }
  }

  return false;
}

async function getSettingsAndKey() {
  const local = await chrome.storage.local.get(['notesSettings', 'geminiApiKey']);
  const session = chrome.storage.session
    ? await chrome.storage.session.get(['sessionGeminiApiKey'])
    : {};
  const settings = { ...DEFAULT_SETTINGS, ...(local.notesSettings || {}) };
  const apiKey = (
    session.sessionGeminiApiKey ||
    local.geminiApiKey ||
    ''
  ).trim();
  return { settings, apiKey };
}

async function saveGeminiConfig({ apiKey, rememberOnDevice }) {
  const { settings } = await getSettingsAndKey();
  const nextRemember =
    typeof rememberOnDevice === 'boolean'
      ? rememberOnDevice
      : settings.rememberOnDevice;

  const nextSettings = {
    ...settings,
    rememberOnDevice: nextRemember
  };

  await chrome.storage.local.set({ notesSettings: nextSettings });

  if (typeof apiKey === 'string') {
    const trimmed = apiKey.trim();
    if (nextRemember) {
      await chrome.storage.local.set({ geminiApiKey: trimmed });
      if (chrome.storage.session) {
        await chrome.storage.session.remove('sessionGeminiApiKey');
      }
    } else {
      await chrome.storage.local.remove('geminiApiKey');
      if (chrome.storage.session) {
        await chrome.storage.session.set({ sessionGeminiApiKey: trimmed });
      }
    }
  }

  return getSettingsAndKey();
}

async function getRecordingState() {
  const result = await chrome.storage.local.get('recordingState');
  return { ...DEFAULT_STATE, ...(result.recordingState || {}) };
}

async function setRecordingState(patch) {
  const current = await getRecordingState();
  const next = { ...current, ...patch };
  await chrome.storage.local.set({ recordingState: next });
  notifyContentTab(next);
  return next;
}

function getEffectiveElapsedMs(state) {
  if (!state) return 0;
  let total = Number(state.elapsedMs) || 0;
  if (state.isRecording && !state.isPaused && state.lastResumeAt) {
    total += Math.max(0, Date.now() - state.lastResumeAt);
  }
  return total;
}

function parseDurationToSeconds(rawValue) {
  if (rawValue === null || rawValue === undefined) return 0;
  const str = String(rawValue).trim();
  if (!str) return 0;

  if (str.includes(':')) {
    const parts = str.split(':').map((part) => part.trim());
    if (parts.length !== 2 && parts.length !== 3) return NaN;
    if (!parts.every((part) => /^\\d+$/.test(part))) return NaN;
    const nums = parts.map((part) => Number(part));
    if (parts.length === 2) {
      const [mm, ss] = nums;
      if (ss >= 60) return NaN;
      const total = mm * 60 + ss;
      return total > 0 ? total : NaN;
    }
    const [hh, mm, ss] = nums;
    if (mm >= 60 || ss >= 60) return NaN;
    const total = hh * 3600 + mm * 60 + ss;
    return total > 0 ? total : NaN;
  }

  if (!/^\\d+(\\.\\d+)?$/.test(str)) return NaN;
  const mins = Number(str);
  if (!Number.isFinite(mins) || mins <= 0) return NaN;
  return Math.round(mins * 60);
}

async function notifyContentTab(state) {
  if (!state || typeof state.tabId !== 'number') return;
  try {
    await chrome.tabs.sendMessage(state.tabId, {
      target: 'content',
      type: 'STATE_SYNC',
      state
    });
  } catch (_) {}
}

async function sendToContentTab(tabId, payload) {
  if (typeof tabId !== 'number') return false;
  try {
    await chrome.tabs.sendMessage(tabId, { target: 'content', ...payload });
    return true;
  } catch (_) {
    return false;
  }
}

async function ensureContentScriptAndSend(tabId, payload, fallbackPayload) {
  if (typeof tabId !== 'number') return false;
  const sent = await sendToContentTab(tabId, payload);
  if (sent) return true;
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content.js']
    });
    return await sendToContentTab(tabId, fallbackPayload || payload);
  } catch (injectErr) {
    console.warn('Could not inject content script:', injectErr);
    return false;
  }
}

function getHostBrand(sourceHost) {
  const host = String(sourceHost || '').toLowerCase().replace(/^www\\./, '');
  if (!host) return '';
  const parts = host.split('.').filter(Boolean);
  if (!parts.length) return '';
  if (parts.length >= 3 && ['co', 'com', 'org', 'ac', 'edu', 'in'].includes(parts[parts.length - 2])) {
    return parts[parts.length - 3];
  }
  return parts.length >= 2 ? parts[parts.length - 2] : parts[0];
}

function isGenericCapturedTitle(rawTitle, sourceHost) {
  const t = String(rawTitle || '').trim();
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
    'graphy'
  ]);
  if (genericExact.has(lower)) return true;
  const host = String(sourceHost || '').toLowerCase().replace(/^www\\./, '');
  if (host && lower === host) return true;
  const brand = getHostBrand(host);
  const compactLower = lower.replace(/[^a-z0-9]/g, '');
  if (brand && brand.length >= 3 && compactLower === brand.replace(/[^a-z0-9]/g, '')) return true;
  return false;
}

function deriveHostFromUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  try {
    if (/^https?:\\/\\//i.test(s)) {
      return new URL(s).hostname.replace(/^www\\./i, '');
    }
    if (/^[a-z0-9.-]+\\.[a-z]{2,}(\\/|$)/i.test(s)) {
      return s.split('/')[0].replace(/^www\\./i, '');
    }
  } catch (_) {}
  return '';
}

function cleanCapturedTitle(rawTitle, sourceHost) {
  let title = String(rawTitle || '').replace(/\\s+/g, ' ').trim();
  if (!title) return '';
  // Remove leading notification counts like "(3) "
  title = title.replace(/^\\(\\d+\\)\\s+/, '').trim();
  // Remove known site suffixes
  const knownSuffix = /\\s*[-|–—·]\\s*(YouTube|Udemy|Coursera|Unacademy|Physics\\s*Wallah|PW|Khan\\s*Academy|edX|Vimeo|Google\\s*Drive|Zoom|Microsoft\\s*Teams|Google\\s*Meet|Loom|Wistia|Hotstar|Classplus|Teachmint|Graphy|Skillshare|Udacity|Pluralsight|MasterClass|Byju'?s|Vedantu|Toppr|Adda247|Testbook|Allen|Aakash|UpGrad|Scaler|Coding\\s*Ninjas|Apna\\s*College|CodeWithHarry|freeCodeCamp|Twitch|Dailymotion|AccioJob|Accio)\\s*$/i;
  for (let i = 0; i < 2; i++) {
    const next = title.replace(knownSuffix, '').trim();
    if (next && next !== title) {
      title = next;
    } else {
      break;
    }
  }
  // Remove trailing " | SiteName" or " - SiteName" when short brand-like suffix or matches host
  const brand = getHostBrand(sourceHost).replace(/[^a-z0-9]/g, '');
  const parts = title.split(/\\s+[-|–—]\\s+/);
  if (parts.length >= 2) {
    const last = parts[parts.length - 1].trim();
    const lastCompact = last.toLowerCase().replace(/[^a-z0-9]/g, '');
    const rest = parts.slice(0, -1).join(' - ').trim();
    const matchesHost = Boolean(
      brand &&
      brand.length >= 3 &&
      (lastCompact === brand || lastCompact.includes(brand) || brand.includes(lastCompact))
    );
    const looksLikeSiteSuffix =
      last.length > 0 &&
      last.length <= 28 &&
      !/\\b(part|lec|lecture|class|ep|episode|ch|chapter|unit|module|day|session|vol|live|\\d+)\\b/i.test(last);
    if (rest.length >= 3 && (matchesHost || looksLikeSiteSuffix)) {
      title = rest;
    }
  }
  title = title.replace(/\\s+/g, ' ').trim();
  if (title.length > 120) {
    title = title.slice(0, 120).trim();
  }
  return title;
}

function pickBestSessionTitle(candidates, sourceHost) {
  let firstNonEmpty = '';
  for (const raw of candidates) {
    const t = typeof raw === 'string' ? raw.trim() : '';
    if (!t) continue;
    if (!firstNonEmpty) firstNonEmpty = t;
    const cleaned = cleanCapturedTitle(t, sourceHost);
    if (cleaned && !isGenericCapturedTitle(cleaned, sourceHost)) {
      return cleaned;
    }
  }
  return firstNonEmpty || 'Online Class';
}

function withSessionMetadata(record, sessionState, existingRecord) {
  if (!record) return record;
  const sourceUrl =
    (existingRecord && existingRecord.sourceUrl) ||
    (sessionState && sessionState.sourceUrl) ||
    record.sourceUrl ||
    '';
  const sourceHost =
    (existingRecord && existingRecord.sourceHost) ||
    (sessionState && sessionState.sourceHost) ||
    record.sourceHost ||
    deriveHostFromUrl(sourceUrl) ||
    '';
  const resolvedTitle = pickBestSessionTitle(
    [
      existingRecord && existingRecord.originalTitle,
      existingRecord && existingRecord.title,
      existingRecord && existingRecord.tabTitle,
      sessionState && sessionState.originalTitle,
      sessionState && sessionState.title,
      sessionState && sessionState.tabTitle,
      record.originalTitle,
      record.title,
      record.tabTitle
    ],
    sourceHost
  );
  return {
    ...record,
    title: resolvedTitle,
    originalTitle: resolvedTitle,
    tabTitle: resolvedTitle,
    sourceUrl,
    sourceHost
  };
}

async function attemptCaptureClassTitleAndSource(tab) {
  const fullUrl = tab && tab.url ? String(tab.url).trim() : '';
  const fallbackHost = deriveHostFromUrl(fullUrl);
  const rawDocFallback = (tab && tab.title) || '';
  const cleanedDocFallback = cleanCapturedTitle(rawDocFallback, fallbackHost);
  const fallbackTitle = !isGenericCapturedTitle(cleanedDocFallback, fallbackHost)
    ? cleanedDocFallback
    : 'Online Class';

  if (!tab || typeof tab.id !== 'number') {
    return {
      title: fallbackTitle,
      originalTitle: fallbackTitle,
      sourceUrl: fullUrl,
      sourceHost: fallbackHost
    };
  }

  // Prefer content.js capture (ensures exact DOM visibility & proximity logic)
  try {
    let resp = null;
    try {
      resp = await chrome.tabs.sendMessage(tab.id, {
        target: 'content',
        type: 'CAPTURE_CLASS_TITLE',
        forceFresh: true
      });
    } catch (_) {
      if (chrome.scripting && chrome.scripting.executeScript) {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content.js']
        });
        resp = await chrome.tabs.sendMessage(tab.id, {
          target: 'content',
          type: 'CAPTURE_CLASS_TITLE',
          forceFresh: true
        });
      }
    }
    if (resp && resp.ok && resp.title) {
      const host = resp.sourceHost || deriveHostFromUrl(resp.sourceUrl || fullUrl) || fallbackHost;
      const cleaned = cleanCapturedTitle(resp.title, host);
      const finalTitle = !isGenericCapturedTitle(cleaned, host)
        ? cleaned
        : fallbackTitle;
      return {
        title: finalTitle,
        originalTitle: finalTitle,
        sourceUrl: resp.sourceUrl || fullUrl,
        sourceHost: host
      };
    }
  } catch (_) {}

  if (!chrome.scripting || !chrome.scripting.executeScript) {
    return {
      title: fallbackTitle,
      originalTitle: fallbackTitle,
      sourceUrl: fullUrl,
      sourceHost: fallbackHost
    };
  }

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const isVisible = (el) => {
          if (!el || !el.getBoundingClientRect) return false;
          const r = el.getBoundingClientRect();
          if (r.width < 4 || r.height < 4) return false;
          try {
            const st = window.getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return false;
          } catch (_) {}
          return true;
        };
        const readText = (el) => {
          if (!el) return '';
          const t = (typeof el.innerText === 'string' && el.innerText.trim()) ? el.innerText : el.textContent;
          return t ? String(t).replace(/\\s+/g, ' ').trim() : '';
        };
        const host = String(window.location.hostname || '').replace(/^www\\./i, '');
        const href = String(window.location.href || '');
        const isYT = /(^|\\.)youtube\\.com$|(^|\\.)youtu\\.be$/i.test(host);
        let ytTitle = '';
        if (isYT) {
          for (const sel of ['h1.ytd-watch-metadata yt-formatted-string', 'h1.ytd-watch-metadata', '#title h1 yt-formatted-string', '#title h1']) {
            const el = document.querySelector(sel);
            if (el && isVisible(el)) {
              const txt = readText(el);
              if (txt) { ytTitle = txt; break; }
            }
          }
          if (!ytTitle) {
            const meta = document.querySelector('meta[name="title"]');
            if (meta && meta.getAttribute('content')) ytTitle = meta.getAttribute('content').trim();
          }
        }
        let heading = '';
        const video = document.querySelector('video');
        if (video && video.parentElement) {
          const vRect = video.getBoundingClientRect();
          const vcx = vRect.left + vRect.width / 2;
          const vcy = vRect.top + vRect.height / 2;
          const pickNear = (tag) => {
            let p = video.parentElement;
            for (let d = 0; d < 6 && p && p !== document.body; d++, p = p.parentElement) {
              let best = '';
              let bestScore = Infinity;
              for (const el of Array.from(p.querySelectorAll(tag))) {
                if (!isVisible(el)) continue;
                const txt = readText(el);
                if (!txt || txt.length < 2) continue;
                const r = el.getBoundingClientRect();
                const dist = Math.hypot(r.left + r.width / 2 - vcx, r.top + r.height / 2 - vcy);
                const score = r.bottom <= vRect.bottom + 140 ? dist : dist + 400;
                if (score < bestScore) { bestScore = score; best = txt; }
              }
              if (best) return best;
            }
            return '';
          };
          heading = pickNear('h1') || pickNear('h2');
        }
        if (!heading) {
          const containers = [
            ...Array.from(document.querySelectorAll('header, [role="banner"], main header')),
            document.querySelector('main'),
            document.body
          ].filter(Boolean);
          for (const tag of ['h1', 'h2']) {
            for (const c of containers) {
              for (const el of Array.from(c.querySelectorAll(tag))) {
                if (!isVisible(el)) continue;
                const txt = readText(el);
                if (txt && txt.length >= 2) { heading = txt; break; }
              }
              if (heading) break;
            }
            if (heading) break;
          }
        }
        return { ytTitle, heading, docTitle: document.title || '', href, host };
      }
    });
    const info = results && results[0] && results[0].result;
    if (info) {
      const host = info.host || fallbackHost;
      const href = info.href || fullUrl;
      const picked = info.ytTitle || info.heading || info.docTitle || '';
      let cleaned = cleanCapturedTitle(picked, host);
      if (isGenericCapturedTitle(cleaned, host)) {
        const docCleaned = cleanCapturedTitle(info.docTitle, host);
        cleaned = !isGenericCapturedTitle(docCleaned, host) ? docCleaned : 'Online Class';
      }
      return {
        title: cleaned,
        originalTitle: cleaned,
        sourceUrl: href,
        sourceHost: host
      };
    }
  } catch (_) {}

  return {
    title: fallbackTitle,
    originalTitle: fallbackTitle,
    sourceUrl: fullUrl,
    sourceHost: fallbackHost
  };
}

async function captureClassTitleAndSource(tab, options = {}) {
  const retryIfGeneric = options.retryIfGeneric !== false;
  const first = await attemptCaptureClassTitleAndSource(tab);
  if (
    !retryIfGeneric ||
    (first && first.title && !isGenericCapturedTitle(first.title, first.sourceHost))
  ) {
    return first;
  }

  await new Promise((resolve) => setTimeout(resolve, 1000));
  let refreshedTab = tab;
  if (tab && typeof tab.id === 'number' && chrome.tabs && chrome.tabs.get) {
    refreshedTab = await chrome.tabs.get(tab.id).catch(() => tab);
  }
  const second = await attemptCaptureClassTitleAndSource(refreshedTab);
  if (second && second.title && !isGenericCapturedTitle(second.title, second.sourceHost)) {
    return second;
  }
  return {
    title: 'Online Class',
    originalTitle: 'Online Class',
    sourceUrl: (second && second.sourceUrl) || (first && first.sourceUrl) || '',
    sourceHost: (second && second.sourceHost) || (first && first.sourceHost) || ''
  };
}

async function hasOffscreenDocument() {
  if (chrome.runtime.getContexts) {
    const contexts = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT'],
      documentUrls: [chrome.runtime.getURL(OFFSCREEN_DOCUMENT_PATH)]
    });
    return contexts.length > 0;
  }
  return false;
}

async function ensureOffscreenDocument() {
  if (await hasOffscreenDocument()) return;
  if (creatingOffscreenPromise) {
    await creatingOffscreenPromise;
    return;
  }
  creatingOffscreenPromise = chrome.offscreen.createDocument({
    url: OFFSCREEN_DOCUMENT_PATH,
    reasons: ['USER_MEDIA'],
    justification:
      'Record active lecture tab audio in the background with 15-minute Gemini chunking.'
  });
  try {
    await creatingOffscreenPromise;
  } finally {
    creatingOffscreenPromise = null;
  }
}

async function closeOffscreenDocument() {
  stopKeepAlivePing();
  try {
    if (await hasOffscreenDocument()) {
      await chrome.offscreen.closeDocument();
    }
  } catch (_) {}
}

function getTabMediaStreamId(tabId) {
  return new Promise((resolve, reject) => {
    try {
      const maybePromise = chrome.tabCapture.getMediaStreamId(
        { targetTabId: tabId },
        (streamId) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
            return;
          }
          resolve(streamId);
        }
      );
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(resolve, reject);
      }
    } catch (err) {
      reject(err);
    }
  });
}

async function setBadge(text, color) {
  try {
    await chrome.action.setBadgeText({ text });
    if (color) {
      await chrome.action.setBadgeBackgroundColor({ color });
    }
  } catch (_) {}
}

function clearDurationMonitor() {
  if (durationCheckTimer) {
    clearInterval(durationCheckTimer);
    durationCheckTimer = null;
  }
}

function startDurationMonitor() {
  clearDurationMonitor();
  durationCheckTimer = setInterval(async () => {
    const state = await getRecordingState();
    if (!state.isRecording || !state.targetDurationSec) {
      clearDurationMonitor();
      return;
    }
    // Use video position (recordedUntil) for target duration check; fall back to active elapsed only if no video position exists
    const positionSec =
      state.recordedUntil > 0
        ? Math.floor(state.recordedUntil)
        : Math.floor(getEffectiveElapsedMs(state) / 1000);
    if (positionSec >= state.targetDurationSec) {
      clearDurationMonitor();
      await triggerStopRecording(
        'Target lecture length completed. Finalizing last chunk...',
        { stopReason: 'target_duration', savedUpToSec: state.recordedUntil }
      );
    }
  }, 1500);
}

async function cancelBeforeCaptureStarts() {
  clearDurationMonitor();
  stopKeepAlivePing();
  const state = await getRecordingState();
  try {
    if (await hasOffscreenDocument()) {
      await chrome.runtime.sendMessage({
        target: 'offscreen',
        type: 'OFFSCREEN_CANCEL'
      });
    }
  } catch (_) {}

  await closeOffscreenDocument();
  await setBadge('', '#000000');
  const nextState = await setRecordingState({
    ...DEFAULT_STATE,
    uiLanguage: state.uiLanguage || 'en',
    status: 'idle'
  });
  return { ok: true, cancelled: true, state: nextState };
}

async function triggerPauseRecording(source, reasonText, videoMeta = {}) {
  const state = await getRecordingState();
  if (!state.isRecording) return state;

  const updatedElapsed = getEffectiveElapsedMs(state);
  const nextRecordedUntil =
    typeof videoMeta.recordedUntil === 'number' && Number.isFinite(videoMeta.recordedUntil)
      ? Math.max(state.recordedUntil || 0, videoMeta.recordedUntil)
      : state.recordedUntil || 0;
  const nextVideoTime =
    typeof videoMeta.videoTime === 'number' && Number.isFinite(videoMeta.videoTime)
      ? Math.max(0, videoMeta.videoTime)
      : state.currentVideoTime || 0;
  const nextForwardRem = 0;

  const metrics = await resolveLiveVideoMetrics(
    state.tabId,
    nextVideoTime,
    false,
    videoMeta.playbackRate
  );
  const resolvedVideoTime =
    metrics.currentVideoTime !== null ? metrics.currentVideoTime : nextVideoTime;
  const resolvedDuration = metrics.videoDuration || state.videoDuration || 0;
  lastRateSampleVideoTime = null;
  lastRateSampleWallAt = 0;

  if (!state.isPaused) {
    try {
      await chrome.runtime.sendMessage({
        target: 'offscreen',
        type: 'OFFSCREEN_PAUSE',
        pauseSource: source,
        silenceStartVideoTime:
          typeof videoMeta.silenceStartVideoTime === 'number'
            ? videoMeta.silenceStartVideoTime
            : undefined,
        recordedUntil: nextRecordedUntil,
        currentVideoTime: resolvedVideoTime,
        playbackRate: metrics.playbackRate,
        videoDuration: resolvedDuration
      });
    } catch (_) {}
  }

  await setBadge('II', '#52525b');
  return setRecordingState({
    isPaused: true,
    pauseSource: source,
    status: 'paused',
    elapsedMs: updatedElapsed,
    lastResumeAt: null,
    recordedUntil: nextRecordedUntil,
    currentVideoTime: resolvedVideoTime,
    playbackRate: metrics.playbackRate,
    videoDuration: resolvedDuration,
    forwardRemainingSec: nextForwardRem,
    progressText:
      reasonText ||
      (source === 'video' ? 'Paused - Video Stopped' : 'Recording Paused'),
    bannerMessage: reasonText || 'Recording paused.'
  });
}

async function triggerResumeRecording(reasonText, videoMeta = {}) {
  const state = await getRecordingState();
  if (!state.isRecording || !state.isPaused) return state;

  const nextRecordedUntil =
    typeof videoMeta.recordedUntil === 'number' && Number.isFinite(videoMeta.recordedUntil)
      ? Math.max(state.recordedUntil || 0, videoMeta.recordedUntil)
      : state.recordedUntil || 0;
  const nextVideoTime =
    typeof videoMeta.videoTime === 'number' && Number.isFinite(videoMeta.videoTime)
      ? Math.max(0, videoMeta.videoTime)
      : state.currentVideoTime || 0;

  const metrics = await resolveLiveVideoMetrics(
    state.tabId,
    nextVideoTime,
    false,
    videoMeta.playbackRate
  );
  const resolvedVideoTime =
    metrics.currentVideoTime !== null ? metrics.currentVideoTime : nextVideoTime;
  const resolvedDuration = metrics.videoDuration || state.videoDuration || 0;
  lastRateSampleVideoTime = resolvedVideoTime;
  lastRateSampleWallAt = Date.now();

  try {
    await chrome.runtime.sendMessage({
      target: 'offscreen',
      type: 'OFFSCREEN_RESUME',
      recordedUntil: nextRecordedUntil,
      currentVideoTime: resolvedVideoTime,
      playbackRate: metrics.playbackRate,
      videoDuration: resolvedDuration
    });
  } catch (_) {}

  await setBadge('REC', '#dc2626');
  return setRecordingState({
    isPaused: false,
    pauseSource: null,
    interruptedByRefresh: false,
    status: 'recording',
    lastResumeAt: Date.now(),
    recordedUntil: nextRecordedUntil,
    currentVideoTime: resolvedVideoTime,
    playbackRate: metrics.playbackRate,
    videoDuration: resolvedDuration,
    forwardRemainingSec: 0,
    progressText: 'Recording lecture audio in background...',
    bannerMessage: reasonText || 'Recording resumed.'
  });
}

async function triggerStopRecording(reasonText, options = {}) {
  clearDurationMonitor();
  const state = await getRecordingState();
  if (state.status === 'processing') {
    return { ok: true, alreadyStopping: true, state };
  }
  if (state.status === 'countdown' || state.status === 'waiting_for_play') {
    return cancelBeforeCaptureStarts();
  }
  if (!state.isRecording) {
    return { ok: false, error: 'No active recording to stop.' };
  }

  const totalElapsedMs = getEffectiveElapsedMs(state);
  const savedUpToSec =
    typeof options.savedUpToSec === 'number' && Number.isFinite(options.savedUpToSec)
      ? Math.max(state.recordedUntil || 0, options.savedUpToSec)
      : state.recordedUntil || 0;
  const stopReason = options.stopReason || 'manual';
  const durationSeconds =
    savedUpToSec > 0
      ? Math.max(1, Math.round(savedUpToSec))
      : Math.max(1, Math.round(totalElapsedMs / 1000));
  const { settings, apiKey } = await getSettingsAndKey();
  const metrics = await resolveLiveVideoMetrics(
    state.tabId,
    state.currentVideoTime || savedUpToSec,
    false
  );
  const resolvedVideoTime =
    metrics.currentVideoTime !== null ? metrics.currentVideoTime : state.currentVideoTime || savedUpToSec;
  const resolvedDuration = metrics.videoDuration || state.videoDuration || 0;
  const recordedVideoEndSec = Math.max(savedUpToSec, resolvedVideoTime);
  lastRateSampleVideoTime = null;
  lastRateSampleWallAt = 0;

  const nextState = await setRecordingState({
    isRecording: false,
    isPaused: false,
    pauseSource: null,
    status: 'processing',
    elapsedMs: totalElapsedMs,
    lastResumeAt: null,
    recordedUntil: savedUpToSec,
    currentVideoTime: resolvedVideoTime,
    playbackRate: metrics.playbackRate,
    videoDuration: resolvedDuration,
    savedUpToSec,
    stopReason,
    forwardRemainingSec: 0,
    progressText: reasonText || 'Finalizing last audio chunk & verbatim transcript...',
    bannerMessage:
      reasonText || 'Waiting for final chunk to finish before marking session complete...',
    error: ''
  });
  await setBadge('...', '#52525b');

  // Keep service worker & offscreen document alive while final chunk(s) finish transcribing
  startKeepAlivePing();

  chrome.runtime
    .sendMessage({
      target: 'offscreen',
      type: 'OFFSCREEN_STOP',
      apiKey,
      notesLanguage: state.notesLanguage || settings.notesLanguage || 'hinglish',
      tabTitle: state.originalTitle || state.title || state.tabTitle || 'Online Class',
      title: state.originalTitle || state.title || state.tabTitle || 'Online Class',
      originalTitle: state.originalTitle || state.title || state.tabTitle || 'Online Class',
      sourceUrl: state.sourceUrl || '',
      sourceHost: state.sourceHost || deriveHostFromUrl(state.sourceUrl || ''),
      durationSeconds,
      recordedUntil: savedUpToSec,
      recordedVideoEndSec,
      currentVideoTime: resolvedVideoTime,
      playbackRate: metrics.playbackRate,
      videoDuration: resolvedDuration,
      stopReason,
      recordedRanges: Array.isArray(options.recordedRanges)
        ? options.recordedRanges
        : state.recordedRanges || [],
      gaps: Array.isArray(options.gaps) ? options.gaps : state.gaps || [],
      recordingEvents: Array.isArray(options.recordingEvents)
        ? options.recordingEvents
        : state.recordingEvents || []
    })
    .catch(async (err) => {
      stopKeepAlivePing();
      await setRecordingState({
        isRecording: false,
        isPaused: false,
        status: 'error',
        progressText: '',
        error:
          err && err.message ? err.message : 'Lost connection to audio recorder.'
      });
      await setBadge('', '#000000');
    });

  return { ok: true, state: nextState };
}

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  const state = await getRecordingState();
  if (
    (!state.isRecording &&
      state.status !== 'countdown' &&
      state.status !== 'waiting_for_play') ||
    state.tabId !== tabId
  ) {
    return;
  }

  if (changeInfo.mutedInfo) {
    try {
      await chrome.runtime.sendMessage({
        target: 'offscreen',
        type: 'OFFSCREEN_SET_MUTE',
        isMuted: Boolean(changeInfo.mutedInfo.muted)
      });
    } catch (_) {}
  }

  if (changeInfo.status === 'complete') {
    if (state.isRecording) {
      const nextState = await triggerPauseRecording(
        'refresh',
        'Page was refreshed. Press play to continue.',
        {
          recordedUntil: state.recordedUntil || 0,
          videoTime: state.currentVideoTime || state.recordedUntil || 0
        }
      );
      const refreshState = await setRecordingState({
        ...nextState,
        interruptedByRefresh: true,
        pauseSource: 'refresh'
      });
      await setBadge('II', '#52525b');
      await ensureContentScriptAndSend(tabId, {
        type: 'INIT_WIDGET',
        state: refreshState
      });
    } else if (state.status === 'countdown' || state.status === 'waiting_for_play') {
      await ensureContentScriptAndSend(tabId, {
        type: 'INIT_WIDGET',
        state
      });
    }
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const state = await getRecordingState();
  if (state.tabId !== tabId) return;
  if (state.status === 'countdown' || state.status === 'waiting_for_play') {
    await cancelBeforeCaptureStarts();
  } else if (state.isRecording) {
    await triggerStopRecording('Class tab closed. Saving final chunk & transcript...', {
      stopReason: 'tab_closed',
      savedUpToSec: state.recordedUntil
    });
  }
});

// Resume keep-alive automatically and sync badge accurately if the service worker restarts
(async () => {
  try {
    const state = await getRecordingState();
    if (
      state.isRecording ||
      state.status === 'processing' ||
      state.status === 'countdown' ||
      state.status === 'waiting_for_play'
    ) {
      startKeepAlivePing();
      if (state.isRecording && !state.isPaused && state.status === 'recording') {
        await setBadge('REC', '#dc2626');
      } else if (state.isRecording && state.isPaused) {
        await setBadge('II', '#52525b');
      } else if (state.status === 'waiting_for_play') {
        await setBadge('WAIT', '#52525b');
      } else if (state.status === 'processing') {
        await setBadge('...', '#52525b');
      }
    } else {
      await setBadge('', '#000000');
    }
  } catch (_) {}
})();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.target === 'offscreen' || message.target === 'content') {
    return false;
  }

  (async () => {
    try {
      switch (message.type) {
        case 'KEEP_ALIVE_PING': {
          sendResponse({ ok: true, alive: true, timestamp: Date.now() });
          return;
        }

        case 'GET_ACTIVE_TAB_SESSION': {
          const state = await getRecordingState();
          const senderTabId = sender && sender.tab && typeof sender.tab.id === 'number' ? sender.tab.id : null;
          const isActiveSession =
            Boolean(state.isRecording) ||
            state.status === 'countdown' ||
            state.status === 'waiting_for_play' ||
            state.status === 'processing';
          if (isActiveSession && senderTabId !== null && state.tabId === senderTabId) {
            sendResponse({
              ok: true,
              active: true,
              interruptedByRefresh: Boolean(state.interruptedByRefresh),
              state
            });
          } else {
            sendResponse({ ok: true, active: false });
          }
          return;
        }

        case 'GET_STATE': {
          const state = await getRecordingState();
          const { settings, apiKey } = await getSettingsAndKey();
          const { latestNotes, sessionTranscripts, notesHistory, pendingPartsMap } =
            await chrome.storage.local.get([
              'latestNotes',
              'sessionTranscripts',
              'notesHistory',
              'pendingPartsMap'
            ]);
          const historyArr = Array.isArray(notesHistory) ? notesHistory : [];
          const historyIds = new Set(historyArr.map((r) => r && r.id).filter(Boolean));
          const pendingMapObj =
            pendingPartsMap && typeof pendingPartsMap === 'object' ? pendingPartsMap : {};
          const sessionMapObj =
            sessionTranscripts && typeof sessionTranscripts === 'object' ? sessionTranscripts : {};
          const failedSessions = Object.values(sessionMapObj).filter(
            (rec) => getRealPendingChunksFromRecord(rec).length > 0
          );

          // Collect ONLY real pending parts list for popup D4
          const pendingSessions = [];
          for (const [sid, info] of Object.entries(pendingMapObj)) {
            if (info && Array.isArray(info.pendingChunks)) {
              const realChunks = info.pendingChunks.filter((ch) =>
                isRealPendingChunk(ch, info.errorKind)
              );
              if (realChunks.length > 0) {
                pendingSessions.push({
                  sessionId: sid,
                  recordId: info.recordId || '',
                  title: info.title || 'Recorded Lecture',
                  pendingChunks: realChunks,
                  errorKind: info.errorKind || '',
                  error: info.error || (realChunks[0] && realChunks[0].error) || '',
                  lastRecordedTime: Number(info.lastRecordedTime) || 0
                });
              }
            }
          }
          if (!pendingSessions.length) {
            for (const rec of failedSessions) {
              const pList = getRealPendingChunksFromRecord(rec);
              if (pList.length > 0) {
                pendingSessions.push({
                  sessionId: rec.sessionId || '',
                  recordId: rec.id || '',
                  title: rec.title || rec.tabTitle || 'Recorded Lecture',
                  pendingChunks: pList,
                  errorKind: rec.errorKind || '',
                  error: (pList[0] && pList[0].error) || '',
                  lastRecordedTime: Number(rec.lastRecordedTime) || 0
                });
              }
            }
          }

          // D5: Show Continue from ONLY when a real pending part exists on that transcript
          const continueCandidate =
            historyArr.find((rec) => {
              if (!rec || !historyIds.has(rec.id)) return false;
              const realPending = getRealPendingChunksFromRecord(rec);
              return (
                realPending.length > 0 &&
                (Number(rec.lastRecordedTime) > 0 || Number(rec.durationSeconds) > 0)
              );
            }) || null;
          const continuePendingCount = continueCandidate
            ? getRealPendingChunksFromRecord(continueCandidate).length
            : 0;

          sendResponse({
            ok: true,
            state,
            settings,
            apiKey,
            hasNotes: Boolean(latestNotes),
            failedSessionsCount: failedSessions.length,
            pendingSessions,
            continueSession: continueCandidate
              ? {
                  id: continueCandidate.id,
                  sessionId: continueCandidate.sessionId || '',
                  title: continueCandidate.title || continueCandidate.tabTitle || 'Recorded Lecture',
                  continueFromSec: Math.round(
                    Number(continueCandidate.lastRecordedTime) ||
                      Number(continueCandidate.continueFromSec) ||
                      Number(continueCandidate.durationSeconds) ||
                      0
                  ),
                  pendingCount: continuePendingCount,
                  errorKind: continueCandidate.errorKind || ''
                }
              : null
          });
          return;
        }

        case 'SAVE_GEMINI_CONFIG': {
          const updated = await saveGeminiConfig(message);
          const state = await getRecordingState();
          if (
            state.isRecording ||
            state.status === 'processing' ||
            state.status === 'countdown' ||
            state.status === 'waiting_for_play'
          ) {
            await setRecordingState({
              bannerMessage: 'Updated Google Gemini API key.'
            });
            chrome.runtime
              .sendMessage({
                target: 'offscreen',
                type: 'OFFSCREEN_UPDATE_API',
                apiKey: updated.apiKey
              })
              .catch(() => {});
          }
          sendResponse({ ok: true, ...updated });
          return;
        }

        case 'SAVE_PREFS': {
          const { settings } = await getSettingsAndKey();
          const nextSettings = {
            ...settings,
            uiLanguage: message.uiLanguage || settings.uiLanguage,
            notesLanguage: message.notesLanguage || settings.notesLanguage
          };
          await chrome.storage.local.set({ notesSettings: nextSettings });

          const state = await getRecordingState();
          const isActive =
            state.isRecording ||
            state.status === 'countdown' ||
            state.status === 'waiting_for_play' ||
            state.status === 'processing';
          if (isActive && message.uiLanguage) {
            await setRecordingState({
              uiLanguage: message.uiLanguage === 'hi' ? 'hi' : 'en'
            });
          }

          sendResponse({ ok: true, settings: nextSettings });
          return;
        }

        case 'START_RECORDING': {
          const current = await getRecordingState();
          if (
            current.isRecording ||
            current.status === 'processing' ||
            current.status === 'countdown' ||
            current.status === 'waiting_for_play'
          ) {
            sendResponse({
              ok: false,
              error: 'A recording or note generation is already in progress.'
            });
            return;
          }

          const { settings, apiKey } = await getSettingsAndKey();
          if (!apiKey) {
            sendResponse({
              ok: false,
              error: 'Please verify and save your Google Gemini API key first.'
            });
            return;
          }

          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          const activeTab = tabs && tabs[0];
          if (!activeTab || typeof activeTab.id !== 'number') {
            sendResponse({ ok: false, error: 'No active class tab found.' });
            return;
          }

          const url = activeTab.url || '';
          if (
            url.startsWith('chrome://') ||
            url.startsWith('chrome-extension://') ||
            url.startsWith('edge://') ||
            url.startsWith('about:')
          ) {
            sendResponse({
              ok: false,
              error:
                'Open your online class tab first. Browser internal pages cannot be recorded.'
            });
            return;
          }

          const uiLanguage =
            message.uiLanguage === 'hi' || message.uiLanguage === 'en'
              ? message.uiLanguage
              : settings.uiLanguage === 'hi'
                ? 'hi'
                : 'en';
          const notesLanguage =
            message.notesLanguage || settings.notesLanguage || 'hinglish';
          let parsedTargetSec = 0;
          if (
            typeof message.targetDurationSec === 'number' &&
            Number.isFinite(message.targetDurationSec) &&
            message.targetDurationSec > 0
          ) {
            parsedTargetSec = Math.round(message.targetDurationSec);
          } else if (typeof message.videoLengthInput === 'string' && message.videoLengthInput.trim()) {
            const parsed = parseDurationToSeconds(message.videoLengthInput);
            if (Number.isNaN(parsed)) {
              sendResponse({
                ok: false,
                error:
                  'Invalid video length format. Use MM:SS, HH:MM:SS, or minutes (e.g., 19:59, 03:02:48, or 180).'
              });
              return;
            }
            parsedTargetSec = parsed;
          } else if (message.videoLengthMinutes) {
            const parsed = parseDurationToSeconds(message.videoLengthMinutes);
            parsedTargetSec = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
          }
          const targetDurationSec =
            parsedTargetSec > 0 ? Math.max(10, parsedTargetSec) : 0;

          await chrome.storage.local.set({
            notesSettings: { ...settings, uiLanguage, notesLanguage }
          });

          // D5: If continuing a previous session, verify the transcript still exists; if deleted, start fresh
          let appendRecord = null;
          if (message.continueRecordId || message.continueSessionId) {
            const storedPrev = await chrome.storage.local.get([
              'notesHistory',
              'sessionTranscripts'
            ]);
            const historyArr = Array.isArray(storedPrev.notesHistory)
              ? storedPrev.notesHistory
              : [];
            const sessMap =
              storedPrev.sessionTranscripts && typeof storedPrev.sessionTranscripts === 'object'
                ? storedPrev.sessionTranscripts
                : {};
            appendRecord =
              (message.continueRecordId &&
                historyArr.find((r) => r && r.id === message.continueRecordId)) ||
              (message.continueSessionId && sessMap[message.continueSessionId]) ||
              null;
          }

          const sessionId =
            (appendRecord && appendRecord.sessionId) || \`session-\${Date.now()}\`;
          await ensureOffscreenDocument();
          const streamId = await getTabMediaStreamId(activeTab.id);
          const isMuted = Boolean(activeTab.mutedInfo && activeTab.mutedInfo.muted);
          const captured = await captureClassTitleAndSource(activeTab);
          const tabTitle =
            (appendRecord && (appendRecord.originalTitle || appendRecord.title || appendRecord.tabTitle)) ||
            captured.title ||
            'Online Class';
          const sourceUrl =
            (appendRecord && appendRecord.sourceUrl) || captured.sourceUrl || '';
          const sourceHost =
            (appendRecord && appendRecord.sourceHost) ||
            deriveHostFromUrl(appendRecord && appendRecord.sourceUrl) ||
            captured.sourceHost ||
            deriveHostFromUrl(sourceUrl) ||
            '';

          // Acquire tab audio stream immediately while activeTab grant is fresh,
          // but DO NOT start MediaRecorder until the 3s countdown finishes AND video is playing.
          const startResp = await chrome.runtime.sendMessage({
            target: 'offscreen',
            type: 'OFFSCREEN_START',
            waitForStart: true,
            sessionId,
            streamId,
            tabTitle,
            title: tabTitle,
            originalTitle: tabTitle,
            sourceUrl,
            sourceHost,
            isMuted,
            apiKey,
            notesLanguage,
            appendRecord
          });

          if (!startResp || !startResp.ok) {
            await closeOffscreenDocument();
            sendResponse({
              ok: false,
              error:
                (startResp && startResp.error) || 'Failed to start tab audio capture.'
            });
            return;
          }

          const initialRecordedUntil = appendRecord
            ? Number(appendRecord.lastRecordedTime) ||
              Number(message.continueFromSec) ||
              0
            : 0;

          const nextState = await setRecordingState({
            ...DEFAULT_STATE,
            isRecording: false,
            isPaused: false,
            interruptedByRefresh: false,
            hasStartedCapture: false,
            status: 'countdown',
            uiLanguage,
            countdownSeconds: 3,
            recordedUntil: initialRecordedUntil,
            currentVideoTime: initialRecordedUntil,
            forwardRemainingSec: 0,
            elapsedMs: 0,
            lastResumeAt: null,
            tabId: activeTab.id,
            tabTitle,
            title: tabTitle,
            originalTitle: tabTitle,
            sourceUrl,
            sourceHost,
            sessionId: (startResp && startResp.sessionId) || sessionId,
            targetDurationSec,
            notesLanguage,
            chunksProcessed: appendRecord ? Number(appendRecord.chunksCount) || 0 : 0,
            failedChunksCount: 0,
            pendingChunksCount: 0,
            apiIssueErrorKind: '',
            recordedRanges:
              appendRecord && Array.isArray(appendRecord.recordedRanges)
                ? appendRecord.recordedRanges
                : [],
            gaps:
              appendRecord && Array.isArray(appendRecord.gaps)
                ? appendRecord.gaps
                : [],
            recordingEvents:
              appendRecord && Array.isArray(appendRecord.recordingEvents)
                ? appendRecord.recordingEvents
                : [],
            continueRecordId: appendRecord ? appendRecord.id : '',
            continueFromSec: initialRecordedUntil,
            progressText: 'Recording starts in 3...',
            bannerMessage: ''
          });

          await ensureContentScriptAndSend(activeTab.id, {
            type: 'INIT_WIDGET',
            state: nextState
          });

          startKeepAlivePing();
          await setBadge('3', '#52525b');
          sendResponse({ ok: true, state: nextState });
          return;
        }

        case 'COUNTDOWN_TICK': {
          const state = await getRecordingState();
          if (state.status !== 'countdown') {
            sendResponse({ ok: true });
            return;
          }
          const sec = Math.max(0, Math.floor(Number(message.seconds) || 0));
          if (sec > 0) {
            await setBadge(String(sec), '#52525b');
            await setRecordingState({
              countdownSeconds: sec,
              progressText: \`Recording starts in \${sec}...\`
            });
          }
          sendResponse({ ok: true });
          return;
        }

        case 'WAITING_FOR_PLAY': {
          const state = await getRecordingState();
          if (state.status !== 'countdown' && state.status !== 'waiting_for_play') {
            sendResponse({ ok: true });
            return;
          }
          const videoTime =
            typeof message.videoTime === 'number' && Number.isFinite(message.videoTime)
              ? Math.max(0, message.videoTime)
              : 0;
          await setBadge('WAIT', '#52525b');
          const nextState = await setRecordingState({
            status: 'waiting_for_play',
            countdownSeconds: 0,
            isRecording: false,
            isPaused: false,
            currentVideoTime: videoTime,
            progressText: 'Waiting for video to play...'
          });
          sendResponse({ ok: true, state: nextState });
          return;
        }

        case 'BEGIN_RECORDING': {
          const state = await getRecordingState();
          if (state.isRecording || state.status === 'processing') {
            sendResponse({ ok: true, state });
            return;
          }
          if (state.status !== 'countdown' && state.status !== 'waiting_for_play') {
            sendResponse({ ok: false, error: 'No pending recording session.' });
            return;
          }

          const startPos =
            typeof message.videoTime === 'number' && Number.isFinite(message.videoTime)
              ? Math.max(0, message.videoTime)
              : 0;

          lastPlaybackRate = 1;
          lastVideoDuration = 0;
          lastRateSampleVideoTime = null;
          lastRateSampleWallAt = 0;
          const metrics = await resolveLiveVideoMetrics(
            state.tabId,
            startPos,
            false,
            message.playbackRate
          );
          const resolvedStartPos =
            metrics.currentVideoTime !== null ? metrics.currentVideoTime : startPos;
          lastRateSampleVideoTime = resolvedStartPos;
          lastRateSampleWallAt = Date.now();

          const beginResp = await chrome.runtime.sendMessage({
            target: 'offscreen',
            type: 'OFFSCREEN_BEGIN_RECORDING',
            recordedUntil: Math.max(startPos, resolvedStartPos),
            currentVideoTime: resolvedStartPos,
            playbackRate: metrics.playbackRate,
            videoDuration: metrics.videoDuration
          });

          if (!beginResp || !beginResp.ok) {
            await closeOffscreenDocument();
            const errState = await setRecordingState({
              ...DEFAULT_STATE,
              status: 'error',
              error:
                (beginResp && beginResp.error) || 'Failed to begin audio recording.'
            });
            await setBadge('', '#000000');
            sendResponse({ ok: false, error: errState.error });
            return;
          }

          const nextState = await setRecordingState({
            isRecording: true,
            isPaused: false,
            pauseSource: null,
            hasStartedCapture: true,
            status: 'recording',
            countdownSeconds: 0,
            recordedUntil: Math.max(startPos, resolvedStartPos),
            currentVideoTime: resolvedStartPos,
            playbackRate: metrics.playbackRate,
            videoDuration: metrics.videoDuration,
            forwardRemainingSec: 0,
            lastResumeAt: Date.now(),
            progressText: 'Recording lecture audio in background...',
            bannerMessage: ''
          });

          if (state.targetDurationSec > 0) {
            startDurationMonitor();
          }
          startKeepAlivePing();
          await setBadge('REC', '#dc2626');
          sendResponse({ ok: true, state: nextState });
          return;
        }

        case 'CANCEL_BEFORE_START': {
          const resp = await cancelBeforeCaptureStarts();
          sendResponse(resp);
          return;
        }

        case 'SYNC_VIDEO_TIME': {
          const state = await getRecordingState();
          if (!state.isRecording) {
            sendResponse({ ok: true });
            return;
          }
          const nextRecordedUntil =
            typeof message.recordedUntil === 'number' && Number.isFinite(message.recordedUntil)
              ? Math.max(state.recordedUntil || 0, message.recordedUntil)
              : state.recordedUntil || 0;
          const nextVideoTime =
            typeof message.currentVideoTime === 'number' && Number.isFinite(message.currentVideoTime)
              ? Math.max(0, message.currentVideoTime)
              : state.currentVideoTime || 0;

          if (typeof state.playbackRate === 'number' && state.playbackRate > 0) {
            lastPlaybackRate = sanitizePlaybackRate(state.playbackRate);
          }
          if (typeof state.videoDuration === 'number' && state.videoDuration > 0) {
            lastVideoDuration = Math.max(lastVideoDuration, state.videoDuration);
          }
          const metrics = await resolveLiveVideoMetrics(
            state.tabId,
            nextVideoTime,
            !state.isPaused,
            message.playbackRate
          );
          const resolvedVideoTime =
            metrics.currentVideoTime !== null ? metrics.currentVideoTime : nextVideoTime;
          const resolvedDuration = metrics.videoDuration || state.videoDuration || 0;

          // Update storage without flooding content.js with redundant STATE_SYNC echoes
          const next = {
            ...state,
            recordedUntil: nextRecordedUntil,
            currentVideoTime: resolvedVideoTime,
            playbackRate: metrics.playbackRate,
            videoDuration: resolvedDuration
          };
          await chrome.storage.local.set({ recordingState: next });

          chrome.runtime
            .sendMessage({
              target: 'offscreen',
              type: 'OFFSCREEN_SYNC_VIDEO_TIME',
              recordedUntil: nextRecordedUntil,
              currentVideoTime: resolvedVideoTime,
              playbackRate: metrics.playbackRate,
              videoDuration: resolvedDuration
            })
            .catch(() => {});

          sendResponse({ ok: true });
          return;
        }

        case 'PAUSE_RECORDING': {
          const src = message.gapType === 'skipped' ? 'skipped' : 'manual';
          const state = await triggerPauseRecording(src, 'Paused by user', {
            recordedUntil: message.recordedUntil,
            videoTime: message.videoTime
          });
          sendResponse({ ok: true, state });
          return;
        }

        case 'SKIP_BREAK': {
          const state = await triggerPauseRecording(
            'skipped',
            'Break mode active — recording paused',
            {
              recordedUntil: message.recordedUntil,
              videoTime: message.videoTime
            }
          );
          sendResponse({ ok: true, state });
          return;
        }

        case 'TIMELINE_UPDATE': {
          const current = await getRecordingState();
          const recordedRanges = Array.isArray(message.recordedRanges)
            ? message.recordedRanges
            : current.recordedRanges || [];
          const gaps = Array.isArray(message.gaps) ? message.gaps : current.gaps || [];
          const recordingEvents = Array.isArray(message.recordingEvents)
            ? message.recordingEvents
            : current.recordingEvents || [];
          await chrome.storage.local.set({
            recordingState: {
              ...current,
              recordedRanges,
              gaps,
              recordingEvents
            }
          });
          chrome.runtime
            .sendMessage({
              target: 'offscreen',
              type: 'OFFSCREEN_UPDATE_TIMELINE',
              recordedRanges,
              gaps,
              recordingEvents
            })
            .catch(() => {});
          sendResponse({ ok: true });
          return;
        }

        case 'SILENCE_EVENT': {
          const state = await getRecordingState();
          if (!state.isRecording) {
            sendResponse({ ok: true });
            return;
          }
          if (message.event === 'silent_start' && !state.isPaused) {
            await triggerPauseRecording(
              'silent',
              'Paused - No speech detected',
              {
                recordedUntil: state.recordedUntil,
                videoTime: message.videoTime,
                silenceStartVideoTime: message.silenceStartVideoTime
              }
            );
            if (typeof state.tabId === 'number') {
              await sendToContentTab(state.tabId, {
                type: 'SILENCE_EVENT',
                event: 'silent_start',
                silenceStartVideoTime: message.silenceStartVideoTime,
                videoTime: message.videoTime
              });
            }
          } else if (message.event === 'silent_end' && state.isPaused && state.pauseSource === 'silent') {
            await triggerResumeRecording('Speech detected — recording resumed', {
              recordedUntil: Math.max(state.recordedUntil || 0, Number(message.videoTime) || 0),
              videoTime: message.videoTime
            });
            if (typeof state.tabId === 'number') {
              await sendToContentTab(state.tabId, {
                type: 'SILENCE_EVENT',
                event: 'silent_end',
                videoTime: message.videoTime,
                gapCloseVideoTime:
                  typeof message.gapCloseVideoTime === 'number'
                    ? message.gapCloseVideoTime
                    : message.videoTime,
                preRollSec: Number(message.preRollSec) || 0
              });
            }
          }
          sendResponse({ ok: true });
          return;
        }

        case 'PENDING_CHUNKS_UPDATED': {
          const state = await getRecordingState();
          const pendingList = (Array.isArray(message.pendingChunks)
            ? message.pendingChunks
            : []
          ).filter((ch) => isRealPendingChunk(ch, message.errorKind));
          const storedP = await chrome.storage.local.get('pendingPartsMap');
          const pMap =
            storedP.pendingPartsMap && typeof storedP.pendingPartsMap === 'object'
              ? { ...storedP.pendingPartsMap }
              : {};
          const sid = message.sessionId || state.sessionId;
          if (sid) {
            if (pendingList.length > 0) {
              pMap[sid] = {
                sessionId: sid,
                recordId: message.recordId || pMap[sid]?.recordId || '',
                title: state.tabTitle || pMap[sid]?.title || 'Recorded Lecture',
                pendingChunks: pendingList,
                errorKind: message.errorKind || '',
                error: message.error || '',
                lastRecordedTime: state.lastRecordedTime || state.recordedUntil || 0,
                updatedAt: Date.now()
              };
            } else {
              delete pMap[sid];
            }
            await chrome.storage.local.set({ pendingPartsMap: pMap });
          }
          if (state.isRecording || state.status === 'processing') {
            await setRecordingState({
              pendingChunksCount: pendingList.length,
              apiIssueErrorKind: pendingList.length > 0 ? message.errorKind || '' : ''
            });
          }
          if (typeof state.tabId === 'number' && pendingList.length > 0) {
            await sendToContentTab(state.tabId, {
              type: 'PENDING_CHUNKS_UPDATED',
              pendingChunks: pendingList,
              pendingCount: pendingList.length,
              errorKind: message.errorKind || '',
              error: message.error || ''
            });
          }
          sendResponse({ ok: true });
          return;
        }

        case 'RESUME_RECORDING': {
          if (Array.isArray(message.recordedRanges) || Array.isArray(message.gaps)) {
            chrome.runtime
              .sendMessage({
                target: 'offscreen',
                type: 'OFFSCREEN_UPDATE_TIMELINE',
                recordedRanges: message.recordedRanges,
                gaps: message.gaps,
                recordingEvents: message.recordingEvents
              })
              .catch(() => {});
          }
          const state = await triggerResumeRecording('Recording resumed', {
            recordedUntil: message.recordedUntil,
            videoTime: message.videoTime
          });
          let targetTabId = state && typeof state.tabId === 'number' ? state.tabId : null;
          if (message.showWidget) {
            try {
              const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
              if (tabs && tabs[0] && typeof tabs[0].id === 'number') {
                targetTabId = tabs[0].id;
              }
            } catch (_) {}
          }
          if (targetTabId !== null && (state.isRecording || state.status === 'countdown' || state.status === 'waiting_for_play')) {
            await ensureContentScriptAndSend(
              targetTabId,
              { type: 'STATE_SYNC', state },
              { type: 'INIT_WIDGET', state }
            );
          }
          sendResponse({ ok: true, state });
          return;
        }

        case 'STOP_RECORDING': {
          const resp = await triggerStopRecording(
            'Stopping & processing final chunk...',
            {
              stopReason: 'manual',
              savedUpToSec:
                typeof message.recordedUntil === 'number' ? message.recordedUntil : undefined,
              recordedRanges: message.recordedRanges,
              gaps: message.gaps,
              recordingEvents: message.recordingEvents
            }
          );
          sendResponse(resp);
          return;
        }

        case 'VIDEO_EVENT': {
          const state = await getRecordingState();
          if (sender.tab && state.tabId && state.tabId !== sender.tab.id) {
            sendResponse({ ok: true });
            return;
          }

          if (message.event === 'ended') {
            if (state.status === 'countdown' || state.status === 'waiting_for_play') {
              await cancelBeforeCaptureStarts();
            } else if (state.isRecording) {
              await triggerStopRecording('Video completed. Finalizing last chunk...', {
                stopReason: 'video_ended',
                savedUpToSec:
                  typeof message.recordedUntil === 'number'
                    ? message.recordedUntil
                    : state.recordedUntil
              });
            }
            sendResponse({ ok: true });
            return;
          }

          if (!state.isRecording) {
            sendResponse({ ok: true });
            return;
          }

          if (message.event === 'paused') {
            if (!state.isPaused) {
              const gType =
                message.gapType === 'frozen' ||
                message.gapType === 'silent' ||
                message.gapType === 'ad' ||
                message.gapType === 'skipped'
                  ? message.gapType
                  : 'video';
              await triggerPauseRecording(
                gType,
                message.reason ||
                  (gType === 'frozen'
                    ? 'Paused - Video Froze'
                    : gType === 'ad'
                      ? 'Paused - Ad Playing'
                      : 'Paused - Video Stopped'),
                {
                  recordedUntil: message.recordedUntil,
                  videoTime: message.videoTime
                }
              );
            }
          } else if (message.event === 'rewound') {
            const ts = formatHMS(
              typeof message.recordedUntil === 'number'
                ? message.recordedUntil
                : state.recordedUntil
            );
            await triggerPauseRecording(
              'rewound',
              \`You rewound the video. Already recorded up to [\${ts}]. Recording will resume automatically when the video reaches [\${ts}].\`,
              {
                recordedUntil: message.recordedUntil,
                videoTime: message.videoTime
              }
            );
          } else if (message.event === 'resolved_paused') {
            // User returned video to recordedUntil while video is paused — cancel forward timer and stay paused as video stopped
            await setRecordingState({
              isPaused: true,
              pauseSource: 'video',
              status: 'paused',
              forwardRemainingSec: 0,
              recordedUntil:
                typeof message.recordedUntil === 'number'
                  ? Math.max(state.recordedUntil || 0, message.recordedUntil)
                  : state.recordedUntil || 0,
              currentVideoTime:
                typeof message.videoTime === 'number'
                  ? message.videoTime
                  : state.currentVideoTime,
              progressText: 'Paused - Video Stopped'
            });
          } else if (message.event === 'resumed') {
            if (Array.isArray(message.recordedRanges) || Array.isArray(message.gaps)) {
              chrome.runtime
                .sendMessage({
                  target: 'offscreen',
                  type: 'OFFSCREEN_UPDATE_TIMELINE',
                  recordedRanges: message.recordedRanges,
                  gaps: message.gaps,
                  recordingEvents: message.recordingEvents
                })
                .catch(() => {});
            }
            if (
              state.isPaused &&
              (state.pauseSource === 'video' ||
                state.pauseSource === 'frozen' ||
                state.pauseSource === 'silent' ||
                state.pauseSource === 'ad' ||
                state.pauseSource === 'skipped' ||
                state.pauseSource === 'rewound')
            ) {
              await triggerResumeRecording('Video resumed — recording active', {
                recordedUntil: message.recordedUntil,
                videoTime: message.videoTime
              });
            } else if (typeof message.recordedUntil === 'number' && message.recordedUntil > (state.recordedUntil || 0)) {
              await setRecordingState({
                recordedUntil: message.recordedUntil,
                currentVideoTime:
                  typeof message.videoTime === 'number'
                    ? message.videoTime
                    : state.currentVideoTime
              });
            }
          }
          sendResponse({ ok: true });
          return;
        }

        case 'RECORDING_PROGRESS': {
          const patch = {
            progressText: message.progressText || 'Processing lecture chunk...',
            bannerMessage: message.bannerMessage || message.progressText || ''
          };
          if (typeof message.chunksProcessed === 'number') {
            patch.chunksProcessed = message.chunksProcessed;
          }
          if (message.status) {
            patch.status = message.status;
          }
          await setRecordingState(patch);
          sendResponse({ ok: true });
          return;
        }

        case 'UPDATE_SESSION_TITLE': {
          const currentState = await getRecordingState();
          const curHost = currentState.sourceHost || deriveHostFromUrl(currentState.sourceUrl || message.sourceUrl || '');
          const incomingHost = message.sourceHost || deriveHostFromUrl(message.sourceUrl || '') || curHost;
          const incomingRaw = message.originalTitle || message.title || '';
          const incomingClean = cleanCapturedTitle(incomingRaw, incomingHost);
          const curTitle = currentState.originalTitle || currentState.title || '';
          const curIsGeneric = !curTitle || isGenericCapturedTitle(curTitle, curHost);
          if (incomingClean && !isGenericCapturedTitle(incomingClean, incomingHost) && curIsGeneric) {
            const nextUrl = currentState.sourceUrl || message.sourceUrl || '';
            const nextHost = currentState.sourceHost || incomingHost || '';
            await setRecordingState({
              title: incomingClean,
              originalTitle: incomingClean,
              tabTitle: incomingClean,
              sourceUrl: nextUrl,
              sourceHost: nextHost
            });
            try {
              await chrome.runtime.sendMessage({
                target: 'offscreen',
                type: 'OFFSCREEN_UPDATE_METADATA',
                title: incomingClean,
                originalTitle: incomingClean,
                sourceUrl: nextUrl,
                sourceHost: nextHost
              });
            } catch (_) {}
          }
          sendResponse({ ok: true });
          return;
        }

        case 'CHUNK_TRANSCRIPT_PROGRESS': {
          // Immediately save partial transcript under sessionId & push progressively to Saved Transcripts
          const partialRecord = message.payload;
          if (partialRecord && partialRecord.id) {
            const realPending = getRealPendingChunksFromRecord(partialRecord);
            const hasSpeech = hasSpokenTranscriptText(partialRecord.transcript);
            if (!hasSpeech && realPending.length === 0) {
              sendResponse({ ok: true, skippedNoSpeech: true });
              return;
            }
            const currentState = await getRecordingState();
            const storedMeta = await chrome.storage.local.get(['sessionTranscripts', 'notesHistory']);
            const sessMap =
              storedMeta.sessionTranscripts && typeof storedMeta.sessionTranscripts === 'object'
                ? storedMeta.sessionTranscripts
                : {};
            const histArr = Array.isArray(storedMeta.notesHistory) ? storedMeta.notesHistory : [];
            const existingRecord =
              (partialRecord.sessionId && sessMap[partialRecord.sessionId]) ||
              histArr.find(
                (r) =>
                  r &&
                  (r.id === partialRecord.id ||
                    (partialRecord.sessionId && r.sessionId === partialRecord.sessionId))
              ) ||
              null;
            const normalizedRecord = withSessionMetadata({
              ...partialRecord,
              pendingChunks: realPending,
              failedChunks: (Array.isArray(partialRecord.failedChunks)
                ? partialRecord.failedChunks
                : []
              ).filter((ch) => isRealPendingChunk(ch, partialRecord.errorKind)),
              status: realPending.length > 0 ? 'incomplete' : 'complete',
              errorKind: realPending.length > 0 ? partialRecord.errorKind || '' : ''
            }, currentState, existingRecord);
            const { pendingRecords } = await saveSessionTranscriptRecord(normalizedRecord);
            await pushPartialSyncToOpenWebsiteTabs(pendingRecords);
            await setRecordingState({
              chunksProcessed: normalizedRecord.chunksCount || 0,
              failedChunksCount: realPending.length,
              pendingChunksCount: realPending.length,
              sessionStatus: realPending.length > 0 ? 'incomplete' : 'complete'
            });
          }
          sendResponse({ ok: true });
          return;
        }

        case 'RETRY_PENDING_PARTS':
        case 'RETRY_FAILED_CHUNKS': {
          const { settings, apiKey } = await getSettingsAndKey();
          if (!apiKey) {
            sendResponse({
              ok: false,
              errorKind: 'auth',
              error: 'Please verify and save your Google Gemini API key first.'
            });
            return;
          }

          const stored = await chrome.storage.local.get([
            'sessionTranscripts',
            'notesHistory',
            'latestNotes',
            'pendingPartsMap'
          ]);
          const sessionMap =
            stored.sessionTranscripts && typeof stored.sessionTranscripts === 'object'
              ? stored.sessionTranscripts
              : {};
          const historyArr = Array.isArray(stored.notesHistory) ? stored.notesHistory : [];
          const pMap =
            stored.pendingPartsMap && typeof stored.pendingPartsMap === 'object'
              ? { ...stored.pendingPartsMap }
              : {};
          const targetSessionId =
            message.sessionId ||
            Object.keys(pMap)[0] ||
            (stored.latestNotes && stored.latestNotes.sessionId) ||
            Object.keys(sessionMap)[0] ||
            '';
          const existingRecord =
            (targetSessionId && sessionMap[targetSessionId]) ||
            historyArr.find((r) => r && r.sessionId === targetSessionId) ||
            stored.latestNotes ||
            null;

          await ensureOffscreenDocument();
          startKeepAlivePing();
          await setRecordingState({
            status: 'processing',
            progressText: 'Retrying pending parts from local audio backup...',
            bannerMessage: 'Retrying pending parts sequentially...'
          });
          await setBadge('...', '#52525b');

          const retryHost =
            (existingRecord && existingRecord.sourceHost) ||
            deriveHostFromUrl((existingRecord && existingRecord.sourceUrl) || '') ||
            '';
          const retryTitle = pickBestSessionTitle(
            [
              existingRecord && existingRecord.originalTitle,
              existingRecord && existingRecord.title,
              existingRecord && existingRecord.tabTitle
            ],
            retryHost
          );
          const retryResp = await chrome.runtime.sendMessage({
            target: 'offscreen',
            type: 'OFFSCREEN_RETRY_PENDING',
            sessionId: targetSessionId,
            chunkIndex:
              typeof message.chunkIndex === 'number' ? message.chunkIndex : undefined,
            apiKey,
            notesLanguage:
              (existingRecord && existingRecord.language) ||
              settings.notesLanguage ||
              'hinglish',
            title: retryTitle,
            originalTitle: retryTitle,
            tabTitle: retryTitle,
            sourceUrl: (existingRecord && existingRecord.sourceUrl) || '',
            sourceHost: retryHost,
            existingRecord
          });

          const realRemainingChunks = (
            retryResp && Array.isArray(retryResp.pendingChunks)
              ? retryResp.pendingChunks
              : retryResp && Array.isArray(retryResp.failedChunks)
                ? retryResp.failedChunks
                : []
          ).filter((ch) => isRealPendingChunk(ch, retryResp && retryResp.errorKind));

          if (retryResp && retryResp.ok && retryResp.payload) {
            const currentState = await getRecordingState();
            const normalizedPayload = withSessionMetadata({
              ...retryResp.payload,
              pendingChunks: realRemainingChunks,
              failedChunks: (Array.isArray(retryResp.payload.failedChunks)
                ? retryResp.payload.failedChunks
                : []
              ).filter((ch) => isRealPendingChunk(ch, retryResp.errorKind || retryResp.payload.errorKind)),
              status: realRemainingChunks.length > 0 ? 'incomplete' : 'complete',
              errorKind: realRemainingChunks.length > 0 ? (retryResp.errorKind || retryResp.payload.errorKind || '') : ''
            }, currentState, existingRecord);
            if (hasSpokenTranscriptText(normalizedPayload.transcript) || realRemainingChunks.length > 0) {
              const { pendingRecords } = await saveSessionTranscriptRecord(normalizedPayload);
              await pushPartialSyncToOpenWebsiteTabs(pendingRecords);
            }
          }

          const remainingPending = realRemainingChunks.length;

          if (targetSessionId) {
            if (remainingPending === 0) {
              delete pMap[targetSessionId];
            } else {
              pMap[targetSessionId] = {
                ...(pMap[targetSessionId] || {}),
                sessionId: targetSessionId,
                recordId:
                  (retryResp && retryResp.payload && retryResp.payload.id) ||
                  (existingRecord && existingRecord.id) ||
                  '',
                title:
                  (existingRecord && (existingRecord.title || existingRecord.tabTitle)) ||
                  'Recorded Lecture',
                pendingChunks: realRemainingChunks,
                errorKind: (retryResp && retryResp.errorKind) || '',
                error: (retryResp && retryResp.error) || '',
                updatedAt: Date.now()
              };
            }
            await chrome.storage.local.set({ pendingPartsMap: pMap });
          }

          await setRecordingState({
            ...DEFAULT_STATE,
            uiLanguage: settings.uiLanguage || 'en',
            status: 'idle',
            sessionStatus: remainingPending > 0 ? 'incomplete' : 'complete',
            failedChunksCount: remainingPending,
            pendingChunksCount: remainingPending,
            apiIssueErrorKind: remainingPending > 0 ? (retryResp && retryResp.errorKind) || '' : '',
            progressText:
              remainingPending === 0
                ? 'All pending parts recovered!'
                : \`\${remainingPending} part(s) still waiting — retry available.\`
          });
          await setBadge('', '#000000');
          if (remainingPending === 0) {
            await closeOffscreenDocument();
          }

          sendResponse(
            retryResp
              ? {
                  ...retryResp,
                  pendingChunks: realRemainingChunks,
                  status: remainingPending > 0 ? 'incomplete' : 'complete'
                }
              : { ok: false, error: 'Retry did not complete.' }
          );
          return;
        }

        case 'CLEAR_PENDING_PART': {
          const targetSessionId = message.sessionId || '';
          const targetChunkIndex =
            typeof message.chunkIndex === 'number' ? message.chunkIndex : -1;
          const targetRecordId = message.recordId || '';

          if (targetChunkIndex < 0) {
            sendResponse({ ok: false, error: 'Invalid pending part.' });
            return;
          }

          try {
            await ensureOffscreenDocument();
            await chrome.runtime.sendMessage({
              target: 'offscreen',
              type: 'OFFSCREEN_CLEAR_PENDING_PART',
              sessionId: targetSessionId,
              chunkIndex: targetChunkIndex
            });
          } catch (_) {}

          const stored = await chrome.storage.local.get([
            'pendingPartsMap',
            'sessionTranscripts',
            'notesHistory',
            'latestNotes'
          ]);
          const pMap =
            stored.pendingPartsMap && typeof stored.pendingPartsMap === 'object'
              ? { ...stored.pendingPartsMap }
              : {};
          const sessionMap =
            stored.sessionTranscripts && typeof stored.sessionTranscripts === 'object'
              ? { ...stored.sessionTranscripts }
              : {};
          const historyArr = Array.isArray(stored.notesHistory)
            ? [...stored.notesHistory]
            : [];

          let clearedChunkStartSec = null;
          if (targetSessionId && pMap[targetSessionId]) {
            const existingP = Array.isArray(pMap[targetSessionId].pendingChunks)
              ? pMap[targetSessionId].pendingChunks
              : [];
            const matchChunk = existingP.find(
              (ch) => ch && Number(ch.chunkIndex) === targetChunkIndex
            );
            if (matchChunk && typeof matchChunk.videoStartSec === 'number') {
              clearedChunkStartSec = matchChunk.videoStartSec;
            }
            const nextP = existingP
              .filter((ch) => ch && Number(ch.chunkIndex) !== targetChunkIndex)
              .filter((ch) => isRealPendingChunk(ch, pMap[targetSessionId].errorKind));
            if (nextP.length > 0) {
              pMap[targetSessionId] = {
                ...pMap[targetSessionId],
                pendingChunks: nextP,
                updatedAt: Date.now()
              };
            } else {
              delete pMap[targetSessionId];
            }
          }

          function cleanRecordForClearedChunk(rec) {
            if (!rec) return rec;
            const prevPending = Array.isArray(rec.pendingChunks) ? rec.pendingChunks : [];
            const prevFailed = Array.isArray(rec.failedChunks) ? rec.failedChunks : [];
            const matched =
              prevPending.find((ch) => ch && Number(ch.chunkIndex) === targetChunkIndex) ||
              prevFailed.find((ch) => ch && Number(ch.chunkIndex) === targetChunkIndex);
            const startSec =
              clearedChunkStartSec !== null
                ? clearedChunkStartSec
                : matched && typeof matched.videoStartSec === 'number'
                  ? matched.videoStartSec
                  : null;
            const nextPending = prevPending
              .filter((ch) => ch && Number(ch.chunkIndex) !== targetChunkIndex)
              .filter((ch) => isRealPendingChunk(ch, rec.errorKind));
            const nextFailed = prevFailed
              .filter((ch) => ch && Number(ch.chunkIndex) !== targetChunkIndex)
              .filter((ch) => isRealPendingChunk(ch, rec.errorKind));
            const hasRemaining = nextPending.length > 0 || nextFailed.length > 0;
            return {
              ...rec,
              pendingChunks: nextPending,
              failedChunks: nextFailed,
              status: hasRemaining ? 'incomplete' : 'complete',
              errorKind: hasRemaining ? rec.errorKind || '' : '',
              transcript: stripFailedMarkersFromTranscript(
                rec.transcript,
                hasRemaining ? startSec : null
              )
            };
          }

          let updatedRecord = null;
          if (targetSessionId && sessionMap[targetSessionId]) {
            updatedRecord = cleanRecordForClearedChunk(sessionMap[targetSessionId]);
            sessionMap[targetSessionId] = updatedRecord;
          }

          const updatedHistory = historyArr.map((rec) => {
            if (
              rec &&
              ((targetSessionId && rec.sessionId === targetSessionId) ||
                (targetRecordId && rec.id === targetRecordId))
            ) {
              const cleaned = cleanRecordForClearedChunk(rec);
              if (!updatedRecord) updatedRecord = cleaned;
              return cleaned;
            }
            return rec;
          });

          let updatedLatest = stored.latestNotes || null;
          if (
            updatedLatest &&
            ((targetSessionId && updatedLatest.sessionId === targetSessionId) ||
              (targetRecordId && updatedLatest.id === targetRecordId))
          ) {
            updatedLatest = cleanRecordForClearedChunk(updatedLatest);
          }

          await chrome.storage.local.set({
            pendingPartsMap: pMap,
            sessionTranscripts: sessionMap,
            notesHistory: updatedHistory,
            latestNotes: updatedLatest
          });

          if (updatedRecord) {
            const curStateMeta = await getRecordingState();
            const normalizedCleared = withSessionMetadata(updatedRecord, curStateMeta, updatedRecord);
            const pendingRecords = await queuePendingWebsiteSync(normalizedCleared);
            await pushPartialSyncToOpenWebsiteTabs(pendingRecords);
          }

          let totalRemaining = 0;
          for (const info of Object.values(pMap)) {
            if (info && Array.isArray(info.pendingChunks)) {
              totalRemaining += info.pendingChunks.filter((ch) =>
                isRealPendingChunk(ch, info.errorKind)
              ).length;
            }
          }

          const curState = await getRecordingState();
          await setRecordingState({
            pendingChunksCount: totalRemaining,
            failedChunksCount: totalRemaining,
            sessionStatus: totalRemaining > 0 ? 'incomplete' : 'complete',
            apiIssueErrorKind: totalRemaining > 0 ? curState.apiIssueErrorKind || '' : '',
            progressText: totalRemaining > 0 ? curState.progressText : ''
          });
          if (totalRemaining === 0 && !curState.isRecording && curState.status !== 'processing') {
            await setBadge('', '#000000');
            stopKeepAlivePing();
            await closeOffscreenDocument();
          }

          sendResponse({
            ok: true,
            remainingCount: totalRemaining,
            status: totalRemaining > 0 ? 'incomplete' : 'complete'
          });
          return;
        }

        case 'REGISTER_WEBSITE_TAB': {
          const patch = {};
          if (typeof message.origin === 'string' && message.origin.startsWith('http')) {
            patch.lastWebsiteOrigin = message.origin;
          }
          if (typeof message.url === 'string' && message.url.startsWith('http')) {
            patch.lastWebsiteUrl = message.url;
          }
          if (sender && sender.tab && typeof sender.tab.id === 'number') {
            patch.lastWebsiteTabId = sender.tab.id;
            if (typeof sender.tab.url === 'string' && sender.tab.url.startsWith('http')) {
              patch.lastWebsiteUrl = sender.tab.url;
            }
          }
          if (Object.keys(patch).length > 0) {
            await chrome.storage.local.set(patch);
          }
          sendResponse({ ok: true });
          return;
        }

        case 'GET_PENDING_WEBSITE_SYNC': {
          const records = await getPendingWebsiteSync();
          sendResponse({ ok: true, records });
          return;
        }

        case 'ACK_WEBSITE_SYNC': {
          await ackPendingWebsiteSync(message.ids || message.id);
          sendResponse({ ok: true });
          return;
        }

        case 'NOTES_READY': {
          clearDurationMonitor();
          const state = await getRecordingState();
          const noteRecord = message.payload;
          const realPendingList = getRealPendingChunksFromRecord(noteRecord);
          const realFailedList = (
            noteRecord && Array.isArray(noteRecord.failedChunks)
              ? noteRecord.failedChunks
              : []
          ).filter((ch) => isRealPendingChunk(ch, noteRecord && noteRecord.errorKind));
          const failedCount = realPendingList.length;
          const hasSpeech = hasSpokenTranscriptText(noteRecord && noteRecord.transcript);
          const noSpeechSaved =
            Boolean(message.noSpeechOnly) || (!hasSpeech && failedCount === 0);

          if (noSpeechSaved) {
            const sidToClean =
              message.sessionId || (noteRecord && noteRecord.sessionId) || state.sessionId || '';
            if (sidToClean) {
              const storedP = await chrome.storage.local.get('pendingPartsMap');
              const pMap =
                storedP.pendingPartsMap && typeof storedP.pendingPartsMap === 'object'
                  ? { ...storedP.pendingPartsMap }
                  : {};
              if (pMap[sidToClean]) {
                delete pMap[sidToClean];
                await chrome.storage.local.set({ pendingPartsMap: pMap });
              }
            }

            if (typeof state.tabId === 'number') {
              await sendToContentTab(state.tabId, {
                type: 'RECORDING_ERROR_ALERT',
                error: 'No speech was recorded, so no transcript was saved.'
              });
            }

            await setRecordingState({
              ...DEFAULT_STATE,
              uiLanguage: state.uiLanguage || 'en',
              status: 'idle',
              sessionStatus: 'complete',
              lastRecordedTime: 0,
              failedChunksCount: 0,
              pendingChunksCount: 0,
              apiIssueErrorKind: '',
              progressText: 'No speech was recorded, so no transcript was saved.'
            });
            await setBadge('', '#000000');
            stopKeepAlivePing();
            await closeOffscreenDocument();
            sendResponse({ ok: true, saved: false, reason: 'no_speech' });
            return;
          }

          const sessionStatus = failedCount > 0 ? 'incomplete' : 'complete';
          const storedMeta = await chrome.storage.local.get(['sessionTranscripts', 'notesHistory']);
          const sessMap =
            storedMeta.sessionTranscripts && typeof storedMeta.sessionTranscripts === 'object'
              ? storedMeta.sessionTranscripts
              : {};
          const histArr = Array.isArray(storedMeta.notesHistory) ? storedMeta.notesHistory : [];
          const existingRecord =
            noteRecord &&
            ((noteRecord.sessionId && sessMap[noteRecord.sessionId]) ||
              histArr.find(
                (r) =>
                  r &&
                  (r.id === noteRecord.id ||
                    (noteRecord.sessionId && r.sessionId === noteRecord.sessionId))
              )) ||
            null;
          const normalizedNoteRecord = noteRecord
            ? withSessionMetadata({
                ...noteRecord,
                pendingChunks: realPendingList,
                failedChunks: realFailedList,
                status: sessionStatus,
                errorKind: failedCount > 0 ? noteRecord.errorKind || '' : ''
              }, state, existingRecord)
            : noteRecord;
          const lastRecordedSec =
            normalizedNoteRecord && typeof normalizedNoteRecord.lastRecordedTime === 'number'
              ? normalizedNoteRecord.lastRecordedTime
              : state.savedUpToSec || state.recordedUntil || 0;

          const { pendingRecords } = await saveSessionTranscriptRecord(normalizedNoteRecord);

          // Update pendingPartsMap for popup D4
          const storedP = await chrome.storage.local.get('pendingPartsMap');
          const pMap =
            storedP.pendingPartsMap && typeof storedP.pendingPartsMap === 'object'
              ? { ...storedP.pendingPartsMap }
              : {};
          if (normalizedNoteRecord && normalizedNoteRecord.sessionId) {
            if (realPendingList.length > 0) {
              pMap[normalizedNoteRecord.sessionId] = {
                sessionId: normalizedNoteRecord.sessionId,
                recordId: normalizedNoteRecord.id || '',
                title: normalizedNoteRecord.title || normalizedNoteRecord.tabTitle || 'Recorded Lecture',
                pendingChunks: realPendingList,
                errorKind: normalizedNoteRecord.errorKind || '',
                error: (realPendingList[0] && realPendingList[0].error) || '',
                lastRecordedTime: lastRecordedSec,
                updatedAt: Date.now()
              };
            } else {
              delete pMap[normalizedNoteRecord.sessionId];
            }
            await chrome.storage.local.set({ pendingPartsMap: pMap });
          }

          if (typeof state.tabId === 'number') {
            await sendToContentTab(state.tabId, {
              type: 'RECORDING_FINISHED',
              stopReason: state.stopReason || 'manual',
              savedUpToSec: state.savedUpToSec || state.recordedUntil || 0,
              lastRecordedTime: lastRecordedSec,
              sessionStatus,
              pendingCount: failedCount,
              uiLanguage: state.uiLanguage || 'en'
            });
          }

          await setRecordingState({
            ...DEFAULT_STATE,
            uiLanguage: state.uiLanguage || 'en',
            status: 'idle',
            sessionStatus,
            lastRecordedTime: lastRecordedSec,
            failedChunksCount: failedCount,
            pendingChunksCount: failedCount,
            apiIssueErrorKind: failedCount > 0 ? (normalizedNoteRecord && normalizedNoteRecord.errorKind) || '' : '',
            progressText:
              failedCount > 0
                ? \`Transcript saved up to \${formatHMS(lastRecordedSec)}. \${failedCount} part(s) waiting for the API.\`
                : ''
          });
          await setBadge(failedCount > 0 ? '!' : '', failedCount > 0 ? '#d97706' : '#000000');

          // Close offscreen document ONLY after every chunk finished & none need retry
          if (failedCount === 0) {
            stopKeepAlivePing();
            await closeOffscreenDocument();
          }

          const openedWebsite = await openOrFocusSavedTranscriptsWebsite(pendingRecords);
          if (!openedWebsite) {
            await chrome.tabs.create({
              url: chrome.runtime.getURL('notes.html')
            });
          }

          sendResponse({ ok: true, saved: true });
          return;
        }

        case 'RECORDING_ERROR': {
          clearDurationMonitor();
          stopKeepAlivePing();
          const state = await getRecordingState();
          if (typeof state.tabId === 'number') {
            await sendToContentTab(state.tabId, {
              type: 'RECORDING_ERROR_ALERT',
              error: message.error || 'Error while generating notes.'
            });
          }
          await setRecordingState({
            ...DEFAULT_STATE,
            uiLanguage: state.uiLanguage || 'en',
            status: 'error',
            error:
              message.error || 'Something went wrong while processing your lecture.'
          });
          await setBadge('', '#000000');
          await closeOffscreenDocument();
          sendResponse({ ok: true });
          return;
        }

        default:
          sendResponse({ ok: false, error: 'Unknown message type.' });
      }
    } catch (err) {
      sendResponse({
        ok: false,
        error: err && err.message ? err.message : 'Unexpected extension error.'
      });
    }
  })();

  return true;
});
`;
