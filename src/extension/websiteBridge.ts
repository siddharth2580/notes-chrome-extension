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

  async function saveToWebsiteStorage(record) {
    try {
      const existingRaw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      const existing = existingRaw ? JSON.parse(existingRaw) : [];
      const merged = [
        record,
        ...(Array.isArray(existing) ? existing.filter((r) => r && r.id !== record.id) : [])
      ].slice(0, 50);
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(merged));
    } catch (_) {}

    try {
      const db = await openWebsiteDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(WEBSITE_STORE, 'readwrite');
        tx.objectStore(WEBSITE_STORE).put(record);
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
    for (const rec of list) {
      const resolvedTitle =
        (typeof rec.originalTitle === 'string' && rec.originalTitle.trim()) ||
        (typeof rec.title === 'string' && rec.title.trim()) ||
        (typeof rec.tabTitle === 'string' && rec.tabTitle.trim()) ||
        '';
      const cleanRecord = {
        ...rec,
        title: resolvedTitle || rec.title || '',
        originalTitle: resolvedTitle || rec.originalTitle || '',
        sourceUrl: typeof rec.sourceUrl === 'string' ? rec.sourceUrl : '',
        sourceHost: typeof rec.sourceHost === 'string' ? rec.sourceHost : '',
        source: 'extension'
      };
      await saveToWebsiteStorage(cleanRecord);
      syncedIds.push(cleanRecord.id);
    }

    try {
      await chrome.runtime.sendMessage({
        type: 'ACK_WEBSITE_SYNC',
        ids: syncedIds
      });
    } catch (_) {}

    window.postMessage(
      {
        source: 'NOTES_EXTENSION_BRIDGE',
        type: 'TRANSCRIPT_SYNCED',
        id: list[0].id,
        records: list
      },
      window.location.origin
    );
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
