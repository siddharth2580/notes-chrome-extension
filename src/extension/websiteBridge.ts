export const WEBSITE_BRIDGE_JS = `(function () {
  if (window.__NOTES_WEBSITE_BRIDGE_READY__) return;
  window.__NOTES_WEBSITE_BRIDGE_READY__ = true;

  const WEBSITE_DB_NAME = 'NotesTranscriptsDB';
  const WEBSITE_DB_VERSION = 1;
  const WEBSITE_STORE = 'transcripts';
  const LOCAL_STORAGE_KEY = 'notes_saved_transcripts_v1';

  let isSyncing = false;

  function isNotesWebsiteContext() {
    if (
      document.documentElement &&
      document.documentElement.dataset &&
      document.documentElement.dataset.notesWebsite === 'true'
    ) {
      return true;
    }
    return false;
  }

  function openWebsiteDb() {
    return new Promise((resolve, reject) => {
      const req = window.indexedDB.open(WEBSITE_DB_NAME, WEBSITE_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(WEBSITE_STORE)) {
          const store = db.createObjectStore(WEBSITE_STORE, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB open failed.'));
    });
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

  function isGenericDisplayTitle(raw, sourceHost) {
    const t = String(raw || '').trim();
    if (!t || t.length < 2) return true;
    const lower = t.toLowerCase();
    const genericExact = new Set([
      'online class', 'online class transcript', 'untitled', 'untitled class',
      'recorded lecture', 'home', 'dashboard', 'course', 'courses', 'lesson',
      'lecture', 'player', 'video', 'watch', 'live', 'class', 'youtube',
      'udemy', 'coursera', 'unacademy', 'physics wallah', 'pw', 'accio',
      'acciojob', 'vimeo', 'zoom', 'google meet', 'google drive',
      'microsoft teams', 'khan academy', 'edx', 'loom', 'classplus',
      'teachmint', 'graphy'
    ]);
    if (genericExact.has(lower)) return true;
    const host = String(sourceHost || '').toLowerCase().replace(/^www\\./, '');
    if (host && lower === host) return true;
    const brand = getHostBrand(host);
    const compactLower = lower.replace(/[^a-z0-9]/g, '');
    if (brand && brand.length >= 3 && compactLower === brand.replace(/[^a-z0-9]/g, '')) return true;
    return false;
  }

  function countTranscriptWords(transcript) {
    const cleaned = String(transcript || '').replace(/\\[\\d{1,2}:\\d{2}(?::\\d{2})?\\]/g, ' ').trim();
    if (!cleaned) return 0;
    return cleaned.split(/\\s+/).length;
  }

  function pickFirstRealTitle(candidates, sourceHost) {
    for (const c of candidates) {
      const t = typeof c === 'string' ? c.trim() : '';
      if (t && !isGenericDisplayTitle(t, sourceHost)) return t;
    }
    return '';
  }

  function matchesExisting(existing, incoming) {
    if (!existing || !incoming) return false;
    if (existing.id && incoming.id && existing.id === incoming.id) return true;
    const exSid = typeof existing.sessionId === 'string' ? existing.sessionId.trim() : '';
    const inSid = typeof incoming.sessionId === 'string' ? incoming.sessionId.trim() : '';
    return Boolean(exSid && inSid && exSid === inSid);
  }

  function mergeSyncedRecord(existing, incoming) {
    const wordCount = countTranscriptWords(incoming.transcript);
    const sourceUrl =
      (existing && typeof existing.sourceUrl === 'string' && existing.sourceUrl.trim()) ||
      (typeof incoming.sourceUrl === 'string' && incoming.sourceUrl.trim()) ||
      '';
    const sourceHost =
      (existing && typeof existing.sourceHost === 'string' && existing.sourceHost.trim()) ||
      (typeof incoming.sourceHost === 'string' && incoming.sourceHost.trim()) ||
      deriveHostFromUrl(sourceUrl) ||
      '';
    const incomingReal = pickFirstRealTitle(
      [incoming.originalTitle, incoming.title, incoming.tabTitle],
      sourceHost
    );

    if (!existing) {
      const fallbackOrig = incomingReal || '';
      return {
        ...incoming,
        title: fallbackOrig,
        originalTitle: fallbackOrig || undefined,
        tabTitle: typeof incoming.tabTitle === 'string' ? incoming.tabTitle : fallbackOrig,
        sourceUrl,
        sourceHost,
        wordCount,
        source: 'extension'
      };
    }

    const existingOrig = pickFirstRealTitle([existing.originalTitle], sourceHost);
    const existingTitle = pickFirstRealTitle([existing.title], sourceHost);
    const existingTabTitle = pickFirstRealTitle([existing.tabTitle], sourceHost);
    const originalTitle = existingOrig || incomingReal || undefined;
    const title = existingTitle || existingOrig || incomingReal || '';
    const tabTitle = existingTabTitle || (typeof incoming.tabTitle === 'string' ? incoming.tabTitle : '') || title;
    const customTitle =
      typeof existing.customTitle === 'string' && existing.customTitle.trim()
        ? existing.customTitle.trim()
        : undefined;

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
      createdAt: existing.createdAt || incoming.createdAt || new Date().toISOString(),
      source: existing.source || 'extension',
      transcript: incoming.transcript,
      status: incoming.status,
      recordedRanges: incoming.recordedRanges,
      gaps: incoming.gaps,
      recordingEvents: incoming.recordingEvents,
      pendingChunks: incoming.pendingChunks,
      failedChunks: incoming.failedChunks,
      errorKind: incoming.errorKind,
      durationSeconds: incoming.durationSeconds,
      wordCount,
      lastRecordedTime: incoming.lastRecordedTime,
      continueFromSec: incoming.continueFromSec,
      chunksCount: incoming.chunksCount,
      language: incoming.language,
      provider: incoming.provider
    };
  }

  async function readAllWebsiteRecords() {
    let localRows = [];
    try {
      const existingRaw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      const parsed = existingRaw ? JSON.parse(existingRaw) : [];
      if (Array.isArray(parsed)) localRows = parsed.filter((r) => r && r.id);
    } catch (_) {}

    let idbRows = [];
    try {
      const db = await openWebsiteDb();
      idbRows = await new Promise((resolve) => {
        const tx = db.transaction(WEBSITE_STORE, 'readonly');
        const req = tx.objectStore(WEBSITE_STORE).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result.filter((r) => r && r.id) : []);
        req.onerror = () => resolve([]);
        tx.oncomplete = () => db.close();
      });
    } catch (_) {}

    const byId = new Map();
    for (const r of localRows) byId.set(r.id, r);
    for (const r of idbRows) {
      const local = byId.get(r.id);
      if (!local) {
        byId.set(r.id, r);
      } else {
        const sUrl = r.sourceUrl || local.sourceUrl || '';
        const sHost = r.sourceHost || local.sourceHost || deriveHostFromUrl(sUrl) || '';
        const realOrig = pickFirstRealTitle([r.originalTitle, local.originalTitle], sHost);
        const realTitle = pickFirstRealTitle([r.title, local.title, realOrig], sHost);
        byId.set(r.id, {
          ...r,
          sessionId: r.sessionId || local.sessionId,
          sourceUrl: sUrl,
          sourceHost: sHost,
          originalTitle: realOrig || undefined,
          title: realTitle || ''
        });
      }
    }
    return Array.from(byId.values());
  }

  async function saveToWebsiteStorage(incomingRecord) {
    const allExisting = await readAllWebsiteRecords();
    const match = allExisting.find((r) => matchesExisting(r, incomingRecord));
    const mergedRecord = mergeSyncedRecord(match, incomingRecord);

    try {
      const nextLocal = [
        mergedRecord,
        ...allExisting.filter((r) => r && r.id !== mergedRecord.id)
      ].slice(0, 60);
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(nextLocal));
    } catch (_) {}

    try {
      const db = await openWebsiteDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(WEBSITE_STORE, 'readwrite');
        tx.objectStore(WEBSITE_STORE).put(mergedRecord);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error || new Error('IndexedDB write failed.'));
        };
      });
    } catch (_) {}

    return mergedRecord;
  }

  function registerWebsiteTab() {
    if (!isNotesWebsiteContext()) return;
    try {
      chrome.runtime
        .sendMessage({
          type: 'REGISTER_WEBSITE_TAB',
          origin: window.location.origin,
          url: window.location.href
        })
        .catch(() => {});
    } catch (_) {}
  }

  async function syncRecords(records, switchTab) {
    if (!isNotesWebsiteContext()) return;
    const list = Array.isArray(records) ? records.filter((r) => r && r.id) : [];
    if (!list.length) {
      if (switchTab) {
        window.postMessage(
          { source: 'NOTES_EXTENSION_BRIDGE', type: 'OPEN_TRANSCRIPTS_TAB' },
          window.location.origin
        );
      }
      return;
    }

    const syncedIds = [];
    const mergedRecords = [];
    for (const rec of list) {
      const saved = await saveToWebsiteStorage(rec);
      mergedRecords.push(saved);
      syncedIds.push(rec.id);
    }

    try {
      await chrome.runtime.sendMessage({
        type: 'ACK_WEBSITE_SYNC',
        ids: syncedIds
      });
    } catch (_) {}

    const primaryId = mergedRecords[0].id;

    window.postMessage(
      {
        source: 'NOTES_EXTENSION_BRIDGE',
        type: 'TRANSCRIPT_SYNCED',
        id: primaryId,
        records: mergedRecords
      },
      window.location.origin
    );

    try {
      window.dispatchEvent(
        new CustomEvent('notes:transcripts-updated', {
          detail: { id: primaryId, records: mergedRecords, source: 'bridge' }
        })
      );
    } catch (_) {}

    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('notes_transcripts_sync');
        ch.postMessage({ type: 'TRANSCRIPTS_UPDATED', id: primaryId });
        ch.close();
      }
    } catch (_) {}
  }

  async function pullAllPendingSyncs(switchTabIfFound) {
    if (!isNotesWebsiteContext() || isSyncing) return;
    isSyncing = true;
    try {
      const resp = await chrome.runtime.sendMessage({
        type: 'GET_PENDING_WEBSITE_SYNC'
      });
      if (resp && resp.ok && Array.isArray(resp.records) && resp.records.length) {
        await syncRecords(resp.records, true);
      } else if (switchTabIfFound) {
        window.postMessage(
          { source: 'NOTES_EXTENSION_BRIDGE', type: 'OPEN_TRANSCRIPTS_TAB' },
          window.location.origin
        );
      }
    } catch (_) {
      // Extension context may be reloading
    } finally {
      isSyncing = false;
    }
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || !isNotesWebsiteContext()) return false;
    if (message.type === 'SYNC_NEW_RECORDING') {
      const incoming = Array.isArray(message.records) ? message.records : null;
      const run = incoming && incoming.length
        ? syncRecords(incoming, true)
        : pullAllPendingSyncs(true);
      run
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ ok: false }));
      return true;
    }
    return false;
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local' || !isNotesWebsiteContext()) return;
    if (
      changes.pendingWebsiteSync &&
      Array.isArray(changes.pendingWebsiteSync.newValue) &&
      changes.pendingWebsiteSync.newValue.length > 0
    ) {
      syncRecords(changes.pendingWebsiteSync.newValue, true);
    }
  });

  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin) return;
    if (
      event.data &&
      event.data.source === 'NOTES_WEBSITE' &&
      event.data.type === 'WEBSITE_READY'
    ) {
      if (document.documentElement && document.documentElement.dataset) {
        document.documentElement.dataset.notesWebsite = 'true';
      }
      registerWebsiteTab();
      pullAllPendingSyncs(false);
    }
  });

  if (isNotesWebsiteContext()) {
    registerWebsiteTab();
    pullAllPendingSyncs(false);
  }
})();
`;
