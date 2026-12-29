export const CONTENT_JS = `(() => {
  if (window.__NOTES_SMART_CONTROLLER__) {
    return;
  }

  const COPY = {
    en: {
      countdownTitle: 'Recording starts in',
      countdownInline: (sec) => \`Recording starts in \${sec}...\`,
      waitingTitle: 'Waiting for video to play...',
      waitingSub: 'Press play on your class video to start recording automatically.',
      statusStarting: (sec) => \`Starting in \${sec}...\`,
      statusWaiting: 'Waiting for video to play...',
      statusRecording: 'Recording',
      statusRecordingSaved: (n) => \`Recording · \${n} saved\`,
      statusPausedVideo: 'Paused - Video Stopped',
      statusPausedFrozen: 'Paused - Video Froze',
      statusPausedSilent: 'Paused - No Speech',
      statusPausedAd: 'Paused - Ad Playing',
      statusPausedSkip: 'Break Mode (Paused)',
      statusPausedManual: 'Paused',
      statusPausedRefresh: 'Paused - Page Refreshed',
      statusRewound: 'Rewound',
      statusProcessing: (n) => (n > 0 ? \`Processing Chunk #\${n}\` : 'Processing Chunk'),
      btnPause: 'Pause',
      btnResume: 'Resume',
      btnSkipBreak: 'Skip Break',
      btnSkipBreakActive: 'Skip Break On',
      btnEvents: 'Events',
      btnStopSave: 'Stop & Save',
      btnCancel: 'Cancel',
      btnGeminiKey: 'Gemini Key',
      btnDismiss: 'Dismiss',
      eventsTitle: 'Recording Events',
      eventsRecordedHeading: 'Recorded ranges',
      eventsGapsHeading: 'Gaps & events',
      eventsEmpty: 'No events recorded yet.',
      gapReasonPaused: 'video paused',
      gapReasonFrozen: 'video froze',
      gapReasonSilent: 'no speech / break',
      gapReasonAd: 'ad',
      gapReasonSkipped: 'skipped',
      gapReasonRewoundWait: 'already recorded part replayed',
      eventPausedClosed: (from, to) =>
        \`Paused \${from} - \${to} (video paused). Recording resumed from \${to}.\`,
      eventFrozenClosed: (from, to) =>
        \`Paused \${from} - \${to} (video froze). Recording resumed.\`,
      eventSilentClosed: (from, to) =>
        \`Paused \${from} - \${to} (no speech / break). Recording resumed.\`,
      eventAdClosed: (from, to) =>
        \`Paused \${from} - \${to} (ad). Recording resumed.\`,
      eventSkippedClosed: (from, to) =>
        \`Skipped \${from} - \${to}. Recording resumed from \${to}.\`,
      skipBreakActiveMsg:
        'Break mode active. Recording is paused. Press play on your video when you are done skipping ahead.',
      skipBreakExpiredMsg:
        'Break mode turned off after 10 minutes without playing. Recording stays paused.',
      apiPendingMsg: (n) =>
        \`Gemini API issue (limit or provider problem). Recording continues; \${n} chunk(s) waiting.\`,
      apiQuotaAuthMsg:
        'Your API key limit is reached or the provider has a problem. Try again after the limit resets or the provider recovers.',
      incompleteSavedMsg: (ts, n) =>
        \`Transcript saved up to \${ts}. \${n} part(s) waiting for the API.\`,
      rewoundMsg: (ts) =>
        \`You rewound the video. Already recorded up to [\${ts}]. Recording will resume automatically when the video reaches [\${ts}]. You can also skip forward to [\${ts}] to save time.\`,
      rewoundCatchUp: (mmss) => \`Remaining to catch up: \${mmss}\`,
      videoCompletedSaved: 'Video completed. Transcript saved.',
      manualFinished: 'Verbatim transcript synced to Saved Transcripts!',
      keyPopTitle: 'Update Google Gemini API Key',
      keyPopLabel: 'Gemini API Key',
      keyPopCancel: 'Cancel',
      keyPopSave: 'Save Key',
      keyMissing: 'Please enter your Google Gemini API key.',
      keyUpdated: 'Updated Google Gemini API key.',
      recordedUpToPrefix: 'Recorded up to',
      pageRefreshedMsg: (ts) =>
        \`Page was refreshed. Recorded up to \${ts}. Press play to continue.\`
    },
    hi: {
      countdownTitle: 'Recording shuru ho rahi hai',
      countdownInline: (sec) => \`Recording shuru ho rahi hai \${sec}...\`,
      waitingTitle: 'Video play hone ka intezaar hai...',
      waitingSub: 'Recording apne aap shuru karne ke liye class video play karein.',
      statusStarting: (sec) => \`Shuru hone mein \${sec}...\`,
      statusWaiting: 'Video play hone ka intezaar hai...',
      statusRecording: 'Recording',
      statusRecordingSaved: (n) => \`Recording · \${n} saved\`,
      statusPausedVideo: 'Paused - Video ruka hua hai',
      statusPausedFrozen: 'Paused - Video freeze hua',
      statusPausedSilent: 'Paused - Koi aawaz nahi',
      statusPausedAd: 'Paused - Ad chal raha hai',
      statusPausedSkip: 'Break Mode (Paused)',
      statusPausedManual: 'Paused',
      statusPausedRefresh: 'Paused - Page refresh hua',
      statusRewound: 'Peeche Kiya',
      statusProcessing: (n) => (n > 0 ? \`Chunk #\${n} process ho raha hai\` : 'Chunk process ho raha hai'),
      btnPause: 'Pause',
      btnResume: 'Resume',
      btnSkipBreak: 'Skip Break',
      btnSkipBreakActive: 'Skip Break On',
      btnEvents: 'Events',
      btnStopSave: 'Stop aur Save',
      btnCancel: 'Cancel',
      btnGeminiKey: 'Gemini Key',
      btnDismiss: 'Band karein',
      eventsTitle: 'Recording Events',
      eventsRecordedHeading: 'Recorded ranges',
      eventsGapsHeading: 'Gaps aur events',
      eventsEmpty: 'Abhi koi event record nahi hua.',
      gapReasonPaused: 'video pause hua',
      gapReasonFrozen: 'video freeze hua',
      gapReasonSilent: 'koi aawaz nahi / break',
      gapReasonAd: 'ad',
      gapReasonSkipped: 'skipped',
      gapReasonRewoundWait: 'pehle record hua part dobara chala',
      eventPausedClosed: (from, to) =>
        \`Paused \${from} - \${to} (video pause hua). Recording \${to} se resume hui.\`,
      eventFrozenClosed: (from, to) =>
        \`Paused \${from} - \${to} (video freeze hua). Recording resume hui.\`,
      eventSilentClosed: (from, to) =>
        \`Paused \${from} - \${to} (koi aawaz nahi / break). Recording resume hui.\`,
      eventAdClosed: (from, to) =>
        \`Paused \${from} - \${to} (ad). Recording resume hui.\`,
      eventSkippedClosed: (from, to) =>
        \`Skipped \${from} - \${to}. Recording \${to} se resume hui.\`,
      skipBreakActiveMsg:
        'Break mode on hai. Recording paused hai. Skip karne ke baad jab video play karenge, recording resume ho jayegi.',
      skipBreakExpiredMsg:
        '10 minute tak video play na hone par break mode band ho gaya. Recording paused hi rahegi.',
      apiPendingMsg: (n) =>
        \`Gemini API issue (limit ya provider problem). Recording jaari hai; \${n} chunk(s) waiting.\`,
      apiQuotaAuthMsg:
        'Aapki API key ki limit khatam ho gayi hai ya provider mein problem hai. Limit reset hone ya provider theek hone ke baad dobara try karein.',
      incompleteSavedMsg: (ts, n) =>
        \`Transcript \${ts} tak save hui hai. \${n} part(s) API ka intezaar kar rahe hain.\`,
      rewoundMsg: (ts) =>
        \`Aapne video peeche kar diya hai. [\${ts}] tak pehle hi record ho chuka hai. Jab video [\${ts}] par pahunchega, recording apne aap resume ho jayegi. Time bachane ke liye aap seedha [\${ts}] par skip kar sakte hain.\`,
      rewoundCatchUp: (mmss) => \`Catch up karne mein baaki: \${mmss}\`,
      videoCompletedSaved: 'Video complete ho gaya. Transcript save ho gayi.',
      manualFinished: 'Verbatim transcript Saved Transcripts mein sync ho gayi!',
      keyPopTitle: 'Google Gemini API Key Update Karein',
      keyPopLabel: 'Gemini API Key',
      keyPopCancel: 'Cancel',
      keyPopSave: 'Key Save Karein',
      keyMissing: 'Kripya apni Google Gemini API key daalein.',
      keyUpdated: 'Google Gemini API key update ho gayi.',
      recordedUpToPrefix: 'Record hua',
      pageRefreshedMsg: (ts) =>
        \`Page refresh ho gaya tha. \${ts} tak record ho chuka hai. Continue karne ke liye play karein.\`
    }
  };

  const FORWARD_TOLERANCE_SEC = 3;
  const REWIND_TOLERANCE_SEC = 3;
  const REWIND_RESUME_TOLERANCE_SEC = 1;
  const EVENT_CARD_AUTO_HIDE_MS = 20000;
  const SKIP_MODE_TIMEOUT_MS = 10 * 60 * 1000;
  const OVERLAY_GAP_PX = 12;
  const VIEWPORT_PAD_PX = 8;

  const controller = {
    state: null,
    lang: 'en',
    hostEl: null,
    shadow: null,
    els: {},
    overlayHostEl: null,
    overlayShadow: null,
    overlayEls: {},

    // Timers
    timerInterval: null,
    videoScanInterval: null,
    bufferDebounceTimer: null,
    countdownInterval: null,
    overlayAutoHideTimer: null,
    skipModeTimeoutTimer: null,
    teardownTimer: null,
    lastSyncSentAt: 0,

    // Video tracking (strictly based on video.currentTime, NOT wall-clock time)
    trackedVideo: null,
    videoListenersBound: false,
    recordedUntil: 0,
    isSeeking: false,
    lastObservedVideoTime: 0,
    lastObservedWallAt: 0,
    countdownRemaining: 0,
    skipMode: false,
    skipFromSec: 0,
    pendingChunksCount: 0,
    eventsOpen: false,
    activeSegmentStart: null,
    openGap: null, // { type: 'paused'|'frozen'|'silent'|'ad'|'skipped'|'rewound-wait', from: number }
    recordedRanges: [],
    gaps: [],
    recordingEvents: [],
    localMode: 'idle', // 'idle' | 'countdown' | 'waiting_for_play' | 'recording' | 'paused_video' | 'paused_frozen' | 'paused_silent' | 'paused_ad' | 'paused_skip' | 'paused_manual' | 'paused_refresh' | 'rewound' | 'processing' | 'finished'

    // Locked class metadata captured at Start (never overwritten by SPA navigation)
    sessionTitle: '',
    sessionOriginalTitle: '',
    sessionSourceUrl: '',
    sessionSourceHost: '',
    titleRetryTimer: null,

    // Dragging & layout listeners
    dragging: false,
    dragOffsetX: 0,
    dragOffsetY: 0,
    uiListenersBound: false,
    hasCustomPosition: false,

    c() {
      return COPY[this.lang === 'hi' ? 'hi' : 'en'] || COPY.en;
    },

    formatHMS(totalSeconds) {
      const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
      const h = Math.floor(s / 3600);
      const m = Math.floor((s % 3600) / 60);
      const rem = s % 60;
      return [h, m, rem].map((n) => String(n).padStart(2, '0')).join(':');
    },

    formatCatchUpMMSS(diffSeconds) {
      const s = Math.max(0, Math.ceil(Number(diffSeconds) || 0));
      const m = Math.floor(s / 60);
      const rem = s % 60;
      return \`\${String(m).padStart(2, '0')}:\${String(rem).padStart(2, '0')}\`;
    },

    getVideoCurrentTime(video) {
      const v = video || this.trackedVideo;
      if (!v || !Number.isFinite(v.currentTime)) return this.recordedUntil || 0;
      return Math.max(0, v.currentTime);
    },

    isVideoActuallyPlaying(video) {
      const v = video || this.trackedVideo;
      return Boolean(v && !v.paused && !v.ended && v.readyState >= 2);
    },

    isAdPlaying(video) {
      const v = video || this.trackedVideo;
      const player =
        (v && typeof v.closest === 'function' && v.closest('.html5-video-player')) ||
        document.querySelector('.html5-video-player');
      if (!player || !player.classList) return false;
      return (
        player.classList.contains('ad-showing') ||
        player.classList.contains('ad-interrupting')
      );
    },

    findPrimaryVideo() {
      const videos = Array.from(document.querySelectorAll('video'));
      if (!videos.length) return null;
      const playing = videos.find((v) => !v.paused && !v.ended && v.readyState >= 2);
      if (playing) return playing;
      let best = videos[0];
      let bestArea = 0;
      for (const v of videos) {
        const rect = v.getBoundingClientRect();
        const area = rect.width * rect.height;
        if (area > bestArea) {
          bestArea = area;
          best = v;
        }
      }
      return best;
    },

    isElementVisible(el) {
      if (!el || !el.getBoundingClientRect) return false;
      const rect = el.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) return false;
      try {
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
          return false;
        }
      } catch (_) {}
      return true;
    },

    readElementText(el) {
      if (!el) return '';
      const raw = typeof el.innerText === 'string' && el.innerText.trim()
        ? el.innerText
        : el.textContent || '';
      return String(raw).replace(/\\s+/g, ' ').trim();
    },

    getHostBrand(sourceHost) {
      const host = String(sourceHost || '').toLowerCase().replace(/^www\\./, '');
      if (!host) return '';
      const parts = host.split('.').filter(Boolean);
      if (!parts.length) return '';
      if (parts.length >= 3 && ['co', 'com', 'org', 'ac', 'edu', 'in'].includes(parts[parts.length - 2])) {
        return parts[parts.length - 3];
      }
      return parts.length >= 2 ? parts[parts.length - 2] : parts[0];
    },

    isGenericClassTitle(rawTitle, sourceHost) {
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
      const brand = this.getHostBrand(host);
      const compactLower = lower.replace(/[^a-z0-9]/g, '');
      if (brand && brand.length >= 3 && compactLower === brand.replace(/[^a-z0-9]/g, '')) return true;
      return false;
    },

    cleanClassTitle(rawTitle, sourceHost) {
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
      const brand = this.getHostBrand(sourceHost).replace(/[^a-z0-9]/g, '');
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
    },

    findVisibleHeadingNearVideo(videoEl) {
      if (!videoEl || !videoEl.getBoundingClientRect) return '';
      const vRect = videoEl.getBoundingClientRect();
      const vCenterX = vRect.left + vRect.width / 2;
      const vCenterY = vRect.top + vRect.height / 2;

      const pickFromContainer = (container, tagName) => {
        if (!container || !container.querySelectorAll) return '';
        const nodes = Array.from(container.querySelectorAll(tagName));
        let bestText = '';
        let bestScore = Infinity;
        for (const el of nodes) {
          if (this.hostEl && (el === this.hostEl || this.hostEl.contains(el))) continue;
          if (!this.isElementVisible(el)) continue;
          const text = this.readElementText(el);
          if (!text || text.length < 2) continue;
          const r = el.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          const dist = Math.hypot(cx - vCenterX, cy - vCenterY);
          // Prefer headings above or very close to the player
          const score = r.bottom <= vRect.bottom + 140 ? dist : dist + 400;
          if (score < bestScore) {
            bestScore = score;
            bestText = text;
          }
        }
        return bestText;
      };

      // Walk up ancestors around the <video> first
      let node = videoEl.parentElement;
      for (let depth = 0; depth < 6 && node && node !== document.body; depth++, node = node.parentElement) {
        const h1 = pickFromContainer(node, 'h1');
        if (h1) return h1;
      }
      node = videoEl.parentElement;
      for (let depth = 0; depth < 6 && node && node !== document.body; depth++, node = node.parentElement) {
        const h2 = pickFromContainer(node, 'h2');
        if (h2) return h2;
      }
      return '';
    },

    findVisibleHeaderHeading(tagName) {
      const containers = [
        ...Array.from(document.querySelectorAll('header, [role="banner"], main header, [class*="lesson-header" i], [class*="lecture-header" i], [class*="video-header" i], [class*="player-header" i], [class*="class-header" i]')),
        document.querySelector('main'),
        document.body
      ].filter(Boolean);

      for (const container of containers) {
        const nodes = Array.from(container.querySelectorAll(tagName));
        for (const el of nodes) {
          if (this.hostEl && (el === this.hostEl || this.hostEl.contains(el))) continue;
          if (!this.isElementVisible(el)) continue;
          const text = this.readElementText(el);
          if (text && text.length >= 2) return text;
        }
      }
      return '';
    },

    captureClassTitleAndSource(forceFresh = false) {
      if (
        !forceFresh &&
        this.sessionTitle &&
        !this.isGenericClassTitle(this.sessionTitle, this.sessionSourceHost)
      ) {
        return {
          title: this.sessionTitle,
          originalTitle: this.sessionOriginalTitle || this.sessionTitle,
          sourceUrl: this.sessionSourceUrl,
          sourceHost: this.sessionSourceHost
        };
      }

      const sourceUrl = String(window.location.href || '').trim();
      const sourceHost = String(window.location.hostname || '')
        .trim()
        .replace(/^www\\./i, '');
      const isYouTube = /(^|\\.)youtube\\.com$|(^|\\.)youtu\\.be$/i.test(sourceHost);
      const docTitleRaw = String(document.title || '').trim();

      let candidate = '';

      // (a) YouTube: h1.ytd-watch-metadata / #title h1 / meta[name="title"]
      if (isYouTube) {
        const ytSelectors = [
          'h1.ytd-watch-metadata yt-formatted-string',
          'h1.ytd-watch-metadata',
          '#title h1 yt-formatted-string',
          '#title h1'
        ];
        for (const sel of ytSelectors) {
          const el = document.querySelector(sel);
          if (el && this.isElementVisible(el)) {
            const text = this.readElementText(el);
            if (text) {
              candidate = text;
              break;
            }
          }
        }
        if (!candidate) {
          const metaEl = document.querySelector('meta[name="title"]');
          const metaContent = metaEl && metaEl.getAttribute('content');
          if (metaContent && metaContent.trim()) {
            candidate = metaContent.trim();
          }
        }
      }

      // (b) Any site: first visible h1, then h2, near <video> or in page header
      if (!candidate) {
        const primaryVideo = this.trackedVideo || this.findPrimaryVideo();
        candidate =
          this.findVisibleHeadingNearVideo(primaryVideo) ||
          this.findVisibleHeaderHeading('h1') ||
          this.findVisibleHeaderHeading('h2');
      }

      // (c) Otherwise document.title
      if (!candidate) {
        candidate = docTitleRaw;
      }

      let cleaned = this.cleanClassTitle(candidate, sourceHost);
      if (this.isGenericClassTitle(cleaned, sourceHost)) {
        const docCleaned = this.cleanClassTitle(docTitleRaw, sourceHost);
        if (!this.isGenericClassTitle(docCleaned, sourceHost)) {
          cleaned = docCleaned;
        } else {
          cleaned = 'Online Class';
        }
      }

      return {
        title: cleaned,
        originalTitle: cleaned,
        sourceUrl,
        sourceHost
      };
    },

    sendMsg(payload) {
      try {
        return chrome.runtime.sendMessage(payload).catch(() => {});
      } catch (_) {
        return Promise.resolve();
      }
    },

    syncVideoTimeToBackground(force = false) {
      const now = Date.now();
      if (!force && now - this.lastSyncSentAt < 1000) return;
      this.lastSyncSentAt = now;
      this.sendMsg({
        type: 'SYNC_VIDEO_TIME',
        recordedUntil: this.recordedUntil,
        currentVideoTime: this.getVideoCurrentTime(),
        forwardRemainingSec: 0
      });
    },

    // -------------------- Timer Cleanup --------------------

    clearCountdownTimer() {
      if (this.countdownInterval) {
        clearInterval(this.countdownInterval);
        this.countdownInterval = null;
      }
    },

    clearBufferDebounce() {
      if (this.bufferDebounceTimer) {
        clearTimeout(this.bufferDebounceTimer);
        this.bufferDebounceTimer = null;
      }
    },

    clearOverlayAutoHide() {
      if (this.overlayAutoHideTimer) {
        clearTimeout(this.overlayAutoHideTimer);
        this.overlayAutoHideTimer = null;
      }
    },

    clearSkipModeTimer() {
      if (this.skipModeTimeoutTimer) {
        clearTimeout(this.skipModeTimeoutTimer);
        this.skipModeTimeoutTimer = null;
      }
    },

    getGapReasonText(type) {
      const c = this.c();
      if (type === 'paused') return c.gapReasonPaused;
      if (type === 'frozen') return c.gapReasonFrozen;
      if (type === 'silent') return c.gapReasonSilent;
      if (type === 'ad') return c.gapReasonAd;
      if (type === 'skipped') return c.gapReasonSkipped;
      if (type === 'rewound' || type === 'rewound-wait') return c.gapReasonRewoundWait;
      return type || '';
    },

    pushTimelineUpdate() {
      this.sendMsg({
        type: 'TIMELINE_UPDATE',
        recordedRanges: this.recordedRanges,
        gaps: this.gaps,
        recordingEvents: this.recordingEvents
      });
      this.renderEventsPanel();
    },

    closeActiveRecordedSegment(endSec) {
      if (this.activeSegmentStart === null) return;
      const from = Math.max(0, this.activeSegmentStart);
      const to = Math.max(from, Number(endSec) || 0);
      this.activeSegmentStart = null;
      if (to - from >= 0.5) {
        const last = this.recordedRanges[this.recordedRanges.length - 1];
        if (last && from <= last.to + 1.5) {
          last.to = Math.max(last.to, to);
        } else {
          this.recordedRanges.push({ from: Math.floor(from), to: Math.floor(to) });
        }
      }
    },

    openRecordedSegment(startSec) {
      this.activeSegmentStart = Math.max(0, Number(startSec) || 0);
    },

    startGap(type, fromSec) {
      const safeFrom = Math.max(0, Number(fromSec) || 0);
      this.closeActiveRecordedSegment(safeFrom);
      this.openGap = { type, from: Math.floor(safeFrom) };
    },

    closeGap(toSec, showNotification = true) {
      if (!this.openGap) return null;
      const type = this.openGap.type;
      const from = Math.max(0, Math.floor(Number(this.openGap.from) || 0));
      const to = Math.max(from, Math.floor(Number(toSec) || 0));
      const closed = { type, from, to, reason: this.getGapReasonText(type), closedAt: Date.now() };
      this.openGap = null;

      // Record each cycle as a separate entry (only record non-trivial gaps, freeze, or ad events)
      if (to > from || type === 'frozen' || type === 'ad') {
        this.gaps.push({ type, from, to });
        this.recordingEvents.unshift({
          id: \`ev-\${Date.now()}-\${Math.random().toString(36).slice(2, 6)}\`,
          kind: 'gap',
          type,
          from,
          to,
          timestamp: Date.now()
        });
        this.pushTimelineUpdate();

        if (showNotification && type !== 'rewound-wait' && type !== 'rewound') {
          const c = this.c();
          const fHMS = this.formatHMS(from);
          const tHMS = this.formatHMS(to);
          let msg = '';
          if (type === 'paused') msg = c.eventPausedClosed(fHMS, tHMS);
          else if (type === 'frozen') msg = c.eventFrozenClosed(fHMS, tHMS);
          else if (type === 'silent') msg = c.eventSilentClosed(fHMS, tHMS);
          else if (type === 'ad') msg = c.eventAdClosed(fHMS, tHMS);
          else if (type === 'skipped') msg = c.eventSkippedClosed(fHMS, tHMS);
          if (msg) {
            this.showOverlay({
              variant: 'info',
              msg,
              autoHideMs: EVENT_CARD_AUTO_HIDE_MS
            });
          }
        }
      }
      return closed;
    },

    recordApiEvent(text) {
      this.recordingEvents.unshift({
        id: \`api-\${Date.now()}\`,
        kind: 'api',
        type: 'api',
        from: Math.floor(this.recordedUntil || 0),
        to: Math.floor(this.recordedUntil || 0),
        text,
        timestamp: Date.now()
      });
      this.renderEventsPanel();
    },

    getLiveRecordedRanges() {
      const copy = this.recordedRanges.map((r) => ({ from: r.from, to: r.to }));
      if (this.activeSegmentStart !== null && this.recordedUntil > this.activeSegmentStart) {
        copy.push({ from: Math.floor(this.activeSegmentStart), to: Math.floor(this.recordedUntil) });
      }
      return copy;
    },

    enterSkipBreakMode() {
      if (
        this.localMode !== 'recording' &&
        this.localMode !== 'paused_video' &&
        this.localMode !== 'paused_frozen' &&
        this.localMode !== 'paused_silent' &&
        this.localMode !== 'paused_ad' &&
        this.localMode !== 'paused_manual' &&
        this.localMode !== 'paused_refresh'
      ) {
        return;
      }
      this.clearBufferDebounce();
      this.clearSkipModeTimer();

      const fromSec = this.recordedUntil;
      if (this.openGap) {
        // Convert current pause into a skipped gap from recordedUntil
        this.openGap = { type: 'skipped', from: Math.floor(fromSec) };
      } else {
        this.startGap('skipped', fromSec);
      }

      this.skipMode = true;
      this.skipFromSec = Math.floor(fromSec);
      this.localMode = 'paused_skip';

      this.sendMsg({
        type: 'SKIP_BREAK',
        recordedUntil: this.recordedUntil,
        videoTime: this.getVideoCurrentTime()
      });

      this.skipModeTimeoutTimer = setTimeout(() => {
        if (!this.skipMode) return;
        this.skipMode = false;
        this.clearSkipModeTimer();
        if (this.localMode === 'paused_skip') {
          this.localMode = 'paused_manual';
          this.openGap = { type: 'paused', from: Math.floor(this.skipFromSec) };
          this.showOverlay({
            variant: 'warning',
            msg: this.c().skipBreakExpiredMsg,
            autoHideMs: EVENT_CARD_AUTO_HIDE_MS
          });
          this.renderAll();
        }
      }, SKIP_MODE_TIMEOUT_MS);

      this.renderAll();
      this.showOverlay({
        variant: 'info',
        title: this.c().statusPausedSkip,
        msg: this.c().skipBreakActiveMsg
      });
    },

    // -------------------- Video Listener Binding --------------------

    unbindVideo() {
      if (this.trackedVideo && this.videoListenersBound) {
        this.trackedVideo.removeEventListener('pause', this.onVideoPause);
        this.trackedVideo.removeEventListener('waiting', this.onVideoWaiting);
        this.trackedVideo.removeEventListener('stalled', this.onVideoWaiting);
        this.trackedVideo.removeEventListener('playing', this.onVideoPlaying);
        this.trackedVideo.removeEventListener('play', this.onVideoPlaying);
        this.trackedVideo.removeEventListener('seeking', this.onVideoSeeking);
        this.trackedVideo.removeEventListener('seeked', this.onVideoSeeked);
        this.trackedVideo.removeEventListener('timeupdate', this.onVideoTimeUpdate);
        this.trackedVideo.removeEventListener('ended', this.onVideoEnded);
        this.trackedVideo.removeEventListener('emptied', this.onVideoReload);
        this.trackedVideo.removeEventListener('loadstart', this.onVideoReload);
      }
      this.trackedVideo = null;
      this.videoListenersBound = false;
    },

    bindVideo(video) {
      if (!video || video === this.trackedVideo) return;
      this.unbindVideo();
      this.trackedVideo = video;
      this.videoListenersBound = true;
      this.isSeeking = Boolean(video.seeking);
      this.lastObservedVideoTime = this.getVideoCurrentTime(video);
      this.lastObservedWallAt = Date.now();

      video.addEventListener('pause', this.onVideoPause);
      video.addEventListener('waiting', this.onVideoWaiting);
      video.addEventListener('stalled', this.onVideoWaiting);
      video.addEventListener('playing', this.onVideoPlaying);
      video.addEventListener('play', this.onVideoPlaying);
      video.addEventListener('seeking', this.onVideoSeeking);
      video.addEventListener('seeked', this.onVideoSeeked);
      video.addEventListener('timeupdate', this.onVideoTimeUpdate);
      video.addEventListener('ended', this.onVideoEnded);
      video.addEventListener('emptied', this.onVideoReload);
      video.addEventListener('loadstart', this.onVideoReload);
    },

    onVideoReload: () => {
      const self = window.__NOTES_SMART_CONTROLLER__;
      if (!self) return;
      self.clearBufferDebounce();
      self.isSeeking = false;
      self.lastObservedWallAt = Date.now();
    },

    onVideoSeeking: () => {
      const self = window.__NOTES_SMART_CONTROLLER__;
      if (!self) return;
      self.isSeeking = true;
      self.clearBufferDebounce();
    },

    onVideoSeeked: () => {
      const self = window.__NOTES_SMART_CONTROLLER__;
      if (!self) return;
      self.isSeeking = false;
      self.clearBufferDebounce();
      const v = self.trackedVideo;
      if (!v) return;
      const current = self.getVideoCurrentTime(v);
      self.lastObservedVideoTime = current;
      self.lastObservedWallAt = Date.now();

      if (
        self.localMode === 'idle' ||
        self.localMode === 'countdown' ||
        self.localMode === 'waiting_for_play' ||
        self.localMode === 'processing' ||
        self.localMode === 'finished'
      ) {
        return;
      }

      self.evaluateVideoPosition(current, true);
    },

    onVideoTimeUpdate: () => {
      const self = window.__NOTES_SMART_CONTROLLER__;
      if (!self) return;
      const v = self.trackedVideo;
      if (!v || self.isSeeking || v.seeking) return;

      const current = self.getVideoCurrentTime(v);
      const now = Date.now();
      const dtSec = Math.max(0, (now - (self.lastObservedWallAt || now)) / 1000);
      const rate = Number.isFinite(v.playbackRate) && v.playbackRate > 0 ? v.playbackRate : 1;

      if (self.isAdPlaying(v)) {
        self.handleAdStart();
        return;
      }
      if (self.localMode === 'paused_ad') {
        self.handleAdEnd(v);
        return;
      }

      if (self.localMode === 'waiting_for_play' && self.isVideoActuallyPlaying(v)) {
        self.beginRecordingFromVideo(v);
        self.lastObservedVideoTime = current;
        self.lastObservedWallAt = now;
        return;
      }

      if (self.localMode === 'recording') {
        const maxLegitAdvance = Math.max(FORWARD_TOLERANCE_SEC, dtSec * rate + 2.5);
        if (current > self.recordedUntil + maxLegitAdvance) {
          self.handleForwardSkip(current);
        } else if (current < self.recordedUntil - REWIND_TOLERANCE_SEC) {
          self.enterRewoundMode(current);
        } else if (current > self.recordedUntil) {
          self.recordedUntil = current;
          self.syncVideoTimeToBackground(false);
        }
      } else if (self.localMode === 'rewound') {
        self.evaluateVideoPosition(current, false);
      }

      self.lastObservedVideoTime = current;
      self.lastObservedWallAt = now;
      self.updateLiveDisplays();
    },

    onVideoPause: () => {
      const self = window.__NOTES_SMART_CONTROLLER__;
      if (!self) return;
      self.clearBufferDebounce();
      const v = self.trackedVideo;
      if (v && (v.ended || (Number.isFinite(v.duration) && v.duration > 0 && v.currentTime >= v.duration - 0.5))) {
        return;
      }
      if (self.skipMode || self.localMode === 'paused_ad') {
        return;
      }
      if (self.isAdPlaying(v)) {
        self.handleAdStart();
        return;
      }
      if (self.localMode === 'recording') {
        const current = self.getVideoCurrentTime(v);
        if (!self.isSeeking && current >= self.recordedUntil && current <= self.recordedUntil + FORWARD_TOLERANCE_SEC) {
          self.recordedUntil = current;
        }
        self.startGap('paused', self.recordedUntil);
        self.localMode = 'paused_video';
        self.sendMsg({
          type: 'VIDEO_EVENT',
          event: 'paused',
          gapType: 'paused',
          recordedUntil: self.recordedUntil,
          videoTime: current,
          reason: self.c().statusPausedVideo
        });
        self.renderAll();
      }
    },

    onVideoWaiting: () => {
      const self = window.__NOTES_SMART_CONTROLLER__;
      if (!self || self.localMode !== 'recording' || self.skipMode) return;
      self.clearBufferDebounce();
      self.bufferDebounceTimer = setTimeout(() => {
        const v = self.trackedVideo;
        if (
          v &&
          !v.paused &&
          !v.ended &&
          !v.seeking &&
          !self.isSeeking &&
          v.readyState < 3 &&
          self.localMode === 'recording' &&
          !self.skipMode
        ) {
          const current = self.getVideoCurrentTime(v);
          self.startGap('frozen', current);
          self.localMode = 'paused_frozen';
          self.sendMsg({
            type: 'VIDEO_EVENT',
            event: 'paused',
            gapType: 'frozen',
            recordedUntil: self.recordedUntil,
            videoTime: current,
            reason: self.c().statusPausedFrozen
          });
          self.renderAll();
        }
      }, 500);
    },

    onVideoPlaying: () => {
      const self = window.__NOTES_SMART_CONTROLLER__;
      if (!self) return;
      self.clearBufferDebounce();
      const v = self.trackedVideo;
      if (!v) return;

      if (self.isAdPlaying(v)) {
        self.handleAdStart();
        return;
      }
      if (self.localMode === 'paused_ad') {
        self.handleAdEnd(v);
        return;
      }

      if (self.localMode === 'waiting_for_play') {
        if (self.isVideoActuallyPlaying(v)) {
          self.beginRecordingFromVideo(v);
        }
        return;
      }

      if (self.skipMode || self.localMode === 'paused_skip') {
        const current = self.getVideoCurrentTime(v);
        self.clearSkipModeTimer();
        self.skipMode = false;
        self.openGap = { type: 'skipped', from: Math.floor(self.skipFromSec || self.recordedUntil) };
        const newPos = Math.max(self.recordedUntil, current);
        self.closeGap(newPos, true);
        self.recordedUntil = newPos;
        self.openRecordedSegment(newPos);
        self.localMode = 'recording';
        self.lastObservedVideoTime = newPos;
        self.lastObservedWallAt = Date.now();
        self.sendMsg({
          type: 'VIDEO_EVENT',
          event: 'resumed',
          skipEnded: true,
          recordedUntil: self.recordedUntil,
          videoTime: newPos,
          recordedRanges: self.recordedRanges,
          gaps: self.gaps,
          recordingEvents: self.recordingEvents
        });
        self.renderAll(true);
        return;
      }

      if (self.localMode === 'paused_refresh') {
        const current = self.getVideoCurrentTime(v);
        if (current < self.recordedUntil - REWIND_TOLERANCE_SEC) {
          self.enterRewoundMode(current);
          return;
        }
        if (current >= self.recordedUntil - REWIND_RESUME_TOLERANCE_SEC) {
          const closed = self.closeGap(current, true);
          if (current > self.recordedUntil) {
            self.recordedUntil = current;
          }
          self.openRecordedSegment(current);
          self.localMode = 'recording';
          self.lastObservedVideoTime = current;
          self.lastObservedWallAt = Date.now();
          self.sendMsg({
            type: 'RESUME_RECORDING',
            recordedUntil: self.recordedUntil,
            videoTime: current,
            recordedRanges: self.recordedRanges,
            gaps: self.gaps,
            recordingEvents: self.recordingEvents
          });
          self.renderAll(Boolean(closed));
        }
        return;
      }

      if (
        self.localMode === 'paused_video' ||
        self.localMode === 'paused_frozen' ||
        self.localMode === 'paused_silent'
      ) {
        const current = self.getVideoCurrentTime(v);
        if (
          self.localMode !== 'paused_silent' &&
          current > self.recordedUntil + FORWARD_TOLERANCE_SEC
        ) {
          self.handleForwardSkip(current);
          return;
        }
        if (current < self.recordedUntil - REWIND_TOLERANCE_SEC) {
          self.enterRewoundMode(current);
          return;
        }
        const closed = self.closeGap(current, true);
        if (self.localMode === 'paused_silent' && current > self.recordedUntil) {
          self.recordedUntil = current;
        }
        self.openRecordedSegment(current);
        self.localMode = 'recording';
        self.lastObservedVideoTime = current;
        self.lastObservedWallAt = Date.now();
        self.sendMsg({
          type: 'VIDEO_EVENT',
          event: 'resumed',
          recordedUntil: self.recordedUntil,
          videoTime: current,
          closedGap: closed,
          recordedRanges: self.recordedRanges,
          gaps: self.gaps,
          recordingEvents: self.recordingEvents
        });
        self.renderAll(Boolean(closed));
        return;
      }

      if (self.localMode === 'rewound') {
        self.evaluateVideoPosition(self.getVideoCurrentTime(v), false);
      }
    },

    onVideoEnded: () => {
      const self = window.__NOTES_SMART_CONTROLLER__;
      if (!self) return;
      self.clearCountdownTimer();
      self.clearBufferDebounce();
      const v = self.trackedVideo;
      if (self.isAdPlaying(v)) {
        // An ad ended, NOT the lecture video!
        return;
      }

      if (self.localMode === 'idle' || self.localMode === 'processing' || self.localMode === 'finished') {
        return;
      }

      if (self.localMode === 'countdown' || self.localMode === 'waiting_for_play') {
        self.sendMsg({ type: 'CANCEL_BEFORE_START' });
        self.teardown(100);
        return;
      }

      if (v && Number.isFinite(v.duration) && v.duration > 0) {
        self.recordedUntil = Math.max(self.recordedUntil, v.duration);
      } else if (v) {
        self.recordedUntil = Math.max(self.recordedUntil, self.getVideoCurrentTime(v));
      }

      self.localMode = 'processing';
      self.showOverlay({
        variant: 'info',
        title: self.c().videoCompletedSaved
      });
      self.sendMsg({
        type: 'VIDEO_EVENT',
        event: 'ended',
        recordedUntil: self.recordedUntil,
        videoTime: self.getVideoCurrentTime(v)
      });
      self.renderAll();
    },

    // -------------------- Smart Position Evaluation --------------------

    handleAdStart() {
      if (
        this.localMode !== 'recording' &&
        this.localMode !== 'paused_silent' &&
        this.localMode !== 'paused_frozen'
      ) {
        return;
      }
      this.clearBufferDebounce();
      if (this.openGap) {
        this.closeGap(this.recordedUntil, false);
      }
      this.startGap('ad', this.recordedUntil);
      this.localMode = 'paused_ad';
      this.sendMsg({
        type: 'VIDEO_EVENT',
        event: 'paused',
        gapType: 'ad',
        recordedUntil: this.recordedUntil,
        videoTime: this.recordedUntil,
        reason: this.c().statusPausedAd
      });
      this.renderAll();
    },

    handleAdEnd(video) {
      if (this.localMode !== 'paused_ad') return;
      const v = video || this.trackedVideo;
      const closed = this.closeGap(this.recordedUntil, true);
      if (this.isVideoActuallyPlaying(v)) {
        this.openRecordedSegment(this.recordedUntil);
        this.localMode = 'recording';
        this.lastObservedVideoTime = this.getVideoCurrentTime(v);
        this.lastObservedWallAt = Date.now();
        this.sendMsg({
          type: 'VIDEO_EVENT',
          event: 'resumed',
          recordedUntil: this.recordedUntil,
          videoTime: this.getVideoCurrentTime(v),
          closedGap: closed,
          recordedRanges: this.recordedRanges,
          gaps: this.gaps,
          recordingEvents: this.recordingEvents
        });
        this.renderAll(Boolean(closed));
      } else {
        this.startGap('paused', this.recordedUntil);
        this.localMode = 'paused_video';
        this.renderAll(Boolean(closed));
      }
    },

    handleForwardSkip(currentVideoTime) {
      const v = this.trackedVideo;
      const isPlaying = this.isVideoActuallyPlaying(v);
      const fromSec = Math.max(0, Math.floor(this.recordedUntil || 0));
      const toSec = Math.max(fromSec, Math.floor(Number(currentVideoTime) || 0));
      if (toSec <= fromSec) return;

      this.clearBufferDebounce();
      this.closeActiveRecordedSegment(this.recordedUntil);
      this.openGap = { type: 'skipped', from: fromSec };
      this.closeGap(toSec, true);

      this.recordedUntil = currentVideoTime;
      this.lastObservedVideoTime = currentVideoTime;
      this.lastObservedWallAt = Date.now();

      if (isPlaying) {
        this.openRecordedSegment(currentVideoTime);
        this.localMode = 'recording';
        this.sendMsg({
          type: 'VIDEO_EVENT',
          event: 'resumed',
          skipEnded: true,
          recordedUntil: this.recordedUntil,
          videoTime: currentVideoTime,
          recordedRanges: this.recordedRanges,
          gaps: this.gaps,
          recordingEvents: this.recordingEvents
        });
      } else {
        this.startGap('paused', currentVideoTime);
        this.localMode = 'paused_video';
        this.sendMsg({
          type: 'VIDEO_EVENT',
          event: 'paused',
          gapType: 'paused',
          recordedUntil: this.recordedUntil,
          videoTime: currentVideoTime,
          reason: this.c().statusPausedVideo
        });
      }
      this.renderAll(true);
    },

    evaluateVideoPosition(current, isSeekedEvent) {
      const v = this.trackedVideo;
      if (this.isAdPlaying(v) || this.localMode === 'paused_ad') {
        return;
      }
      const isPlaying = this.isVideoActuallyPlaying(v);

      // While Skip Break mode is active, do NOT trigger forward skip or rewind wait
      if (this.skipMode || this.localMode === 'paused_skip') {
        return;
      }

      // Ignore tiny seeks under 3 seconds while already recording/paused normally
      if (
        (this.localMode === 'recording' ||
          this.localMode === 'paused_video' ||
          this.localMode === 'paused_frozen' ||
          this.localMode === 'paused_silent' ||
          this.localMode === 'paused_manual' ||
          this.localMode === 'paused_refresh') &&
        Math.abs(current - this.recordedUntil) <= FORWARD_TOLERANCE_SEC
      ) {
        return;
      }

      // Forward skip: log skipped gap, update recordedUntil, resume immediately with info card
      if (current > this.recordedUntil + FORWARD_TOLERANCE_SEC) {
        this.handleForwardSkip(current);
        return;
      }

      // Rewound before recordedUntil (-3s tolerance)
      if (current < this.recordedUntil - REWIND_TOLERANCE_SEC) {
        if (this.localMode !== 'rewound') {
          this.enterRewoundMode(current);
        } else {
          this.updateLiveDisplays();
        }
        return;
      }

      if (this.localMode === 'rewound') {
        // Auto-resume when video reaches recordedUntil (+/- 1s), or immediately if user manually skipped to it
        const reachedExact = current >= this.recordedUntil - REWIND_RESUME_TOLERANCE_SEC;
        const skippedToTarget = isSeekedEvent && current >= this.recordedUntil - REWIND_RESUME_TOLERANCE_SEC;
        if (reachedExact || skippedToTarget) {
          this.closeGap(this.recordedUntil, false); // rewound-wait is display-only
          this.hideOverlay();
          if (isPlaying) {
            this.openRecordedSegment(current);
            this.localMode = 'recording';
            this.sendMsg({
              type: 'VIDEO_EVENT',
              event: 'resumed',
              recordedUntil: this.recordedUntil,
              videoTime: current,
              recordedRanges: this.recordedRanges,
              gaps: this.gaps,
              recordingEvents: this.recordingEvents
            });
          } else {
            this.localMode = 'paused_video';
            this.sendMsg({
              type: 'VIDEO_EVENT',
              event: 'resolved_paused',
              recordedUntil: this.recordedUntil,
              videoTime: current
            });
          }
          this.renderAll();
        } else {
          this.updateLiveDisplays();
        }
      }
    },

    enterRewoundMode(currentVideoTime) {
      this.clearBufferDebounce();
      this.closeActiveRecordedSegment(this.recordedUntil);
      // Rewind logged as 'rewound-wait' for display only
      this.openGap = { type: 'rewound-wait', from: Math.floor(currentVideoTime) };
      this.localMode = 'rewound';
      this.sendMsg({
        type: 'VIDEO_EVENT',
        event: 'rewound',
        gapType: 'rewound-wait',
        recordedUntil: this.recordedUntil,
        videoTime: currentVideoTime
      });
      this.renderAll();
    },

    // -------------------- Countdown & Start Flow --------------------

    startCountdownFlow() {
      this.clearCountdownTimer();
      this.localMode = 'countdown';
      this.countdownRemaining = 3;
      this.renderAll();
      this.sendMsg({ type: 'COUNTDOWN_TICK', seconds: 3 });

      this.countdownInterval = setInterval(() => {
        this.countdownRemaining -= 1;
        if (this.countdownRemaining > 0) {
          this.sendMsg({ type: 'COUNTDOWN_TICK', seconds: this.countdownRemaining });
          this.renderAll();
          return;
        }

        this.clearCountdownTimer();
        const video = this.findPrimaryVideo();
        if (video) {
          this.bindVideo(video);
        }

        if (video && this.isVideoActuallyPlaying(video)) {
          this.beginRecordingFromVideo(video);
        } else {
          this.localMode = 'waiting_for_play';
          this.sendMsg({
            type: 'WAITING_FOR_PLAY',
            videoTime: this.getVideoCurrentTime(video)
          });
          this.renderAll();
        }
      }, 1000);
    },

    beginRecordingFromVideo(video) {
      const startPos = this.getVideoCurrentTime(video);
      this.recordedUntil = startPos;
      this.lastObservedVideoTime = startPos;
      this.lastObservedWallAt = Date.now();
      this.isSeeking = false;
      this.openRecordedSegment(startPos);
      this.localMode = 'recording';
      this.hideOverlay();
      this.sendMsg({
        type: 'BEGIN_RECORDING',
        videoTime: startPos,
        recordedUntil: startPos
      });
      this.renderAll();
    },

    // -------------------- Fullscreen & Anchored Positioning --------------------

    getMountParent() {
      return document.fullscreenElement || document.webkitFullscreenElement || document.documentElement;
    },

    syncMountParent() {
      const targetParent = this.getMountParent();
      if (!targetParent) return;
      if (this.hostEl && this.hostEl.parentNode !== targetParent) {
        targetParent.appendChild(this.hostEl);
      }
      if (this.overlayHostEl && this.overlayHostEl.parentNode !== targetParent) {
        targetParent.appendChild(this.overlayHostEl);
      }
    },

    clampWidgetIntoViewport() {
      if (!this.hostEl || !this.hasCustomPosition) return;
      const rect = this.hostEl.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const maxLeft = Math.max(VIEWPORT_PAD_PX, vw - rect.width - VIEWPORT_PAD_PX);
      const maxTop = Math.max(VIEWPORT_PAD_PX, vh - rect.height - VIEWPORT_PAD_PX);
      const clampedLeft = Math.max(VIEWPORT_PAD_PX, Math.min(maxLeft, rect.left));
      const clampedTop = Math.max(VIEWPORT_PAD_PX, Math.min(maxTop, rect.top));
      this.hostEl.style.left = \`\${Math.round(clampedLeft)}px\`;
      this.hostEl.style.top = \`\${Math.round(clampedTop)}px\`;
    },

    positionOverlayCard() {
      const card = this.overlayEls && this.overlayEls.card;
      if (!card || card.classList.contains('hidden') || !this.hostEl) return;

      const barEl = this.els.bar || this.hostEl;
      const barRect = barEl.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      // Center horizontally on the floating control bar and clamp inside viewport
      const barCenterX = barRect.left + barRect.width / 2;
      let left = barCenterX - cardRect.width / 2;
      left = Math.max(VIEWPORT_PAD_PX, Math.min(vw - cardRect.width - VIEWPORT_PAD_PX, left));

      // Place directly above the bar with 12px gap; flip below if there is no room above
      const aboveTop = barRect.top - OVERLAY_GAP_PX - cardRect.height;
      const belowTop = barRect.bottom + OVERLAY_GAP_PX;
      let top;
      if (aboveTop >= VIEWPORT_PAD_PX) {
        top = aboveTop;
      } else if (belowTop + cardRect.height <= vh - VIEWPORT_PAD_PX) {
        top = belowTop;
      } else {
        top = Math.max(VIEWPORT_PAD_PX, Math.min(vh - cardRect.height - VIEWPORT_PAD_PX, belowTop));
      }

      card.style.left = \`\${Math.round(left)}px\`;
      card.style.top = \`\${Math.round(top)}px\`;
    },

    onWindowMouseMove: (e) => {
      const self = window.__NOTES_SMART_CONTROLLER__;
      if (!self || !self.dragging || !self.hostEl) return;
      const rect = self.hostEl.getBoundingClientRect();
      const maxLeft = Math.max(VIEWPORT_PAD_PX, window.innerWidth - rect.width - VIEWPORT_PAD_PX);
      const maxTop = Math.max(VIEWPORT_PAD_PX, window.innerHeight - rect.height - VIEWPORT_PAD_PX);
      const nextX = Math.max(VIEWPORT_PAD_PX, Math.min(maxLeft, e.clientX - self.dragOffsetX));
      const nextY = Math.max(VIEWPORT_PAD_PX, Math.min(maxTop, e.clientY - self.dragOffsetY));
      self.hostEl.style.left = \`\${Math.round(nextX)}px\`;
      self.hostEl.style.top = \`\${Math.round(nextY)}px\`;
      self.positionOverlayCard();
    },

    onWindowMouseUp: () => {
      const self = window.__NOTES_SMART_CONTROLLER__;
      if (!self) return;
      self.dragging = false;
    },

    onWindowResize: () => {
      const self = window.__NOTES_SMART_CONTROLLER__;
      if (!self) return;
      self.clampWidgetIntoViewport();
      self.positionOverlayCard();
    },

    onFullscreenChange: () => {
      const self = window.__NOTES_SMART_CONTROLLER__;
      if (!self) return;
      self.syncMountParent();
      self.clampWidgetIntoViewport();
      self.positionOverlayCard();
    },

    bindUiListeners() {
      if (this.uiListenersBound) return;
      this.uiListenersBound = true;
      window.addEventListener('mousemove', this.onWindowMouseMove);
      window.addEventListener('mouseup', this.onWindowMouseUp);
      window.addEventListener('resize', this.onWindowResize);
      document.addEventListener('fullscreenchange', this.onFullscreenChange);
      document.addEventListener('webkitfullscreenchange', this.onFullscreenChange);
    },

    unbindUiListeners() {
      if (!this.uiListenersBound) return;
      this.uiListenersBound = false;
      window.removeEventListener('mousemove', this.onWindowMouseMove);
      window.removeEventListener('mouseup', this.onWindowMouseUp);
      window.removeEventListener('resize', this.onWindowResize);
      document.removeEventListener('fullscreenchange', this.onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', this.onFullscreenChange);
    },

    // -------------------- Anchored Message Card & Floating Widget DOM --------------------

    ensureOverlay() {
      const mountParent = this.getMountParent();
      if (this.overlayHostEl && document.contains(this.overlayHostEl)) {
        if (this.overlayHostEl.parentNode !== mountParent) {
          mountParent.appendChild(this.overlayHostEl);
        }
        return;
      }
      const host = document.createElement('div');
      host.id = 'notes-overlay-host';
      host.style.position = 'fixed';
      host.style.inset = '0';
      host.style.zIndex = '2147483647';
      host.style.pointerEvents = 'none';
      host.style.fontFamily =
        '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

      const shadow = host.attachShadow({ mode: 'open' });
      shadow.innerHTML = \`
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          .card {
            position: fixed;
            left: 0;
            top: 0;
            width: max-content;
            max-width: min(520px, calc(100vw - 16px));
            background: rgba(11, 11, 11, 0.96);
            border: 1px solid #333333;
            border-radius: 14px;
            padding: 18px 40px 18px 22px;
            text-align: left;
            color: #ffffff;
            box-shadow: 0 24px 60px rgba(0, 0, 0, 0.78);
            pointer-events: auto;
          }
          .card.centered {
            text-align: center;
            padding: 22px 36px;
          }
          .card.hidden { display: none; }
          .card.warning {
            border-color: #f59e0b;
            border-left: 4px solid #f59e0b;
          }
          .card.info {
            border-color: #52525b;
            border-left: 4px solid #ffffff;
          }
          .card.error {
            border-color: #7f1d1d;
            border-left: 4px solid #ef4444;
            background: rgba(28, 16, 16, 0.96);
          }
          .close-btn {
            position: absolute;
            top: 8px;
            right: 8px;
            width: 26px;
            height: 26px;
            border-radius: 6px;
            border: none;
            background: transparent;
            color: #a1a1aa;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            pointer-events: auto;
          }
          .close-btn:hover { color: #ffffff; background: #262626; }
          .eyebrow {
            font-size: 11px;
            font-weight: 600;
            letter-spacing: 0.05em;
            text-transform: uppercase;
            color: #a1a1aa;
            margin-bottom: 6px;
          }
          .big-num {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 64px;
            font-weight: 700;
            line-height: 1;
            color: #ffffff;
            margin: 4px 0 8px;
          }
          .title {
            font-size: 17px;
            font-weight: 700;
            line-height: 1.3;
            color: #ffffff;
            margin-bottom: 6px;
          }
          .msg {
            font-size: 13px;
            font-weight: 500;
            line-height: 1.5;
            color: #e4e4e7;
          }
          .highlight {
            display: inline-block;
            margin-top: 10px;
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-variant-numeric: tabular-nums;
            font-size: 14px;
            font-weight: 700;
            color: #ffffff;
            background: #1f1f1f;
            border: 1px solid #404040;
            border-radius: 8px;
            padding: 6px 12px;
          }
          .highlight.warn {
            color: #fbbf24;
            border-color: #92400e;
            background: #1c1406;
          }
          .hidden { display: none; }
        </style>
        <div id="overlayCard" class="card hidden" role="status" aria-live="polite">
          <button id="overlayClose" class="close-btn" type="button" aria-label="Close message">✕</button>
          <div id="overlayEyebrow" class="eyebrow hidden"></div>
          <div id="overlayBigNum" class="big-num hidden"></div>
          <div id="overlayTitle" class="title hidden"></div>
          <div id="overlayMsg" class="msg hidden"></div>
          <div id="overlayHighlight" class="highlight hidden"></div>
        </div>
      \`;

      mountParent.appendChild(host);
      this.overlayHostEl = host;
      this.overlayShadow = shadow;
      this.overlayEls = {
        card: shadow.getElementById('overlayCard'),
        close: shadow.getElementById('overlayClose'),
        eyebrow: shadow.getElementById('overlayEyebrow'),
        bigNum: shadow.getElementById('overlayBigNum'),
        title: shadow.getElementById('overlayTitle'),
        msg: shadow.getElementById('overlayMsg'),
        highlight: shadow.getElementById('overlayHighlight')
      };

      this.overlayEls.close.addEventListener('click', () => {
        this.hideOverlay();
      });
    },

    showOverlay({
      variant = 'info',
      eyebrow = '',
      bigNum = '',
      title = '',
      msg = '',
      highlight = '',
      highlightWarn = false,
      autoHideMs = 0
    }) {
      this.ensureOverlay();
      this.clearOverlayAutoHide();
      const o = this.overlayEls;
      const isCentered = Boolean(bigNum);
      o.card.className = \`card \${variant}\${isCentered ? ' centered' : ''}\`;

      o.eyebrow.textContent = eyebrow;
      o.eyebrow.classList.toggle('hidden', !eyebrow);

      o.bigNum.textContent = bigNum;
      o.bigNum.classList.toggle('hidden', !bigNum);

      o.title.textContent = title;
      o.title.classList.toggle('hidden', !title);

      o.msg.textContent = msg;
      o.msg.classList.toggle('hidden', !msg);

      o.highlight.textContent = highlight;
      o.highlight.className = highlightWarn ? 'highlight warn' : 'highlight';
      o.highlight.classList.toggle('hidden', !highlight);

      if (autoHideMs > 0) {
        this.overlayAutoHideTimer = setTimeout(() => {
          this.hideOverlay();
        }, autoHideMs);
      }

      this.positionOverlayCard();
    },

    hideOverlay() {
      this.clearOverlayAutoHide();
      if (this.overlayEls.card) {
        this.overlayEls.card.className = 'card hidden';
      }
    },

    ensureWidget() {
      const mountParent = this.getMountParent();
      if (this.hostEl && document.contains(this.hostEl)) {
        if (this.hostEl.parentNode !== mountParent) {
          mountParent.appendChild(this.hostEl);
        }
        return;
      }

      const host = document.createElement('div');
      host.id = 'notes-floating-widget-host';
      host.style.position = 'fixed';
      host.style.bottom = '20px';
      host.style.left = '50%';
      host.style.transform = 'translateX(-50%)';
      host.style.zIndex = '2147483647';
      host.style.fontFamily =
        '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

      const shadow = host.attachShadow({ mode: 'open' });
      shadow.innerHTML = \`
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          .shell {
            display: flex;
            flex-direction: column;
            gap: 8px;
            align-items: center;
          }
          .api-popover {
            width: 320px;
            background: #141414;
            border: 1px solid #2e2e2e;
            border-radius: 12px;
            padding: 14px;
            box-shadow: 0 18px 40px rgba(0, 0, 0, 0.7);
            color: #ffffff;
          }
          .api-popover.hidden { display: none; }
          .pop-title {
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 13px;
            font-weight: 600;
            margin-bottom: 10px;
          }
          .pop-close {
            background: transparent;
            border: none;
            color: #a1a1aa;
            cursor: pointer;
            font-size: 12px;
            padding: 2px 6px;
            border-radius: 4px;
            flex-shrink: 0;
          }
          .pop-close:hover { color: #ffffff; background: #262626; }
          .pop-field {
            display: flex;
            flex-direction: column;
            gap: 6px;
            margin-bottom: 10px;
          }
          .pop-field label {
            font-size: 11px;
            color: #a1a1aa;
          }
          .pop-field input {
            width: 100%;
            background: #0b0b0b;
            border: 1px solid #262626;
            border-radius: 7px;
            color: #ffffff;
            font-size: 12px;
            padding: 7px 9px;
            outline: none;
          }
          .pop-field input:focus { border-color: #52525b; }
          .pop-actions {
            display: flex;
            justify-content: flex-end;
            gap: 8px;
          }

          .bar {
            display: inline-flex;
            align-items: center;
            gap: 10px;
            background: rgba(11, 11, 11, 0.96);
            border: 1px solid #2a2a2a;
            border-radius: 12px;
            padding: 8px 12px;
            box-shadow: 0 14px 36px rgba(0, 0, 0, 0.65);
            color: #ffffff;
            user-select: none;
          }
          .drag-handle {
            cursor: grab;
            color: #71717a;
            font-size: 14px;
            padding: 0 2px;
            line-height: 1;
          }
          .drag-handle:active { cursor: grabbing; }
          .brand {
            font-size: 13px;
            font-weight: 700;
            letter-spacing: -0.02em;
            color: #ffffff;
          }
          .timer {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-variant-numeric: tabular-nums;
            font-size: 13px;
            font-weight: 600;
            color: #ffffff;
            min-width: 66px;
          }
          .status-badge {
            font-size: 11px;
            font-weight: 600;
            color: #e4e4e7;
            background: #1c1c1c;
            border: 1px solid #2e2e2e;
            padding: 3px 8px;
            border-radius: 6px;
            white-space: nowrap;
          }
          .status-badge.recording {
            color: #ffffff;
            border-color: #52525b;
          }
          .status-badge.paused {
            color: #fbbf24;
            border-color: #422006;
            background: #1c1406;
          }
          .status-badge.processing {
            color: #a1a1aa;
          }
          .divider {
            width: 1px;
            height: 18px;
            background: #262626;
          }
          .ctrl-btn {
            background: #181818;
            border: 1px solid #2e2e2e;
            color: #e4e4e7;
            font-size: 12px;
            font-weight: 500;
            padding: 5px 10px;
            border-radius: 7px;
            cursor: pointer;
            white-space: nowrap;
            transition: background 150ms ease, color 150ms ease, border-color 150ms ease;
          }
          .ctrl-btn:hover:not(:disabled) {
            background: #242424;
            border-color: #404040;
            color: #ffffff;
          }
          .ctrl-btn:disabled {
            opacity: 0.4;
            cursor: not-allowed;
          }
          .ctrl-btn.primary {
            background: #ffffff;
            border-color: #ffffff;
            color: #0b0b0b;
            font-weight: 600;
          }
          .ctrl-btn.primary:hover:not(:disabled) {
            background: #e4e4e7;
            color: #0b0b0b;
          }
          .ctrl-btn.active {
            border-color: #f59e0b;
            background: #1c1406;
            color: #fbbf24;
          }
          .events-panel {
            width: 380px;
            max-width: calc(100vw - 16px);
            max-height: 280px;
            overflow-y: auto;
            background: #111111;
            border: 1px solid #2e2e2e;
            border-radius: 12px;
            padding: 12px 14px;
            box-shadow: 0 18px 40px rgba(0, 0, 0, 0.72);
            color: #e4e4e7;
            font-size: 12px;
            line-height: 1.45;
          }
          .events-panel.hidden { display: none; }
          .events-section {
            margin-top: 8px;
          }
          .events-sub {
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 0.06em;
            text-transform: uppercase;
            color: #71717a;
            margin-bottom: 4px;
          }
          .event-item {
            border-top: 1px solid #222222;
            padding: 6px 0;
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 11px;
            color: #d4d4d8;
            word-break: break-word;
          }
          .event-item:first-child { border-top: none; }
          .event-reason {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            color: #a1a1aa;
            font-size: 11px;
          }
          .event-empty {
            color: #71717a;
            font-size: 11px;
            padding: 4px 0;
          }
        </style>
        <div class="shell">
          <div id="eventsPanel" class="events-panel hidden">
            <div class="pop-title">
              <span id="eventsTitle">Recording Events</span>
              <button id="eventsClose" class="pop-close" type="button" aria-label="Close events">✕</button>
            </div>
            <div class="events-section">
              <div id="eventsRecordedHeading" class="events-sub">Recorded ranges</div>
              <div id="eventsRecordedList"></div>
            </div>
            <div class="events-section">
              <div id="eventsGapsHeading" class="events-sub">Gaps & events</div>
              <div id="eventsGapsList"></div>
            </div>
          </div>

          <div id="apiPopover" class="api-popover hidden">
            <div class="pop-title">
              <span id="popTitle">Update Google Gemini API Key</span>
              <button id="popClose" class="pop-close" type="button">✕</button>
            </div>
            <div class="pop-field">
              <label id="popLabel" for="popKey">Gemini API Key</label>
              <input id="popKey" type="password" placeholder="AIza..." autocomplete="off" />
            </div>
            <div class="pop-actions">
              <button id="popCancel" class="ctrl-btn" type="button">Cancel</button>
              <button id="popSave" class="ctrl-btn primary" type="button">Save Key</button>
            </div>
          </div>

          <div id="bar" class="bar">
            <span id="dragHandle" class="drag-handle" title="Drag bar">⋮⋮</span>
            <span class="brand">Notes</span>
            <span id="timer" class="timer">00:00:00</span>
            <span id="statusBadge" class="status-badge recording">Recording</span>
            <span class="divider"></span>
            <button id="pauseResumeBtn" class="ctrl-btn" type="button">Pause</button>
            <button id="skipBreakBtn" class="ctrl-btn" type="button">Skip Break</button>
            <button id="eventsBtn" class="ctrl-btn" type="button">Events</button>
            <button id="stopBtn" class="ctrl-btn primary" type="button">Stop & Save</button>
            <button id="apiKeyBtn" class="ctrl-btn" type="button">Gemini Key</button>
          </div>
        </div>
      \`;

      mountParent.appendChild(host);
      this.hostEl = host;
      this.shadow = shadow;
      this.els = {
        bar: shadow.getElementById('bar'),
        eventsPanel: shadow.getElementById('eventsPanel'),
        eventsTitle: shadow.getElementById('eventsTitle'),
        eventsClose: shadow.getElementById('eventsClose'),
        eventsRecordedHeading: shadow.getElementById('eventsRecordedHeading'),
        eventsRecordedList: shadow.getElementById('eventsRecordedList'),
        eventsGapsHeading: shadow.getElementById('eventsGapsHeading'),
        eventsGapsList: shadow.getElementById('eventsGapsList'),
        apiPopover: shadow.getElementById('apiPopover'),
        popTitle: shadow.getElementById('popTitle'),
        popLabel: shadow.getElementById('popLabel'),
        popKey: shadow.getElementById('popKey'),
        popClose: shadow.getElementById('popClose'),
        popCancel: shadow.getElementById('popCancel'),
        popSave: shadow.getElementById('popSave'),
        dragHandle: shadow.getElementById('dragHandle'),
        timer: shadow.getElementById('timer'),
        statusBadge: shadow.getElementById('statusBadge'),
        pauseResumeBtn: shadow.getElementById('pauseResumeBtn'),
        skipBreakBtn: shadow.getElementById('skipBreakBtn'),
        eventsBtn: shadow.getElementById('eventsBtn'),
        stopBtn: shadow.getElementById('stopBtn'),
        apiKeyBtn: shadow.getElementById('apiKeyBtn')
      };

      this.els.eventsBtn.addEventListener('click', () => {
        this.eventsOpen = !this.eventsOpen;
        if (this.eventsOpen) {
          this.els.apiPopover.classList.add('hidden');
          this.renderEventsPanel();
        }
        this.els.eventsPanel.classList.toggle('hidden', !this.eventsOpen);
        this.els.eventsBtn.classList.toggle('active', this.eventsOpen);
        this.positionOverlayCard();
      });

      this.els.eventsClose.addEventListener('click', () => {
        this.eventsOpen = false;
        this.els.eventsPanel.classList.add('hidden');
        this.els.eventsBtn.classList.remove('active');
        this.positionOverlayCard();
      });

      this.els.skipBreakBtn.addEventListener('click', () => {
        this.enterSkipBreakMode();
      });

      this.els.pauseResumeBtn.addEventListener('click', () => {
        if (this.localMode === 'recording') {
          this.startGap('paused', this.recordedUntil);
          this.localMode = 'paused_manual';
          this.sendMsg({
            type: 'PAUSE_RECORDING',
            gapType: 'paused',
            recordedUntil: this.recordedUntil,
            videoTime: this.getVideoCurrentTime()
          });
          this.renderAll();
        } else if (
          this.localMode === 'paused_manual' ||
          this.localMode === 'paused_video' ||
          this.localMode === 'paused_frozen' ||
          this.localMode === 'paused_silent' ||
          this.localMode === 'paused_ad' ||
          this.localMode === 'paused_skip'
        ) {
          const current = this.getVideoCurrentTime();
          if (this.skipMode) {
            this.clearSkipModeTimer();
            this.skipMode = false;
            this.openGap = { type: 'skipped', from: Math.floor(this.skipFromSec || this.recordedUntil) };
            const nextPos = Math.max(this.recordedUntil, current);
            this.closeGap(nextPos, true);
            this.recordedUntil = nextPos;
          } else {
            this.closeGap(this.localMode === 'paused_ad' ? this.recordedUntil : current, true);
          }
          this.openRecordedSegment(this.recordedUntil);
          this.localMode = 'recording';
          this.lastObservedWallAt = Date.now();
          this.sendMsg({
            type: 'RESUME_RECORDING',
            recordedUntil: this.recordedUntil,
            videoTime: this.getVideoCurrentTime(),
            recordedRanges: this.recordedRanges,
            gaps: this.gaps,
            recordingEvents: this.recordingEvents
          });
          this.renderAll(true);
        }
      });

      this.els.stopBtn.addEventListener('click', () => {
        this.clearCountdownTimer();
        this.clearBufferDebounce();
        this.clearSkipModeTimer();
        this.skipMode = false;
        this.closeActiveRecordedSegment(this.recordedUntil);
        if (this.openGap) {
          this.closeGap(this.getVideoCurrentTime(), false);
        }
        this.hideOverlay();
        this.els.stopBtn.disabled = true;

        if (this.localMode === 'countdown' || this.localMode === 'waiting_for_play') {
          this.sendMsg({ type: 'CANCEL_BEFORE_START' });
          this.teardown(100);
          return;
        }

        if (this.localMode === 'processing' || this.localMode === 'finished') {
          return;
        }

        this.localMode = 'processing';
        this.sendMsg({
          type: 'STOP_RECORDING',
          recordedUntil: this.recordedUntil,
          videoTime: this.getVideoCurrentTime(),
          recordedRanges: this.recordedRanges,
          gaps: this.gaps,
          recordingEvents: this.recordingEvents
        });
        this.renderAll();
      });

      const closePopover = () => {
        this.els.apiPopover.classList.add('hidden');
        this.positionOverlayCard();
      };

      this.els.apiKeyBtn.addEventListener('click', () => {
        const isHidden = this.els.apiPopover.classList.contains('hidden');
        if (isHidden) {
          this.eventsOpen = false;
          this.els.eventsPanel.classList.add('hidden');
          this.els.eventsBtn.classList.remove('active');
          this.els.popKey.value = '';
          this.els.apiPopover.classList.remove('hidden');
          this.positionOverlayCard();
        } else {
          closePopover();
        }
      });

      this.els.popClose.addEventListener('click', closePopover);
      this.els.popCancel.addEventListener('click', closePopover);
      this.els.popSave.addEventListener('click', async () => {
        const apiKey = this.els.popKey.value.trim();
        if (!apiKey) {
          this.showOverlay({
            variant: 'error',
            msg: this.c().keyMissing
          });
          return;
        }
        await this.sendMsg({
          type: 'SAVE_GEMINI_CONFIG',
          apiKey
        });
        closePopover();
        this.showOverlay({
          variant: 'info',
          msg: this.c().keyUpdated
        });
      });

      this.els.dragHandle.addEventListener('mousedown', (e) => {
        e.preventDefault();
        const rect = this.hostEl.getBoundingClientRect();
        this.hostEl.style.transform = 'none';
        this.hostEl.style.bottom = 'auto';
        this.hostEl.style.left = \`\${rect.left}px\`;
        this.hostEl.style.top = \`\${rect.top}px\`;
        this.hasCustomPosition = true;
        this.dragging = true;
        this.dragOffsetX = e.clientX - rect.left;
        this.dragOffsetY = e.clientY - rect.top;
        this.positionOverlayCard();
      });

      this.bindUiListeners();
    },

    updateLiveDisplays() {
      if (!this.els.timer) return;
      const c = this.c();
      this.els.timer.textContent = this.formatHMS(this.recordedUntil);
      this.els.timer.title = \`\${c.recordedUpToPrefix} \${this.formatHMS(this.recordedUntil)}\`;

      if (this.localMode === 'rewound') {
        const ts = this.formatHMS(this.recordedUntil);
        const current = this.getVideoCurrentTime();
        const remaining = Math.max(0, this.recordedUntil - current);
        const meta = c.rewoundCatchUp(this.formatCatchUpMMSS(remaining));
        const msg = c.rewoundMsg(ts);
        this.showOverlay({
          variant: 'info',
          eyebrow: c.statusRewound,
          msg,
          highlight: meta,
          highlightWarn: false
        });
      }
    },

    renderEventsPanel() {
      if (!this.els.eventsRecordedList || !this.els.eventsGapsList) return;
      const c = this.c();
      this.els.eventsTitle.textContent = c.eventsTitle;
      this.els.eventsRecordedHeading.textContent = c.eventsRecordedHeading;
      this.els.eventsGapsHeading.textContent = c.eventsGapsHeading;

      const recList = this.els.eventsRecordedList;
      recList.textContent = '';
      const ranges = this.getLiveRecordedRanges();
      if (!ranges.length) {
        const empty = document.createElement('div');
        empty.className = 'event-empty';
        empty.textContent = c.eventsEmpty;
        recList.appendChild(empty);
      } else {
        for (const r of [...ranges].reverse()) {
          const item = document.createElement('div');
          item.className = 'event-item';
          item.textContent = \`\${this.formatHMS(r.from)} - \${this.formatHMS(r.to)}\`;
          recList.appendChild(item);
        }
      }

      const gapsList = this.els.eventsGapsList;
      gapsList.textContent = '';
      const evs = this.recordingEvents;
      if (!evs.length) {
        const empty = document.createElement('div');
        empty.className = 'event-empty';
        empty.textContent = c.eventsEmpty;
        gapsList.appendChild(empty);
      } else {
        for (const ev of evs) {
          const item = document.createElement('div');
          item.className = 'event-item';
          if (ev.kind === 'api') {
            item.textContent = ev.text || '';
          } else {
            const rangeText = document.createElement('div');
            rangeText.textContent = \`\${this.formatHMS(ev.from)} - \${this.formatHMS(ev.to)}\`;
            const reasonText = document.createElement('div');
            reasonText.className = 'event-reason';
            reasonText.textContent = this.getGapReasonText(ev.type);
            item.appendChild(rangeText);
            item.appendChild(reasonText);
          }
          gapsList.appendChild(item);
        }
      }
    },

    renderAll(preserveOverlay = false) {
      this.ensureWidget();
      const c = this.c();
      const badge = this.els.statusBadge;
      const chunksProcessed = (this.state && this.state.chunksProcessed) || 0;

      // Update popover & button labels for EN / HI
      this.els.popTitle.textContent = c.keyPopTitle;
      this.els.popLabel.textContent = c.keyPopLabel;
      this.els.popCancel.textContent = c.keyPopCancel;
      this.els.popSave.textContent = c.keyPopSave;
      this.els.apiKeyBtn.textContent = c.btnGeminiKey;
      this.els.skipBreakBtn.textContent = this.skipMode ? c.btnSkipBreakActive : c.btnSkipBreak;
      this.els.skipBreakBtn.classList.toggle('active', Boolean(this.skipMode));
      this.els.eventsBtn.textContent =
        this.recordingEvents.length > 0
          ? \`\${c.btnEvents} (\${this.recordingEvents.length})\`
          : c.btnEvents;
      this.els.timer.textContent = this.formatHMS(this.recordedUntil);
      this.els.timer.title = \`\${c.recordedUpToPrefix} \${this.formatHMS(this.recordedUntil)}\`;
      this.renderEventsPanel();

      badge.className = 'status-badge';
      const disableSkip =
        this.localMode === 'countdown' ||
        this.localMode === 'waiting_for_play' ||
        this.localMode === 'processing' ||
        this.localMode === 'finished' ||
        this.localMode === 'rewound';
      this.els.skipBreakBtn.disabled = disableSkip;

      if (this.localMode === 'countdown') {
        badge.classList.add('paused');
        badge.textContent = c.statusStarting(this.countdownRemaining);
        this.els.pauseResumeBtn.textContent = c.btnPause;
        this.els.pauseResumeBtn.disabled = true;
        this.els.stopBtn.textContent = c.btnCancel;
        this.els.stopBtn.disabled = false;
        this.showOverlay({
          variant: 'info',
          eyebrow: c.countdownTitle,
          bigNum: String(this.countdownRemaining),
          msg: c.countdownInline(this.countdownRemaining)
        });
        return;
      }

      if (this.localMode === 'waiting_for_play') {
        badge.classList.add('paused');
        badge.textContent = c.statusWaiting;
        this.els.pauseResumeBtn.textContent = c.btnPause;
        this.els.pauseResumeBtn.disabled = true;
        this.els.stopBtn.textContent = c.btnCancel;
        this.els.stopBtn.disabled = false;
        this.showOverlay({
          variant: 'info',
          title: c.waitingTitle,
          msg: c.waitingSub
        });
        return;
      }

      if (this.localMode === 'processing') {
        badge.classList.add('processing');
        badge.textContent = c.statusProcessing(chunksProcessed);
        this.els.pauseResumeBtn.textContent = c.btnPause;
        this.els.pauseResumeBtn.disabled = true;
        this.els.stopBtn.textContent = c.btnStopSave;
        this.els.stopBtn.disabled = true;
        this.positionOverlayCard();
        return;
      }

      if (this.localMode === 'finished') {
        badge.classList.add('recording');
        badge.textContent = 'Saved';
        this.els.pauseResumeBtn.disabled = true;
        this.els.stopBtn.disabled = true;
        this.positionOverlayCard();
        return;
      }

      if (this.localMode === 'rewound') {
        badge.classList.add('paused');
        badge.textContent = c.statusRewound;
        this.els.pauseResumeBtn.textContent = c.btnResume;
        this.els.pauseResumeBtn.disabled = true;
        this.els.stopBtn.textContent = c.btnStopSave;
        this.els.stopBtn.disabled = false;
        this.updateLiveDisplays();
        return;
      }

      if (this.localMode === 'paused_skip') {
        badge.classList.add('paused');
        badge.textContent = c.statusPausedSkip;
        this.els.pauseResumeBtn.textContent = c.btnResume;
        this.els.pauseResumeBtn.disabled = false;
        this.els.stopBtn.textContent = c.btnStopSave;
        this.els.stopBtn.disabled = false;
        if (!preserveOverlay) {
          this.showOverlay({
            variant: 'info',
            title: c.statusPausedSkip,
            msg: c.skipBreakActiveMsg
          });
        }
        return;
      }

      if (this.localMode === 'paused_frozen') {
        badge.classList.add('paused');
        badge.textContent = c.statusPausedFrozen;
        this.els.pauseResumeBtn.textContent = c.btnResume;
        this.els.pauseResumeBtn.disabled = false;
        this.els.stopBtn.textContent = c.btnStopSave;
        this.els.stopBtn.disabled = false;
        if (!preserveOverlay) {
          this.showOverlay({
            variant: 'warning',
            title: c.statusPausedFrozen
          });
        }
        return;
      }

      if (this.localMode === 'paused_silent') {
        badge.classList.add('paused');
        badge.textContent = c.statusPausedSilent;
        this.els.pauseResumeBtn.textContent = c.btnResume;
        this.els.pauseResumeBtn.disabled = false;
        this.els.stopBtn.textContent = c.btnStopSave;
        this.els.stopBtn.disabled = false;
        if (!preserveOverlay) {
          this.showOverlay({
            variant: 'warning',
            title: c.statusPausedSilent
          });
        }
        return;
      }

      if (this.localMode === 'paused_ad') {
        badge.classList.add('paused');
        badge.textContent = c.statusPausedAd;
        this.els.pauseResumeBtn.textContent = c.btnResume;
        this.els.pauseResumeBtn.disabled = false;
        this.els.stopBtn.textContent = c.btnStopSave;
        this.els.stopBtn.disabled = false;
        if (!preserveOverlay) {
          this.showOverlay({
            variant: 'warning',
            title: c.statusPausedAd
          });
        }
        return;
      }

      if (this.localMode === 'paused_video') {
        badge.classList.add('paused');
        badge.textContent = c.statusPausedVideo;
        this.els.pauseResumeBtn.textContent = c.btnResume;
        this.els.pauseResumeBtn.disabled = false;
        this.els.stopBtn.textContent = c.btnStopSave;
        this.els.stopBtn.disabled = false;
        if (!preserveOverlay) {
          this.showOverlay({
            variant: 'warning',
            title: c.statusPausedVideo
          });
        }
        return;
      }

      if (this.localMode === 'paused_refresh') {
        badge.classList.add('paused');
        badge.textContent = c.statusPausedRefresh;
        this.els.pauseResumeBtn.textContent = c.btnResume;
        this.els.pauseResumeBtn.disabled = false;
        this.els.stopBtn.textContent = c.btnStopSave;
        this.els.stopBtn.disabled = false;
        if (!preserveOverlay) {
          this.showOverlay({
            variant: 'warning',
            eyebrow: c.statusPausedRefresh,
            msg: c.pageRefreshedMsg(this.formatHMS(this.recordedUntil))
          });
        }
        return;
      }

      if (this.localMode === 'paused_manual') {
        badge.classList.add('paused');
        badge.textContent = c.statusPausedManual;
        this.els.pauseResumeBtn.textContent = c.btnResume;
        this.els.pauseResumeBtn.disabled = false;
        this.els.stopBtn.textContent = c.btnStopSave;
        this.els.stopBtn.disabled = false;
        if (!preserveOverlay) {
          this.hideOverlay();
        }
        return;
      }

      // Active recording
      badge.classList.add('recording');
      badge.textContent =
        chunksProcessed > 0 ? c.statusRecordingSaved(chunksProcessed) : c.statusRecording;
      this.els.pauseResumeBtn.textContent = c.btnPause;
      this.els.pauseResumeBtn.disabled = false;
      this.els.stopBtn.textContent = c.btnStopSave;
      this.els.stopBtn.disabled = false;
      if (!preserveOverlay && this.pendingChunksCount === 0) {
        this.hideOverlay();
      }
    },

    applyExternalState(nextState) {
      if (!nextState) return;
      this.state = nextState;
      if (nextState.uiLanguage === 'hi' || nextState.uiLanguage === 'en') {
        this.lang = nextState.uiLanguage;
      }
      if (typeof nextState.recordedUntil === 'number' && nextState.recordedUntil > this.recordedUntil) {
        this.recordedUntil = nextState.recordedUntil;
      }
      if (typeof nextState.pendingChunksCount === 'number') {
        this.pendingChunksCount = nextState.pendingChunksCount;
      }

      if (nextState.status === 'processing') {
        this.clearCountdownTimer();
        this.localMode = 'processing';
      } else if (nextState.isRecording && nextState.isPaused) {
        if (nextState.interruptedByRefresh || nextState.pauseSource === 'refresh') {
          this.localMode = 'paused_refresh';
        } else if (nextState.pauseSource === 'skipped' || this.skipMode) {
          this.localMode = 'paused_skip';
        } else if (nextState.pauseSource === 'manual') {
          this.localMode = 'paused_manual';
        } else if (nextState.pauseSource === 'frozen') {
          this.localMode = 'paused_frozen';
        } else if (nextState.pauseSource === 'silent') {
          this.localMode = 'paused_silent';
        } else if (nextState.pauseSource === 'ad') {
          this.localMode = 'paused_ad';
        } else if (nextState.pauseSource === 'video' && this.localMode !== 'rewound') {
          this.localMode = 'paused_video';
        } else if (nextState.pauseSource === 'rewound' && this.localMode !== 'rewound') {
          this.enterRewoundMode(this.getVideoCurrentTime());
        }
      } else if (nextState.isRecording && !nextState.isPaused) {
        if (this.localMode !== 'rewound' && this.localMode !== 'paused_ad' && !this.skipMode) {
          this.localMode = 'recording';
        }
      }

      this.renderAll(this.localMode === 'paused_refresh' ? false : true);
    },

    startLoops() {
      clearInterval(this.timerInterval);
      clearInterval(this.videoScanInterval);

      // Fast 250ms loop strictly tracking video.currentTime & YouTube ad state
      this.timerInterval = setInterval(() => {
        const v = this.trackedVideo;
        if (v && !this.isSeeking && !v.seeking) {
          if (this.isAdPlaying(v)) {
            this.handleAdStart();
            this.updateLiveDisplays();
            return;
          }
          if (this.localMode === 'paused_ad') {
            this.handleAdEnd(v);
          }

          const current = this.getVideoCurrentTime(v);
          const now = Date.now();
          const dtSec = Math.max(0, (now - (this.lastObservedWallAt || now)) / 1000);
          const rate = Number.isFinite(v.playbackRate) && v.playbackRate > 0 ? v.playbackRate : 1;

          if (this.localMode === 'waiting_for_play' && this.isVideoActuallyPlaying(v)) {
            this.beginRecordingFromVideo(v);
          } else if (this.localMode === 'paused_refresh' && this.isVideoActuallyPlaying(v)) {
            if (current >= this.recordedUntil - REWIND_RESUME_TOLERANCE_SEC) {
              this.onVideoPlaying();
            } else if (current < this.recordedUntil - REWIND_TOLERANCE_SEC) {
              this.enterRewoundMode(current);
            }
          } else if (this.localMode === 'recording') {
            if (!v.paused && !v.ended) {
              const maxLegitAdvance = Math.max(FORWARD_TOLERANCE_SEC, dtSec * rate + 2.5);
              if (current > this.recordedUntil + maxLegitAdvance) {
                this.handleForwardSkip(current);
              } else if (current < this.recordedUntil - REWIND_TOLERANCE_SEC) {
                this.enterRewoundMode(current);
              } else if (current > this.recordedUntil) {
                this.recordedUntil = current;
                this.syncVideoTimeToBackground(false);
              }
            }
          } else if (this.localMode === 'rewound') {
            this.evaluateVideoPosition(current, false);
          }

          this.lastObservedVideoTime = current;
          this.lastObservedWallAt = now;
        }
        this.updateLiveDisplays();
      }, 250);

      // Watch for video elements appearing, changing, detaching, or reloading
      const scanVideo = () => {
        if (this.trackedVideo && !this.trackedVideo.isConnected) {
          this.unbindVideo();
        }
        const video = this.findPrimaryVideo();
        if (video && video !== this.trackedVideo) {
          this.bindVideo(video);
          if (this.localMode === 'waiting_for_play' && this.isVideoActuallyPlaying(video)) {
            this.beginRecordingFromVideo(video);
          }
        }
      };
      scanVideo();
      this.videoScanInterval = setInterval(scanVideo, 1000);
    },

    teardown(delayMs = 0) {
      clearTimeout(this.teardownTimer);
      clearInterval(this.timerInterval);
      clearInterval(this.videoScanInterval);
      this.clearCountdownTimer();
      this.clearBufferDebounce();
      this.clearOverlayAutoHide();
      this.clearSkipModeTimer();
      this.unbindVideo();

      const removeEls = () => {
        this.unbindUiListeners();
        if (this.hostEl && this.hostEl.parentNode) {
          this.hostEl.parentNode.removeChild(this.hostEl);
        }
        if (this.overlayHostEl && this.overlayHostEl.parentNode) {
          this.overlayHostEl.parentNode.removeChild(this.overlayHostEl);
        }
        this.hostEl = null;
        this.shadow = null;
        this.els = {};
        this.overlayHostEl = null;
        this.overlayShadow = null;
        this.overlayEls = {};
        this.hasCustomPosition = false;
        this.skipMode = false;
        this.eventsOpen = false;
        this.openGap = null;
        this.activeSegmentStart = null;
        this.sessionTitle = '';
        this.sessionOriginalTitle = '';
        this.sessionSourceUrl = '';
        this.sessionSourceHost = '';
        clearTimeout(this.titleRetryTimer);
        this.titleRetryTimer = null;
        this.localMode = 'idle';
      };

      if (delayMs > 0) {
        this.teardownTimer = setTimeout(removeEls, delayMs);
      } else {
        removeEls();
      }
    },

    init(state) {
      clearTimeout(this.teardownTimer);
      this.clearCountdownTimer();
      this.clearBufferDebounce();
      this.clearOverlayAutoHide();
      this.clearSkipModeTimer();

      this.state = state;
      this.lang = state && state.uiLanguage === 'hi' ? 'hi' : 'en';
      this.recordedUntil =
        state && typeof state.recordedUntil === 'number' ? state.recordedUntil : 0;

      clearTimeout(this.titleRetryTimer);
      this.titleRetryTimer = null;

      // Lock session title/source captured at Start so SPA navigation cannot overwrite it
      const stateHost =
        (state && state.sourceHost) ||
        String(window.location.hostname || '').replace(/^www\\./i, '');
      const stateUrl = (state && state.sourceUrl) || String(window.location.href || '');
      const stateTitle =
        (state && (state.originalTitle || state.title || state.tabTitle)) || '';
      if (!this.sessionTitle || this.isGenericClassTitle(this.sessionTitle, this.sessionSourceHost)) {
        if (stateTitle && !this.isGenericClassTitle(stateTitle, stateHost)) {
          this.sessionTitle = this.cleanClassTitle(stateTitle, stateHost) || stateTitle;
          this.sessionOriginalTitle = this.sessionTitle;
          this.sessionSourceUrl = stateUrl;
          this.sessionSourceHost = stateHost;
        } else {
          const captured = this.captureClassTitleAndSource(true);
          this.sessionTitle =
            captured.title && !this.isGenericClassTitle(captured.title, captured.sourceHost)
              ? captured.title
              : (stateTitle && stateTitle.trim()) || captured.title || 'Online Class';
          this.sessionOriginalTitle = this.sessionTitle;
          this.sessionSourceUrl = stateUrl || captured.sourceUrl;
          this.sessionSourceHost = stateHost || captured.sourceHost;
        }
      }

      if (this.isGenericClassTitle(this.sessionOriginalTitle || this.sessionTitle, this.sessionSourceHost)) {
        this.titleRetryTimer = setTimeout(() => {
          this.titleRetryTimer = null;
          if (!this.isGenericClassTitle(this.sessionOriginalTitle || this.sessionTitle, this.sessionSourceHost)) {
            return;
          }
          const retryCaptured = this.captureClassTitleAndSource(true);
          if (
            retryCaptured &&
            retryCaptured.title &&
            !this.isGenericClassTitle(retryCaptured.title, retryCaptured.sourceHost)
          ) {
            this.sessionTitle = retryCaptured.title;
            this.sessionOriginalTitle = retryCaptured.originalTitle || retryCaptured.title;
            this.sessionSourceUrl = this.sessionSourceUrl || retryCaptured.sourceUrl;
            this.sessionSourceHost = this.sessionSourceHost || retryCaptured.sourceHost;
            this.sendMsg({
              type: 'UPDATE_SESSION_TITLE',
              title: this.sessionTitle,
              originalTitle: this.sessionOriginalTitle,
              sourceUrl: this.sessionSourceUrl,
              sourceHost: this.sessionSourceHost
            });
          }
        }, 1000);
      }

      this.isSeeking = false;
      this.skipMode = false;
      this.pendingChunksCount = (state && state.pendingChunksCount) || 0;
      this.eventsOpen = false;
      this.activeSegmentStart = null;
      this.openGap = null;
      this.recordedRanges =
        state && Array.isArray(state.recordedRanges) ? [...state.recordedRanges] : [];
      this.gaps = state && Array.isArray(state.gaps) ? [...state.gaps] : [];
      this.recordingEvents =
        state && Array.isArray(state.recordingEvents) ? [...state.recordingEvents] : [];
      this.lastObservedWallAt = Date.now();

      this.ensureWidget();
      this.ensureOverlay();
      this.startLoops();

      if (state && state.status === 'countdown') {
        this.startCountdownFlow();
      } else if (state && state.status === 'waiting_for_play') {
        this.localMode = 'waiting_for_play';
        this.renderAll();
      } else if (state && (state.interruptedByRefresh || state.pauseSource === 'refresh')) {
        this.localMode = 'paused_refresh';
        this.renderAll(false);
      } else {
        this.applyExternalState(state);
      }
    }
  };

  window.__NOTES_SMART_CONTROLLER__ = controller;

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || message.target !== 'content') return false;

    if (message.type === 'CAPTURE_CLASS_TITLE') {
      const captured = controller.captureClassTitleAndSource(Boolean(message.forceFresh));
      sendResponse({ ok: true, ...captured });
      return false;
    }

    if (message.type === 'INIT_WIDGET') {
      controller.init(message.state);
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === 'STATE_SYNC') {
      const st = message.state;
      if (st && st.status === 'idle') {
        if (controller.localMode !== 'finished') {
          controller.teardown(0);
        }
        sendResponse({ ok: true });
        return false;
      }
      if (
        st &&
        (st.status === 'countdown' ||
          st.status === 'waiting_for_play' ||
          st.isRecording ||
          st.status === 'processing')
      ) {
        controller.applyExternalState(st);
      }
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === 'SILENCE_EVENT') {
      if (message.event === 'silent_start' && controller.localMode === 'recording' && !controller.skipMode) {
        const startSec =
          typeof message.silenceStartVideoTime === 'number'
            ? message.silenceStartVideoTime
            : controller.recordedUntil;
        controller.startGap('silent', startSec);
        controller.localMode = 'paused_silent';
        controller.renderAll();
      } else if (message.event === 'silent_end' && controller.localMode === 'paused_silent') {
        const current =
          typeof message.videoTime === 'number'
            ? message.videoTime
            : controller.getVideoCurrentTime();
        const gapCloseSec =
          typeof message.gapCloseVideoTime === 'number' && Number.isFinite(message.gapCloseVideoTime)
            ? message.gapCloseVideoTime
            : current;
        controller.closeGap(gapCloseSec, true);
        if (current > controller.recordedUntil) {
          controller.recordedUntil = current;
        }
        controller.openRecordedSegment(gapCloseSec);
        controller.localMode = 'recording';
        controller.lastObservedWallAt = Date.now();
        controller.renderAll(true);
      }
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === 'PENDING_CHUNKS_UPDATED') {
      const count = Array.isArray(message.pendingChunks)
        ? message.pendingChunks.length
        : Number(message.pendingCount) || 0;
      controller.pendingChunksCount = count;
      if (count > 0) {
        const c = controller.c();
        const isQuotaOrAuth =
          message.errorKind === 'quota' ||
          message.errorKind === 'auth' ||
          message.errorKind === 'provider';
        const msg = isQuotaOrAuth ? \`\${c.apiPendingMsg(count)} \${c.apiQuotaAuthMsg}\` : c.apiPendingMsg(count);
        controller.recordApiEvent(c.apiPendingMsg(count));
        controller.showOverlay({
          variant: 'warning',
          msg
        });
      }
      controller.renderAll(true);
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === 'RECORDING_FINISHED') {
      controller.clearCountdownTimer();
      controller.clearBufferDebounce();
      controller.clearSkipModeTimer();
      controller.skipMode = false;
      if (message.uiLanguage === 'hi' || message.uiLanguage === 'en') {
        controller.lang = message.uiLanguage;
      }
      const c = controller.c();
      const savedSec =
        typeof message.lastRecordedTime === 'number' && message.lastRecordedTime > 0
          ? message.lastRecordedTime
          : typeof message.savedUpToSec === 'number' && message.savedUpToSec > 0
            ? message.savedUpToSec
            : controller.recordedUntil;
      const pendingCount = Number(message.pendingCount) || 0;
      let finishMsg = c.manualFinished;
      if (message.sessionStatus === 'incomplete' && pendingCount > 0) {
        finishMsg = c.incompleteSavedMsg(controller.formatHMS(savedSec), pendingCount);
      } else if (message.stopReason === 'video_ended') {
        finishMsg = c.videoCompletedSaved;
      }
      controller.localMode = 'finished';
      controller.renderAll(true);
      controller.showOverlay({
        variant: message.sessionStatus === 'incomplete' ? 'warning' : 'info',
        title: finishMsg
      });
      controller.teardown(message.sessionStatus === 'incomplete' ? 8000 : 5000);
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === 'RECORDING_ERROR_ALERT') {
      controller.clearCountdownTimer();
      controller.clearSkipModeTimer();
      controller.showOverlay({
        variant: 'error',
        msg: message.error || 'Note generation error.'
      });
      controller.teardown(6000);
      sendResponse({ ok: true });
      return false;
    }

    return false;
  });

  // On page load (including tab refresh / SPA navigation), check if this tab has an active/paused session
  try {
    chrome.runtime.sendMessage({ type: 'GET_ACTIVE_TAB_SESSION' }, (resp) => {
      if (chrome.runtime.lastError) return;
      if (resp && resp.ok && resp.active && resp.state) {
        if (!controller.state || controller.localMode === 'idle') {
          const nextState = resp.interruptedByRefresh
            ? { ...resp.state, interruptedByRefresh: true, pauseSource: 'refresh' }
            : resp.state;
          controller.init(nextState);
        }
      }
    });
  } catch (_) {}
})();
`;
