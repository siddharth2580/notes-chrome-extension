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
      statusPausedManual: 'Paused',
      statusForwarded: 'Skipped Forward',
      statusRewound: 'Rewound',
      statusProcessing: (n) => (n > 0 ? \`Processing Chunk #\${n}\` : 'Processing Chunk'),
      btnPause: 'Pause',
      btnResume: 'Resume',
      btnStopSave: 'Stop & Save',
      btnCancel: 'Cancel',
      btnGeminiKey: 'Gemini Key',
      btnDismiss: 'Dismiss',
      forwardedMsg: (ts) =>
        \`You skipped forward. Recorded up to [\${ts}]. Please set the video back to [\${ts}] to continue recording.\`,
      forwardedCountdown: (sec) => \`Auto-stopping in \${sec}s\`,
      forwardedTimeoutSaved: (ts) =>
        \`Recording stopped. Transcript saved up to [\${ts}].\`,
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
      recordedUpToPrefix: 'Recorded up to'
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
      statusPausedManual: 'Paused',
      statusForwarded: 'Aage Skip Hua',
      statusRewound: 'Peeche Kiya',
      statusProcessing: (n) => (n > 0 ? \`Chunk #\${n} process ho raha hai\` : 'Chunk process ho raha hai'),
      btnPause: 'Pause',
      btnResume: 'Resume',
      btnStopSave: 'Stop aur Save',
      btnCancel: 'Cancel',
      btnGeminiKey: 'Gemini Key',
      btnDismiss: 'Band karein',
      forwardedMsg: (ts) =>
        \`Aapne video aage skip kar diya hai. [\${ts}] tak record ho chuka hai. Recording jaari rakhne ke liye video ko wapas [\${ts}] par set karein.\`,
      forwardedCountdown: (sec) => \`\${sec}s mein auto-stop hoga\`,
      forwardedTimeoutSaved: (ts) =>
        \`Recording ruk gayi. Transcript [\${ts}] tak save ho gayi.\`,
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
      recordedUpToPrefix: 'Record hua'
    }
  };

  const FORWARD_TOLERANCE_SEC = 3;
  const REWIND_TOLERANCE_SEC = 3;
  const REWIND_RESUME_TOLERANCE_SEC = 1;
  const FORWARD_AUTO_STOP_SEC = 60;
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
    forwardTimeoutInterval: null,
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
    forwardDeadlineAt: 0,
    forwardRemainingSec: 0,
    forwardTimeoutFired: false,
    localMode: 'idle', // 'idle' | 'countdown' | 'waiting_for_play' | 'recording' | 'paused_video' | 'paused_manual' | 'forwarded' | 'rewound' | 'processing' | 'finished'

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
        forwardRemainingSec: this.localMode === 'forwarded' ? this.forwardRemainingSec : 0
      });
    },

    // -------------------- Timer Cleanup --------------------

    clearCountdownTimer() {
      if (this.countdownInterval) {
        clearInterval(this.countdownInterval);
        this.countdownInterval = null;
      }
    },

    clearForwardTimer() {
      if (this.forwardTimeoutInterval) {
        clearInterval(this.forwardTimeoutInterval);
        this.forwardTimeoutInterval = null;
      }
      this.forwardDeadlineAt = 0;
      this.forwardRemainingSec = 0;
    },

    clearBufferDebounce() {
      if (this.bufferDebounceTimer) {
        clearTimeout(this.bufferDebounceTimer);
        this.bufferDebounceTimer = null;
      }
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

      if (self.localMode === 'waiting_for_play' && self.isVideoActuallyPlaying(v)) {
        self.beginRecordingFromVideo(v);
        self.lastObservedVideoTime = current;
        self.lastObservedWallAt = now;
        return;
      }

      if (self.localMode === 'recording') {
        const maxLegitAdvance = Math.max(FORWARD_TOLERANCE_SEC, dtSec * rate + 2.5);
        if (current > self.recordedUntil + maxLegitAdvance) {
          self.enterForwardedMode(current);
        } else if (current < self.recordedUntil - REWIND_TOLERANCE_SEC) {
          self.enterRewoundMode(current);
        } else if (current > self.recordedUntil) {
          self.recordedUntil = current;
          self.syncVideoTimeToBackground(false);
        }
      } else if (self.localMode === 'forwarded' || self.localMode === 'rewound') {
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
      if (self.localMode === 'recording') {
        const current = self.getVideoCurrentTime(v);
        if (!self.isSeeking && current >= self.recordedUntil && current <= self.recordedUntil + FORWARD_TOLERANCE_SEC) {
          self.recordedUntil = current;
        }
        self.localMode = 'paused_video';
        self.sendMsg({
          type: 'VIDEO_EVENT',
          event: 'paused',
          recordedUntil: self.recordedUntil,
          videoTime: current,
          reason: self.c().statusPausedVideo
        });
        self.renderAll();
      }
    },

    onVideoWaiting: () => {
      const self = window.__NOTES_SMART_CONTROLLER__;
      if (!self || self.localMode !== 'recording') return;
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
          self.localMode === 'recording'
        ) {
          const current = self.getVideoCurrentTime(v);
          self.localMode = 'paused_video';
          self.sendMsg({
            type: 'VIDEO_EVENT',
            event: 'paused',
            recordedUntil: self.recordedUntil,
            videoTime: current,
            reason: self.c().statusPausedVideo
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

      if (self.localMode === 'waiting_for_play') {
        if (self.isVideoActuallyPlaying(v)) {
          self.beginRecordingFromVideo(v);
        }
        return;
      }

      if (self.localMode === 'paused_video') {
        const current = self.getVideoCurrentTime(v);
        if (current > self.recordedUntil + FORWARD_TOLERANCE_SEC) {
          self.enterForwardedMode(current);
          return;
        }
        if (current < self.recordedUntil - REWIND_TOLERANCE_SEC) {
          self.enterRewoundMode(current);
          return;
        }
        self.localMode = 'recording';
        self.lastObservedVideoTime = current;
        self.lastObservedWallAt = Date.now();
        self.sendMsg({
          type: 'VIDEO_EVENT',
          event: 'resumed',
          recordedUntil: self.recordedUntil,
          videoTime: current
        });
        self.renderAll();
        return;
      }

      if (self.localMode === 'forwarded' || self.localMode === 'rewound') {
        self.evaluateVideoPosition(self.getVideoCurrentTime(v), false);
      }
    },

    onVideoEnded: () => {
      const self = window.__NOTES_SMART_CONTROLLER__;
      if (!self) return;
      self.clearCountdownTimer();
      self.clearForwardTimer();
      self.clearBufferDebounce();
      const v = self.trackedVideo;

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

    evaluateVideoPosition(current, isSeekedEvent) {
      const v = this.trackedVideo;
      const isPlaying = this.isVideoActuallyPlaying(v);

      // Ignore tiny seeks under 3 seconds while already recording/paused normally
      if (
        (this.localMode === 'recording' || this.localMode === 'paused_video' || this.localMode === 'paused_manual') &&
        Math.abs(current - this.recordedUntil) <= FORWARD_TOLERANCE_SEC
      ) {
        return;
      }

      // Skip ahead past recordedUntil (+3s tolerance)
      if (current > this.recordedUntil + FORWARD_TOLERANCE_SEC) {
        if (this.localMode !== 'forwarded') {
          this.enterForwardedMode(current);
        } else {
          this.updateLiveDisplays();
        }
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

      // Inside catch-up / return zone
      if (this.localMode === 'forwarded') {
        // User returned within +/- 3 seconds of recordedUntil -> cancel 60s timer & resume
        if (Math.abs(current - this.recordedUntil) <= FORWARD_TOLERANCE_SEC) {
          this.clearForwardTimer();
          this.hideOverlay();
          if (isPlaying) {
            this.localMode = 'recording';
            this.sendMsg({
              type: 'VIDEO_EVENT',
              event: 'resumed',
              recordedUntil: this.recordedUntil,
              videoTime: current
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
        }
        return;
      }

      if (this.localMode === 'rewound') {
        // Auto-resume when video reaches recordedUntil (+/- 1s), or immediately if user manually skipped to it
        const reachedExact = current >= this.recordedUntil - REWIND_RESUME_TOLERANCE_SEC;
        const skippedToTarget = isSeekedEvent && current >= this.recordedUntil - REWIND_RESUME_TOLERANCE_SEC;
        if (reachedExact || skippedToTarget) {
          this.hideOverlay();
          if (isPlaying) {
            this.localMode = 'recording';
            this.sendMsg({
              type: 'VIDEO_EVENT',
              event: 'resumed',
              recordedUntil: this.recordedUntil,
              videoTime: current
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

    enterForwardedMode(currentVideoTime) {
      if (this.localMode === 'forwarded' && this.forwardTimeoutInterval) {
        return;
      }
      this.clearBufferDebounce();
      this.clearForwardTimer();
      this.forwardTimeoutFired = false;
      this.localMode = 'forwarded';
      this.forwardRemainingSec = FORWARD_AUTO_STOP_SEC;
      this.forwardDeadlineAt = Date.now() + FORWARD_AUTO_STOP_SEC * 1000;

      this.sendMsg({
        type: 'VIDEO_EVENT',
        event: 'forwarded',
        recordedUntil: this.recordedUntil,
        videoTime: currentVideoTime,
        remainingSec: this.forwardRemainingSec
      });

      this.renderAll();

      // Strictly ONE 60-second timer at a time; cancelled immediately when recording resumes or rewinds
      this.forwardTimeoutInterval = setInterval(() => {
        if (this.localMode !== 'forwarded') {
          this.clearForwardTimer();
          return;
        }
        const rem = Math.max(0, Math.ceil((this.forwardDeadlineAt - Date.now()) / 1000));
        this.forwardRemainingSec = rem;
        this.updateLiveDisplays();
        this.sendMsg({
          type: 'VIDEO_EVENT',
          event: 'forwarded_tick',
          recordedUntil: this.recordedUntil,
          videoTime: this.getVideoCurrentTime(),
          remainingSec: rem
        });

        if (rem <= 0 && !this.forwardTimeoutFired) {
          this.forwardTimeoutFired = true;
          this.clearForwardTimer();
          this.localMode = 'processing';
          const ts = this.formatHMS(this.recordedUntil);
          this.showOverlay({
            variant: 'info',
            title: this.c().forwardedTimeoutSaved(ts)
          });
          this.sendMsg({
            type: 'VIDEO_EVENT',
            event: 'forwarded_timeout',
            recordedUntil: this.recordedUntil,
            videoTime: this.getVideoCurrentTime()
          });
          this.renderAll();
        }
      }, 1000);
    },

    enterRewoundMode(currentVideoTime) {
      this.clearBufferDebounce();
      this.clearForwardTimer();
      this.localMode = 'rewound';
      this.sendMsg({
        type: 'VIDEO_EVENT',
        event: 'rewound',
        recordedUntil: this.recordedUntil,
        videoTime: currentVideoTime
      });
      this.renderAll();
    },

    // -------------------- Countdown & Start Flow --------------------

    startCountdownFlow() {
      this.clearCountdownTimer();
      this.clearForwardTimer();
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
            max-width: min(560px, calc(100vw - 16px));
            background: rgba(11, 11, 11, 0.94);
            border: 1px solid #333333;
            border-radius: 16px;
            padding: 24px 32px;
            text-align: center;
            color: #ffffff;
            box-shadow: 0 24px 60px rgba(0, 0, 0, 0.78);
            pointer-events: none;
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
          .eyebrow {
            font-size: 13px;
            font-weight: 600;
            letter-spacing: 0.04em;
            text-transform: uppercase;
            color: #a1a1aa;
            margin-bottom: 8px;
          }
          .big-num {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 72px;
            font-weight: 700;
            line-height: 1;
            color: #ffffff;
            margin: 6px 0 8px;
          }
          .title {
            font-size: 22px;
            font-weight: 700;
            line-height: 1.3;
            color: #ffffff;
            margin-bottom: 10px;
          }
          .msg {
            font-size: 15px;
            font-weight: 500;
            line-height: 1.55;
            color: #e4e4e7;
          }
          .highlight {
            display: inline-block;
            margin-top: 14px;
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-variant-numeric: tabular-nums;
            font-size: 16px;
            font-weight: 700;
            color: #ffffff;
            background: #1f1f1f;
            border: 1px solid #404040;
            border-radius: 8px;
            padding: 8px 16px;
          }
          .highlight.warn {
            color: #fbbf24;
            border-color: #92400e;
            background: #1c1406;
          }
          .hidden { display: none; }
        </style>
        <div id="overlayCard" class="card hidden" role="status" aria-live="polite">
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
        eyebrow: shadow.getElementById('overlayEyebrow'),
        bigNum: shadow.getElementById('overlayBigNum'),
        title: shadow.getElementById('overlayTitle'),
        msg: shadow.getElementById('overlayMsg'),
        highlight: shadow.getElementById('overlayHighlight')
      };
    },

    showOverlay({ variant = 'info', eyebrow = '', bigNum = '', title = '', msg = '', highlight = '', highlightWarn = false }) {
      this.ensureOverlay();
      const o = this.overlayEls;
      o.card.className = \`card \${variant}\`;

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

      this.positionOverlayCard();
    },

    hideOverlay() {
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
        </style>
        <div class="shell">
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
        stopBtn: shadow.getElementById('stopBtn'),
        apiKeyBtn: shadow.getElementById('apiKeyBtn')
      };

      this.els.pauseResumeBtn.addEventListener('click', () => {
        if (this.localMode === 'recording') {
          this.localMode = 'paused_manual';
          this.sendMsg({
            type: 'PAUSE_RECORDING',
            recordedUntil: this.recordedUntil,
            videoTime: this.getVideoCurrentTime()
          });
          this.renderAll();
        } else if (this.localMode === 'paused_manual' || this.localMode === 'paused_video') {
          this.localMode = 'recording';
          this.lastObservedWallAt = Date.now();
          this.sendMsg({
            type: 'RESUME_RECORDING',
            recordedUntil: this.recordedUntil,
            videoTime: this.getVideoCurrentTime()
          });
          this.renderAll();
        }
      });

      this.els.stopBtn.addEventListener('click', () => {
        this.clearCountdownTimer();
        this.clearForwardTimer();
        this.clearBufferDebounce();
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
          videoTime: this.getVideoCurrentTime()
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

      if (this.localMode === 'forwarded') {
        const ts = this.formatHMS(this.recordedUntil);
        const msg = c.forwardedMsg(ts);
        const meta = c.forwardedCountdown(this.forwardRemainingSec);
        this.showOverlay({
          variant: 'warning',
          eyebrow: c.statusForwarded,
          msg,
          highlight: meta,
          highlightWarn: true
        });
      } else if (this.localMode === 'rewound') {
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

    renderAll() {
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
      this.els.timer.textContent = this.formatHMS(this.recordedUntil);
      this.els.timer.title = \`\${c.recordedUpToPrefix} \${this.formatHMS(this.recordedUntil)}\`;

      badge.className = 'status-badge';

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

      if (this.localMode === 'forwarded') {
        badge.classList.add('paused');
        badge.textContent = c.statusForwarded;
        this.els.pauseResumeBtn.textContent = c.btnResume;
        this.els.pauseResumeBtn.disabled = true;
        this.els.stopBtn.textContent = c.btnStopSave;
        this.els.stopBtn.disabled = false;
        this.updateLiveDisplays();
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

      if (this.localMode === 'paused_video') {
        badge.classList.add('paused');
        badge.textContent = c.statusPausedVideo;
        this.els.pauseResumeBtn.textContent = c.btnResume;
        this.els.pauseResumeBtn.disabled = false;
        this.els.stopBtn.textContent = c.btnStopSave;
        this.els.stopBtn.disabled = false;
        this.showOverlay({
          variant: 'warning',
          title: c.statusPausedVideo
        });
        return;
      }

      if (this.localMode === 'paused_manual') {
        badge.classList.add('paused');
        badge.textContent = c.statusPausedManual;
        this.els.pauseResumeBtn.textContent = c.btnResume;
        this.els.pauseResumeBtn.disabled = false;
        this.els.stopBtn.textContent = c.btnStopSave;
        this.els.stopBtn.disabled = false;
        this.hideOverlay();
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
      this.hideOverlay();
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

      if (nextState.status === 'processing') {
        this.clearCountdownTimer();
        this.clearForwardTimer();
        this.localMode = 'processing';
      } else if (nextState.isRecording && nextState.isPaused) {
        if (nextState.pauseSource === 'manual') {
          this.clearForwardTimer();
          this.localMode = 'paused_manual';
        } else if (nextState.pauseSource === 'video' && this.localMode !== 'forwarded' && this.localMode !== 'rewound') {
          this.localMode = 'paused_video';
        } else if (nextState.pauseSource === 'forwarded' && this.localMode !== 'forwarded') {
          this.enterForwardedMode(this.getVideoCurrentTime());
        } else if (nextState.pauseSource === 'rewound' && this.localMode !== 'rewound') {
          this.enterRewoundMode(this.getVideoCurrentTime());
        }
      } else if (nextState.isRecording && !nextState.isPaused) {
        if (this.localMode !== 'forwarded' && this.localMode !== 'rewound') {
          this.localMode = 'recording';
        }
      }

      this.renderAll();
    },

    startLoops() {
      clearInterval(this.timerInterval);
      clearInterval(this.videoScanInterval);

      // Fast 250ms loop strictly tracking video.currentTime
      this.timerInterval = setInterval(() => {
        const v = this.trackedVideo;
        if (v && !this.isSeeking && !v.seeking) {
          const current = this.getVideoCurrentTime(v);
          const now = Date.now();
          const dtSec = Math.max(0, (now - (this.lastObservedWallAt || now)) / 1000);
          const rate = Number.isFinite(v.playbackRate) && v.playbackRate > 0 ? v.playbackRate : 1;

          if (this.localMode === 'waiting_for_play' && this.isVideoActuallyPlaying(v)) {
            this.beginRecordingFromVideo(v);
          } else if (this.localMode === 'recording') {
            if (!v.paused && !v.ended) {
              const maxLegitAdvance = Math.max(FORWARD_TOLERANCE_SEC, dtSec * rate + 2.5);
              if (current > this.recordedUntil + maxLegitAdvance) {
                this.enterForwardedMode(current);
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

      // Watch for video elements appearing, changing, or reloading
      const scanVideo = () => {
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
      this.clearForwardTimer();
      this.clearBufferDebounce();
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
      this.clearForwardTimer();
      this.clearBufferDebounce();

      this.state = state;
      this.lang = state && state.uiLanguage === 'hi' ? 'hi' : 'en';
      this.recordedUntil =
        state && typeof state.recordedUntil === 'number' ? state.recordedUntil : 0;
      this.isSeeking = false;
      this.forwardTimeoutFired = false;
      this.lastObservedWallAt = Date.now();

      this.ensureWidget();
      this.ensureOverlay();
      this.startLoops();

      if (state && state.status === 'countdown') {
        this.startCountdownFlow();
      } else if (state && state.status === 'waiting_for_play') {
        this.localMode = 'waiting_for_play';
        this.renderAll();
      } else {
        this.applyExternalState(state);
      }
    }
  };

  window.__NOTES_SMART_CONTROLLER__ = controller;

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || message.target !== 'content') return false;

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

    if (message.type === 'RECORDING_FINISHED') {
      controller.clearCountdownTimer();
      controller.clearForwardTimer();
      controller.clearBufferDebounce();
      if (message.uiLanguage === 'hi' || message.uiLanguage === 'en') {
        controller.lang = message.uiLanguage;
      }
      const c = controller.c();
      const savedSec =
        typeof message.savedUpToSec === 'number' && message.savedUpToSec > 0
          ? message.savedUpToSec
          : controller.recordedUntil;
      let finishMsg = c.manualFinished;
      if (message.stopReason === 'video_ended') {
        finishMsg = c.videoCompletedSaved;
      } else if (message.stopReason === 'forwarded_timeout') {
        finishMsg = c.forwardedTimeoutSaved(controller.formatHMS(savedSec));
      }
      controller.localMode = 'finished';
      controller.renderAll();
      controller.showOverlay({
        variant: 'info',
        title: finishMsg
      });
      controller.teardown(5000);
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === 'RECORDING_ERROR_ALERT') {
      controller.clearCountdownTimer();
      controller.clearForwardTimer();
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
})();
`;
