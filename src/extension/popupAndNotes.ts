export const POPUP_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Notes</title>
    <style>
      * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }

      body {
        width: 376px;
        background-color: #0b0b0b;
        color: #ffffff;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        padding: 16px;
        -webkit-font-smoothing: antialiased;
      }

      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding-bottom: 12px;
        border-bottom: 1px solid #262626;
        margin-bottom: 14px;
      }

      .brand {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-size: 15px;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: #ffffff;
      }

      .brand-mark {
        width: 22px;
        height: 22px;
        border-radius: 6px;
        background: #141414;
        border: 1px solid #2e2e2e;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 11px;
        font-weight: 700;
      }

      .header-right {
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }

      .open-notes-btn {
        background: transparent;
        border: 1px solid #262626;
        color: #a1a1aa;
        font-size: 11px;
        font-weight: 500;
        padding: 5px 8px;
        border-radius: 6px;
        cursor: pointer;
        transition: color 180ms ease, border-color 180ms ease;
        white-space: nowrap;
      }

      .open-notes-btn:hover {
        color: #ffffff;
        border-color: #404040;
      }

      /* Sleek EN | HI Segmented Switch */
      .lang-switch {
        display: inline-flex;
        align-items: center;
        background-color: #1a1a1a;
        border: 1px solid #2e2e2e;
        border-radius: 8px;
        padding: 3px;
      }

      .lang-btn {
        min-width: 34px;
        background-color: transparent;
        border: none;
        color: #a1a1aa;
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.03em;
        padding: 4px 8px;
        border-radius: 6px;
        cursor: pointer;
        transition: background-color 250ms ease-in-out, color 250ms ease-in-out;
      }

      .lang-btn:hover {
        color: #ffffff;
      }

      .lang-btn.active {
        background-color: #000000;
        color: #ffffff;
      }

      .lang-divider {
        width: 1px;
        height: 12px;
        background-color: #2e2e2e;
        margin: 0 2px;
      }

      .content-wrap {
        transition: opacity 220ms ease-in-out;
      }

      .content-wrap.fading {
        opacity: 0.35;
      }

      .hidden {
        display: none !important;
      }

      .card {
        background-color: #141414;
        border: 1px solid #262626;
        border-radius: 10px;
        padding: 14px;
        margin-bottom: 12px;
      }

      .card-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 10px;
      }

      .section-title {
        font-size: 12px;
        font-weight: 600;
        color: #e4e4e7;
      }

      .model-sub {
        font-size: 11px;
        font-weight: 500;
        color: #71717a;
      }

      .ext-link {
        font-size: 11px;
        color: #a1a1aa;
        text-decoration: none;
        transition: color 180ms ease;
        white-space: nowrap;
      }

      .ext-link:hover {
        color: #ffffff;
        text-decoration: underline;
      }

      .field {
        margin-bottom: 10px;
      }

      .field:last-child {
        margin-bottom: 0;
      }

      .label {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 11px;
        font-weight: 500;
        color: #a1a1aa;
        margin-bottom: 6px;
      }

      .label-hint {
        color: #71717a;
        font-size: 11px;
      }

      .text-input {
        width: 100%;
        background-color: #0b0b0b;
        border: 1px solid #262626;
        border-radius: 7px;
        color: #ffffff;
        font-size: 13px;
        padding: 8px 10px;
        outline: none;
        transition: border-color 180ms ease;
      }

      .text-input:focus {
        border-color: #52525b;
      }

      .text-input::placeholder {
        color: #52525b;
      }

      .key-wrap {
        position: relative;
        display: flex;
        align-items: center;
      }

      .key-wrap .text-input {
        padding-right: 36px;
      }

      .eye-btn {
        position: absolute;
        right: 6px;
        background: transparent;
        border: none;
        color: #71717a;
        cursor: pointer;
        padding: 4px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 5px;
      }

      .eye-btn:hover {
        color: #ffffff;
      }

      .row-between {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }

      .toggle-label {
        font-size: 12px;
        color: #d4d4d8;
        cursor: pointer;
        user-select: none;
      }

      .switch {
        position: relative;
        display: inline-block;
        width: 34px;
        height: 20px;
        flex-shrink: 0;
      }

      .switch input {
        opacity: 0;
        width: 0;
        height: 0;
      }

      .slider {
        position: absolute;
        cursor: pointer;
        inset: 0;
        background-color: #262626;
        border: 1px solid #333333;
        border-radius: 999px;
        transition: background-color 200ms ease, border-color 200ms ease;
      }

      .slider::before {
        content: "";
        position: absolute;
        height: 14px;
        width: 14px;
        left: 2px;
        top: 2px;
        background-color: #a1a1aa;
        border-radius: 50%;
        transition: transform 200ms ease, background-color 200ms ease;
      }

      .switch input:checked + .slider {
        background-color: #ffffff;
        border-color: #ffffff;
      }

      .switch input:checked + .slider::before {
        transform: translateX(14px);
        background-color: #0b0b0b;
      }

      .verify-btn {
        width: 100%;
        background-color: #1f1f1f;
        border: 1px solid #333333;
        color: #ffffff;
        font-size: 12px;
        font-weight: 600;
        padding: 9px 12px;
        border-radius: 7px;
        cursor: pointer;
        transition: background-color 180ms ease, border-color 180ms ease;
        margin-top: 10px;
      }

      .verify-btn:hover:not(:disabled) {
        background-color: #2a2a2a;
        border-color: #4a4a4a;
      }

      .verify-btn:disabled {
        opacity: 0.5;
        cursor: wait;
      }

      .key-feedback {
        font-size: 11px;
        color: #71717a;
        margin-top: 7px;
        line-height: 1.4;
      }

      .key-feedback.ok {
        color: #e4e4e7;
      }

      .key-feedback.err {
        color: #fca5a5;
      }

      .seg-toggle {
        display: grid;
        grid-template-columns: 1fr 1fr;
        background-color: #0b0b0b;
        border: 1px solid #262626;
        border-radius: 8px;
        padding: 3px;
        gap: 3px;
      }

      .seg-btn {
        background: transparent;
        border: none;
        color: #a1a1aa;
        font-size: 12px;
        font-weight: 600;
        padding: 6px 8px;
        border-radius: 6px;
        cursor: pointer;
        transition: background-color 200ms ease, color 200ms ease;
      }

      .seg-btn.active {
        background-color: #1f1f1f;
        color: #ffffff;
      }

      .speed-callout {
        margin-top: 12px;
        background: #1a1a1a;
        border: 1px solid #3a3a3a;
        border-left: 3px solid #ffffff;
        padding: 10px 12px;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 600;
        color: #ffffff;
        line-height: 1.45;
      }

      .timer-panel {
        text-align: center;
        padding: 14px;
      }

      .timer {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-variant-numeric: tabular-nums;
        font-size: 32px;
        font-weight: 600;
        letter-spacing: 0.04em;
        color: #ffffff;
        line-height: 1.1;
        margin-bottom: 6px;
      }

      .status-text {
        font-size: 12px;
        color: #a1a1aa;
        line-height: 1.4;
      }

      .session-state {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        margin-bottom: 8px;
        padding: 3px 9px;
        border-radius: 6px;
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        border: 1px solid #2e2e2e;
        background-color: #141414;
        color: #a1a1aa;
      }

      .session-state .state-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background-color: #52525b;
      }

      .session-state.recording {
        border-color: #7f1d1d;
        background-color: #1a0b0b;
        color: #fca5a5;
      }

      .session-state.recording .state-dot {
        background-color: #dc2626;
      }

      .session-state.paused {
        border-color: #5a4119;
        background-color: #1b150c;
        color: #fde68a;
      }

      .session-state.paused .state-dot {
        background-color: #f59e0b;
      }

      .actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }

      .actions.single {
        grid-template-columns: 1fr;
      }

      .btn {
        font-size: 13px;
        font-weight: 600;
        padding: 10px 12px;
        border-radius: 8px;
        cursor: pointer;
        transition: opacity 180ms ease, background-color 180ms ease, border-color 180ms ease;
        border: 1px solid transparent;
        white-space: nowrap;
      }

      .btn:disabled {
        opacity: 0.35;
        cursor: not-allowed;
      }

      .btn-primary {
        background-color: #ffffff;
        color: #0b0b0b;
      }

      .btn-primary:hover:not(:disabled) {
        background-color: #e4e4e7;
      }

      .btn-secondary {
        background-color: #141414;
        border-color: #333333;
        color: #ffffff;
      }

      .btn-secondary:hover:not(:disabled) {
        background-color: #222222;
        border-color: #52525b;
      }

      .error-box {
        margin-top: 10px;
        background-color: #181010;
        border: 1px solid #3f1d1d;
        color: #fca5a5;
        border-radius: 8px;
        padding: 9px 11px;
        font-size: 12px;
        line-height: 1.45;
      }

      .pending-card {
        background-color: #17130d;
        border: 1px solid #4d3816;
        border-radius: 10px;
        padding: 12px 14px;
        margin-bottom: 12px;
      }

      .pending-title {
        font-size: 12px;
        font-weight: 600;
        color: #fde68a;
      }

      .pending-count {
        font-size: 11px;
        font-weight: 500;
        color: #fbbf24;
        font-variant-numeric: tabular-nums;
      }

      .pending-list {
        list-style: none;
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin: 8px 0;
      }

      .pending-item {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-variant-numeric: tabular-nums;
        font-size: 11px;
        color: #fef3c7;
        background-color: #0f0d09;
        border: 1px solid #382911;
        border-radius: 6px;
        padding: 5px 8px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
      }

      .pending-item-meta {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        flex: 1;
      }

      .btn-clear-part {
        background-color: transparent;
        border: 1px solid #4d3816;
        color: #fde68a;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif;
        font-size: 10px;
        font-weight: 500;
        padding: 2px 7px;
        border-radius: 5px;
        cursor: pointer;
        flex-shrink: 0;
        transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
      }

      .btn-clear-part:hover:not(:disabled) {
        background-color: #2c2010;
        border-color: #fbbf24;
        color: #fef3c7;
      }

      .btn-clear-part:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }

      .pending-msg {
        font-size: 11px;
        color: #fde68a;
        line-height: 1.45;
        margin-bottom: 8px;
      }

      .pending-feedback {
        font-size: 11px;
        color: #e4e4e7;
        line-height: 1.4;
        margin-top: 7px;
      }

      .pending-feedback.err {
        color: #fca5a5;
      }

      .btn-retry {
        width: 100%;
        background-color: #fbbf24;
        border: 1px solid #fbbf24;
        color: #0b0b0b;
        font-size: 12px;
        font-weight: 600;
        padding: 8px 12px;
        border-radius: 7px;
        cursor: pointer;
        transition: opacity 180ms ease, background-color 180ms ease;
      }

      .btn-retry:hover:not(:disabled) {
        background-color: #f59e0b;
      }

      .btn-retry:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .continue-card {
        background-color: #141414;
        border: 1px solid #333333;
        border-radius: 10px;
        padding: 12px 14px;
        margin-bottom: 12px;
      }

      .continue-card.armed {
        border-color: #ffffff;
        background-color: #1a1a1a;
      }

      .continue-hint {
        font-size: 11px;
        color: #a1a1aa;
        line-height: 1.45;
        margin-bottom: 9px;
      }

      .continue-actions {
        display: flex;
        gap: 8px;
      }

      .btn-continue {
        flex: 1;
        background-color: #1f1f1f;
        border: 1px solid #3f3f46;
        color: #ffffff;
        font-size: 12px;
        font-weight: 600;
        padding: 8px 10px;
        border-radius: 7px;
        cursor: pointer;
        transition: background-color 180ms ease, border-color 180ms ease;
      }

      .btn-continue:hover:not(:disabled) {
        background-color: #2a2a2a;
        border-color: #71717a;
      }

      .btn-continue.armed {
        background-color: #ffffff;
        border-color: #ffffff;
        color: #0b0b0b;
      }

      .btn-continue-cancel {
        background-color: transparent;
        border: 1px solid #333333;
        color: #a1a1aa;
        font-size: 12px;
        font-weight: 500;
        padding: 8px 10px;
        border-radius: 7px;
        cursor: pointer;
      }

      .btn-continue-cancel:hover {
        color: #ffffff;
        border-color: #52525b;
      }

      .incomplete-note {
        margin-top: 9px;
        font-size: 11px;
        color: #fde68a;
        background-color: #17130d;
        border: 1px solid #4d3816;
        border-radius: 7px;
        padding: 8px 10px;
        line-height: 1.45;
        text-align: left;
      }
    </style>
  </head>
  <body>
    <header class="header">
      <div class="brand">
        <span class="brand-mark">N</span>
        <span>Notes</span>
      </div>
      <div class="header-right">
        <button id="openNotesBtn" class="open-notes-btn hidden" type="button">Last Notes</button>
        <div class="lang-switch" role="group" aria-label="Popup language">
          <button id="uiLangEnBtn" class="lang-btn active" type="button">EN</button>
          <span class="lang-divider" aria-hidden="true"></span>
          <button id="uiLangHiBtn" class="lang-btn" type="button">HI</button>
        </div>
      </div>
    </header>

    <div id="contentWrap" class="content-wrap">
      <!-- Google Gemini Only Setup -->
      <section class="card">
        <div class="card-head">
          <div>
            <span id="geminiHeading" class="section-title">Google Gemini</span>
            <span class="model-sub"> · Gemini 2.5 Flash</span>
          </div>
          <a id="getApiKeyLink" class="ext-link" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Get API key ↗</a>
        </div>

        <div class="field">
          <label id="apiKeyLabel" class="label" for="apiKeyInput">Gemini API Key</label>
          <div class="key-wrap">
            <input
              id="apiKeyInput"
              class="text-input"
              type="password"
              placeholder="AIza..."
              autocomplete="off"
              spellcheck="false"
            />
            <button id="toggleEyeBtn" class="eye-btn" type="button" title="Show or hide key" aria-label="Show or hide API key">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
            </button>
          </div>
        </div>

        <div class="row-between">
          <label id="rememberLabel" class="toggle-label" for="rememberToggle">Remember on this device</label>
          <label class="switch">
            <input id="rememberToggle" type="checkbox" checked />
            <span class="slider"></span>
          </label>
        </div>

        <button id="verifySaveBtn" class="verify-btn" type="button">Verify and save</button>
        <div id="keyFeedback" class="key-feedback">Your key stays strictly inside this browser.</div>
      </section>

      <!-- Session Configuration -->
      <section class="card">
        <div class="card-head">
          <span id="sessionHeading" class="section-title">Session Configuration</span>
        </div>

        <div class="field">
          <label class="label" for="videoLengthInput">
            <span id="videoLengthLabel">Video Length (MM:SS or HH:MM:SS)</span>
            <span id="detectedHint" class="label-hint">Optional</span>
          </label>
          <input
            id="videoLengthInput"
            class="text-input"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            spellcheck="false"
            placeholder="e.g., 19:59 or 03:02:48"
          />
        </div>

        <div class="field">
          <span id="notesLangLabel" class="label">Transcript Language</span>
          <div class="seg-toggle" role="group" aria-label="Transcript Language">
            <button id="langHinglishBtn" class="seg-btn active" type="button">Hinglish</button>
            <button id="langEnglishBtn" class="seg-btn" type="button">English</button>
          </div>
        </div>

        <div id="speedBanner" class="speed-callout">
          Recommended: 1.5x. You can use up to 2x for clear speakers; use 1x to 1.25x for fast speech, code or technical terms.
        </div>
      </section>

      <!-- Pending Parts Retry Card (D4/D6) -->
      <section id="pendingCard" class="pending-card hidden">
        <div class="card-head" style="margin-bottom: 4px;">
          <span id="pendingTitle" class="pending-title">Pending parts</span>
          <span id="pendingCount" class="pending-count"></span>
        </div>
        <ul id="pendingList" class="pending-list"></ul>
        <div id="pendingErrorMsg" class="pending-msg hidden"></div>
        <button id="retryPendingBtn" class="btn-retry" type="button">Retry now</button>
        <div id="pendingFeedback" class="pending-feedback hidden"></div>
      </section>

      <!-- Continue Previous Session Card (D5) -->
      <section id="continueCard" class="continue-card hidden">
        <div class="card-head" style="margin-bottom: 6px;">
          <span id="continueTitle" class="section-title">Continue previous class</span>
        </div>
        <div id="continueHint" class="continue-hint"></div>
        <div class="continue-actions">
          <button id="continueBtn" class="btn-continue" type="button">Continue from 00:00:00</button>
          <button id="continueCancelBtn" class="btn-continue-cancel hidden" type="button">Cancel</button>
        </div>
      </section>

      <!-- Live Status & Timer -->
      <section class="card timer-panel">
        <div id="sessionStateBadge" class="session-state" aria-live="polite">
          <span class="state-dot" aria-hidden="true"></span>
          <span id="sessionStateText">Idle</span>
        </div>
        <div id="timerDisplay" class="timer">00:00:00</div>
        <div id="statusText" class="status-text">Ready to record active class tab.</div>
        <div id="incompleteNotice" class="incomplete-note hidden"></div>
      </section>

      <div id="idleActions" class="actions single">
        <button id="startBtn" class="btn btn-primary" type="button">Start Recording</button>
      </div>

      <div id="activeActions" class="actions hidden">
        <button id="pauseResumeBtn" class="btn btn-secondary" type="button">Pause</button>
        <button id="stopBtn" class="btn btn-primary" type="button">Stop & Save</button>
      </div>

      <div id="errorBox" class="error-box hidden" role="alert"></div>
    </div>

    <script src="popup.js"></script>
  </body>
</html>
`;

export const POPUP_JS = `const UI_COPY = {
  en: {
    lastNotes: 'Last Notes',
    geminiHeading: 'Google Gemini',
    getApiKey: 'Get API key ↗',
    apiKeyLabel: 'Gemini API Key',
    apiKeyPlaceholder: 'AIza...',
    rememberLabel: 'Remember on this device',
    verifySave: 'Verify and save',
    verifying: 'Verifying...',
    keyDefaultHint: 'Your key stays strictly inside this browser.',
    keyReadyHint: 'Google Gemini key ready on this browser.',
    keySavedDevice: 'Verified & saved on this device.',
    keySavedSession: 'Verified for this browser session only.',
    keyMissing: 'Please paste your Google Gemini API key first.',
    keyInvalid: 'Invalid Google Gemini API key.',
    sessionHeading: 'Session Configuration',
    videoLengthLabel: 'Video Length (MM:SS or HH:MM:SS)',
    videoLengthPlaceholder: 'e.g., 19:59 or 03:02:48',
    invalidDuration: 'Enter video length as MM:SS, HH:MM:SS, or minutes (e.g., 19:59, 03:02:48, or 180).',
    optionalHint: 'Optional',
    detectedPrefix: 'Auto-detected',
    notesLangLabel: 'Transcript Language',
    speedBanner: 'Recommended: 1.5x. You can use up to 2x for clear speakers; use 1x to 1.25x for fast speech, code or technical terms.',
    statusReady: 'Ready to record active class tab.',
    statusStarting: 'Starting smart background capture...',
    statusCountdown: 'Recording starts in',
    statusWaiting: 'Waiting for video to play...',
    statusRecording: 'Recording lecture audio in background...',
    statusPaused: 'Paused - Video Stopped',
    statusPausedFrozen: 'Paused - Video froze / buffering',
    statusPausedSilent: 'Paused - No speech or break detected',
    statusPausedAd: 'Paused - Ad playing',
    statusPausedSkip: 'Paused - Break skipped (waiting for play)',
    statusForwarded: 'Skipped forward — continuing from new position.',
    stateIdle: 'Idle',
    stateRecording: 'Recording',
    statePaused: 'Paused',
    statusPausedRefresh: 'Paused - Page refreshed. Press play to continue.',
    statusRewound: 'Rewound — waiting to catch up to recorded point.',
    statusProcessing: 'Transcribing chunks & syncing to Saved Transcripts...',
    statusStopping: 'Finalizing verbatim transcript & syncing...',
    startBtn: 'Start Recording',
    cancelBtn: 'Cancel',
    pauseBtn: 'Pause',
    resumeBtn: 'Resume',
    stopBtn: 'Stop & Save',
    chunksSuffix: 'chunk(s) processed',
    pendingTitle: 'Pending parts',
    pendingCountSuffix: 'waiting',
    pendingPartPrefix: 'Part',
    pendingApiIssueMsg:
      'Your API key limit is reached or the provider has a problem. Try again after the limit resets or the provider recovers.',
    retryNowBtn: 'Retry now',
    retryingBtn: 'Retrying...',
    clearBtn: 'Clear',
    pendingAllDone: 'All pending parts transcribed and merged into your saved transcript.',
    pendingStillWaiting: 'Some parts are still waiting for the API. They stay saved locally.',
    continueTitle: 'Resume previous recording',
    continueFromPrefix: 'Continue from',
    continueHintIdle: 'Seek the video to that timestamp, click below, then press Start Recording.',
    continueHintArmed: 'Ready to append to the same transcript. Press Start Recording when ready.',
    continueCancelBtn: 'Cancel',
    incompleteSavedPrefix: 'Transcript saved up to',
    incompleteSavedMid: 'part(s) waiting for the API. Open the Notes popup later to finish.'
  },
  hi: {
    lastNotes: 'Pichle Notes',
    geminiHeading: 'Google Gemini',
    getApiKey: 'API key paayein ↗',
    apiKeyLabel: 'Gemini API Key',
    apiKeyPlaceholder: 'AIza... yahan paste karein',
    rememberLabel: 'Is device par yaad rakhein',
    verifySave: 'Verify aur save karein',
    verifying: 'Verify ho raha hai...',
    keyDefaultHint: 'Aapki key sirf aapke is browser mein safe rehti hai.',
    keyReadyHint: 'Google Gemini key is browser mein ready hai.',
    keySavedDevice: 'Verify hokar is device par save ho gayi.',
    keySavedSession: 'Sirf is browser session ke liye verify ho gayi.',
    keyMissing: 'Pehle apni Google Gemini API key paste karein.',
    keyInvalid: 'Google Gemini API key sahi nahi hai.',
    sessionHeading: 'Session Settings',
    videoLengthLabel: 'Video Length (MM:SS ya HH:MM:SS)',
    videoLengthPlaceholder: 'e.g., 19:59 or 03:02:48',
    invalidDuration: 'Video length MM:SS, HH:MM:SS, ya minutes mein daalein (jaise 19:59, 03:02:48, ya 180).',
    optionalHint: 'Optional',
    detectedPrefix: 'Auto-detected',
    notesLangLabel: 'Transcript Language',
    speedBanner: 'Recommended: 1.5x. Clear speakers ke liye 2x tak use kar sakte hain; fast speech, code ya technical terms ke liye 1x se 1.25x use karein.',
    statusReady: 'Active class tab record karne ke liye ready hai.',
    statusStarting: 'Background recording shuru ho rahi hai...',
    statusCountdown: 'Recording shuru ho rahi hai',
    statusWaiting: 'Video play hone ka intezaar hai...',
    statusRecording: 'Lecture audio background mein record ho rahi hai...',
    statusPaused: 'Paused - Video ruka hua hai',
    statusPausedFrozen: 'Paused - Video freeze / buffering',
    statusPausedSilent: 'Paused - Koi speech nahi mili (break)',
    statusPausedAd: 'Paused - Ad chal raha hai',
    statusPausedSkip: 'Paused - Break skip hua (play ka intezaar)',
    statusForwarded: 'Aage skip hua — nayi position se continue ho raha hai.',
    stateIdle: 'Idle',
    stateRecording: 'Recording',
    statePaused: 'Paused',
    statusPausedRefresh: 'Paused - Page refresh hua. Continue karne ke liye play karein.',
    statusRewound: 'Video peeche hua — record point tak catch up ka intezaar hai.',
    statusProcessing: 'Transcript chunks Saved Transcripts mein sync ho rahe hain...',
    statusStopping: 'Final verbatim transcript sync ho rahi hai...',
    startBtn: 'Recording Shuru Karein',
    cancelBtn: 'Cancel',
    pauseBtn: 'Pause',
    resumeBtn: 'Resume',
    stopBtn: 'Stop aur Save',
    chunksSuffix: 'chunk(s) process ho gaye',
    pendingTitle: 'Pending parts',
    pendingCountSuffix: 'waiting',
    pendingPartPrefix: 'Part',
    pendingApiIssueMsg:
      'Aapki API key limit poori ho gayi hai ya provider mein problem hai. Limit reset hone ya provider theek hone ke baad dobara try karein.',
    retryNowBtn: 'Retry now',
    retryingBtn: 'Retry ho raha hai...',
    clearBtn: 'Clear',
    pendingAllDone: 'Saare pending parts transcribe hokar usi transcript mein merge ho gaye.',
    pendingStillWaiting: 'Kuch parts abhi API ka intezaar kar rahe hain. Audio locally safe hai.',
    continueTitle: 'Pichli recording continue karein',
    continueFromPrefix: 'Continue from',
    continueHintIdle: 'Video ko is time par le jayein, neeche click karein, phir Start Recording dabayein.',
    continueHintArmed: 'Usi transcript mein aage jodne ke liye ready hai. Start Recording dabayein.',
    continueCancelBtn: 'Cancel',
    incompleteSavedPrefix: 'Transcript save hua hai',
    incompleteSavedMid: 'part(s) API ka intezaar kar rahe hain. Baad mein Notes popup kholkar poora karein.'
  }
};

const contentWrap = document.getElementById('contentWrap');
const uiLangEnBtn = document.getElementById('uiLangEnBtn');
const uiLangHiBtn = document.getElementById('uiLangHiBtn');
const openNotesBtn = document.getElementById('openNotesBtn');

const geminiHeading = document.getElementById('geminiHeading');
const getApiKeyLink = document.getElementById('getApiKeyLink');
const apiKeyLabel = document.getElementById('apiKeyLabel');
const apiKeyInput = document.getElementById('apiKeyInput');
const toggleEyeBtn = document.getElementById('toggleEyeBtn');
const rememberLabel = document.getElementById('rememberLabel');
const rememberToggle = document.getElementById('rememberToggle');
const verifySaveBtn = document.getElementById('verifySaveBtn');
const keyFeedback = document.getElementById('keyFeedback');

const sessionHeading = document.getElementById('sessionHeading');
const videoLengthLabel = document.getElementById('videoLengthLabel');
const videoLengthInput = document.getElementById('videoLengthInput');
const detectedHint = document.getElementById('detectedHint');
const notesLangLabel = document.getElementById('notesLangLabel');
const langHinglishBtn = document.getElementById('langHinglishBtn');
const langEnglishBtn = document.getElementById('langEnglishBtn');
const speedBanner = document.getElementById('speedBanner');

const pendingCard = document.getElementById('pendingCard');
const pendingTitle = document.getElementById('pendingTitle');
const pendingCount = document.getElementById('pendingCount');
const pendingList = document.getElementById('pendingList');
const pendingErrorMsg = document.getElementById('pendingErrorMsg');
const retryPendingBtn = document.getElementById('retryPendingBtn');
const pendingFeedback = document.getElementById('pendingFeedback');

const continueCard = document.getElementById('continueCard');
const continueTitle = document.getElementById('continueTitle');
const continueHint = document.getElementById('continueHint');
const continueBtn = document.getElementById('continueBtn');
const continueCancelBtn = document.getElementById('continueCancelBtn');

const timerDisplay = document.getElementById('timerDisplay');
const statusText = document.getElementById('statusText');
const incompleteNotice = document.getElementById('incompleteNotice');
const idleActions = document.getElementById('idleActions');
const activeActions = document.getElementById('activeActions');
const startBtn = document.getElementById('startBtn');
const pauseResumeBtn = document.getElementById('pauseResumeBtn');
const stopBtn = document.getElementById('stopBtn');
const errorBox = document.getElementById('errorBox');
const sessionStateBadge = document.getElementById('sessionStateBadge');
const sessionStateText = document.getElementById('sessionStateText');

let uiLang = 'en';
let selectedNotesLang = 'hinglish';
let currentState = null;
let timerInterval = null;
let detectedDurationLabel = null;
let keyFeedbackMode = 'default';
let pendingSessions = [];
let continueSession = null;
let armedContinueSession = null;
let retryInProgress = false;
let lastPendingFeedback = { text: '', isErr: false };

function t() {
  return UI_COPY[uiLang] || UI_COPY.en;
}

function formatDuration(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
}

function formatHMS(totalSeconds) {
  const sec = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
}

function formatVideoDuration(totalSeconds) {
  const sec = Math.max(1, Math.round(Number(totalSeconds) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
  }
  return [m, s].map((n) => String(n).padStart(2, '0')).join(':');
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

function getEffectiveElapsedMs(state) {
  if (!state) return 0;
  let total = Number(state.elapsedMs) || 0;
  if (state.isRecording && !state.isPaused && state.lastResumeAt) {
    total += Math.max(0, Date.now() - state.lastResumeAt);
  }
  return total;
}

function stopTimerLoop() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function startTimerLoop() {
  stopTimerLoop();
  const tick = () => {
    const ms =
      currentState && currentState.recordedUntil > 0
        ? currentState.recordedUntil * 1000
        : getEffectiveElapsedMs(currentState);
    timerDisplay.textContent = formatDuration(ms);
  };
  tick();
  timerInterval = setInterval(tick, 1000);
}

function showError(msg) {
  if (msg) {
    errorBox.textContent = msg;
    errorBox.classList.remove('hidden');
  } else {
    errorBox.textContent = '';
    errorBox.classList.add('hidden');
  }
}

function setKeyFeedback(msg, cssClass = '', mode = 'custom') {
  keyFeedbackMode = mode;
  keyFeedback.textContent = msg;
  keyFeedback.className = cssClass ? \`key-feedback \${cssClass}\` : 'key-feedback';
}

function applyUiLanguage(lang, animate = false) {
  uiLang = lang === 'hi' ? 'hi' : 'en';
  uiLangEnBtn.classList.toggle('active', uiLang === 'en');
  uiLangHiBtn.classList.toggle('active', uiLang === 'hi');

  const renderCopy = () => {
    const c = t();
    openNotesBtn.textContent = c.lastNotes;
    geminiHeading.textContent = c.geminiHeading;
    getApiKeyLink.textContent = c.getApiKey;
    apiKeyLabel.textContent = c.apiKeyLabel;
    apiKeyInput.placeholder = c.apiKeyPlaceholder;
    rememberLabel.textContent = c.rememberLabel;
    if (!verifySaveBtn.disabled) {
      verifySaveBtn.textContent = c.verifySave;
    }

    if (keyFeedbackMode === 'default') {
      keyFeedback.textContent = c.keyDefaultHint;
    } else if (keyFeedbackMode === 'ready') {
      keyFeedback.textContent = c.keyReadyHint;
    } else if (keyFeedbackMode === 'savedDevice') {
      keyFeedback.textContent = c.keySavedDevice;
    } else if (keyFeedbackMode === 'savedSession') {
      keyFeedback.textContent = c.keySavedSession;
    }

    sessionHeading.textContent = c.sessionHeading;
    videoLengthLabel.textContent = c.videoLengthLabel;
    videoLengthInput.placeholder = c.videoLengthPlaceholder;
    detectedHint.textContent = detectedDurationLabel
      ? \`\${c.detectedPrefix} (\${detectedDurationLabel})\`
      : c.optionalHint;
    notesLangLabel.textContent = c.notesLangLabel;
    speedBanner.textContent = c.speedBanner;

    startBtn.textContent = c.startBtn;
    stopBtn.textContent = c.stopBtn;
    renderPendingCard();
    renderContinueCard();
    if (currentState) {
      applyState(currentState);
    } else {
      statusText.textContent = c.statusReady;
      pauseResumeBtn.textContent = c.pauseBtn;
    }
  };

  if (animate) {
    contentWrap.classList.add('fading');
    setTimeout(() => {
      renderCopy();
      contentWrap.classList.remove('fading');
    }, 110);
  } else {
    renderCopy();
  }
}

function setNotesLangUI(lang) {
  selectedNotesLang = lang === 'english' ? 'english' : 'hinglish';
  langHinglishBtn.classList.toggle('active', selectedNotesLang === 'hinglish');
  langEnglishBtn.classList.toggle('active', selectedNotesLang === 'english');
}

function isRealPendingChunk(chunk, fallbackErrorKind) {
  if (!chunk) return false;
  if (chunk.noSpeech || chunk.status === 'completed (no speech)' || chunk.status === 'no_speech') {
    return false;
  }
  const kind = String((chunk && chunk.errorKind) || fallbackErrorKind || '').toLowerCase();
  if (kind) {
    return kind === 'quota' || kind === 'provider' || kind === 'auth' || kind === 'network';
  }
  const msg = String((chunk && chunk.error) || '').toLowerCase();
  if (!msg) return false;
  return /quota|rate limit|resource_exhausted|429|401|403|invalid api key|api_key_invalid|api key not valid|permission_denied|unauthenticated|500|502|503|504|overloaded|high demand|unavailable|failed to fetch|networkerror|network|offline|err_/.test(msg);
}

function getRealPendingItems() {
  const allItems = [];
  for (const sess of pendingSessions || []) {
    const chunks = Array.isArray(sess.pendingChunks) ? sess.pendingChunks : [];
    for (const ch of chunks) {
      if (!isRealPendingChunk(ch, sess.errorKind)) continue;
      allItems.push({
        sessionId: sess.sessionId || ch.sessionId || '',
        recordId: sess.recordId || ch.recordId || '',
        chunkIndex: ch.chunkIndex,
        errorKind: ch.errorKind || sess.errorKind || '',
        error: ch.error || sess.error || '',
        startSec: Number(ch.videoStartSec) || 0,
        endSec:
          Number(ch.videoEndSec) > Number(ch.videoStartSec)
            ? Number(ch.videoEndSec)
            : (Number(ch.videoStartSec) || 0) + (Number(ch.expectedDurationSec) || 900)
      });
    }
  }
  return allItems;
}

function isQuotaOrProviderError(errKind, errText) {
  if (errKind === 'quota' || errKind === 'auth' || errKind === 'provider') return true;
  const s = String(errText || '').toLowerCase();
  return /quota|rate limit|429|401|403|api key|500|502|503|504|overloaded|unavailable/.test(s);
}

function renderPendingCard() {
  const c = t();
  const activeRecording =
    currentState &&
    (currentState.isRecording ||
      currentState.status === 'countdown' ||
      currentState.status === 'waiting_for_play' ||
      currentState.status === 'processing');

  const allItems = getRealPendingItems();
  let hasApiIssue = false;
  for (const item of allItems) {
    if (isQuotaOrProviderError(item.errorKind, item.error)) hasApiIssue = true;
  }

  if (!allItems.length) {
    pendingCard.classList.add('hidden');
    return;
  }

  pendingCard.classList.remove('hidden');
  pendingTitle.textContent = c.pendingTitle;
  pendingCount.textContent = \`\${allItems.length} \${c.pendingCountSuffix}\`;
  pendingList.textContent = '';
  for (const item of allItems.slice(0, 6)) {
    const li = document.createElement('li');
    li.className = 'pending-item';

    const metaWrap = document.createElement('span');
    metaWrap.className = 'pending-item-meta';
    const labelSpan = document.createElement('span');
    labelSpan.textContent = \`\${c.pendingPartPrefix} \${Number(item.chunkIndex || 0) + 1}\`;
    const rangeSpan = document.createElement('span');
    rangeSpan.textContent = \`\${formatHMS(item.startSec)} - \${formatHMS(item.endSec)}\`;
    metaWrap.appendChild(labelSpan);
    metaWrap.appendChild(rangeSpan);

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn-clear-part';
    clearBtn.textContent = c.clearBtn;
    clearBtn.disabled = retryInProgress || Boolean(activeRecording);
    clearBtn.addEventListener('click', async () => {
      clearBtn.disabled = true;
      try {
        await chrome.runtime.sendMessage({
          type: 'CLEAR_PENDING_PART',
          sessionId: item.sessionId,
          recordId: item.recordId,
          chunkIndex: Number(item.chunkIndex)
        });
        await refreshState();
      } catch (_) {
        clearBtn.disabled = false;
      }
    });

    li.appendChild(metaWrap);
    li.appendChild(clearBtn);
    pendingList.appendChild(li);
  }

  if (hasApiIssue || (currentState && isQuotaOrProviderError(currentState.apiIssueErrorKind, ''))) {
    pendingErrorMsg.textContent = c.pendingApiIssueMsg;
    pendingErrorMsg.classList.remove('hidden');
  } else {
    pendingErrorMsg.textContent = '';
    pendingErrorMsg.classList.add('hidden');
  }

  retryPendingBtn.disabled = retryInProgress || Boolean(activeRecording);
  retryPendingBtn.textContent = retryInProgress ? c.retryingBtn : c.retryNowBtn;

  if (lastPendingFeedback.text) {
    pendingFeedback.textContent = lastPendingFeedback.text;
    pendingFeedback.className = lastPendingFeedback.isErr
      ? 'pending-feedback err'
      : 'pending-feedback';
    pendingFeedback.classList.remove('hidden');
  } else {
    pendingFeedback.classList.add('hidden');
  }
}

function renderContinueCard() {
  const c = t();
  const isBusy =
    currentState &&
    (currentState.isRecording ||
      currentState.status === 'countdown' ||
      currentState.status === 'waiting_for_play' ||
      currentState.status === 'processing');

  if (
    !continueSession ||
    isBusy ||
    !(Number(continueSession.pendingCount) > 0) ||
    !(Number(continueSession.continueFromSec) > 0)
  ) {
    continueCard.classList.add('hidden');
    return;
  }

  const armed =
    armedContinueSession && armedContinueSession.id === continueSession.id;
  const hms = formatHMS(continueSession.continueFromSec);

  continueCard.classList.remove('hidden');
  continueCard.classList.toggle('armed', Boolean(armed));
  continueTitle.textContent = c.continueTitle;
  continueHint.textContent = armed ? c.continueHintArmed : c.continueHintIdle;
  continueBtn.textContent = \`\${c.continueFromPrefix} \${hms}\`;
  continueBtn.classList.toggle('armed', Boolean(armed));
  continueCancelBtn.textContent = c.continueCancelBtn;
  continueCancelBtn.classList.toggle('hidden', !armed);
}

function applyState(state) {
  currentState = state;
  if (!state) return;
  const c = t();

  incompleteNotice.classList.add('hidden');
  incompleteNotice.textContent = '';

  if (state.status === 'countdown') {
    stopTimerLoop();
    idleActions.classList.add('hidden');
    activeActions.classList.remove('hidden');
    sessionStateBadge.className = 'session-state paused';
    sessionStateText.textContent = c.statePaused;
    timerDisplay.textContent = '00:00:00';
    statusText.textContent = \`\${c.statusCountdown} \${state.countdownSeconds || 3}...\`;
    pauseResumeBtn.textContent = c.pauseBtn;
    pauseResumeBtn.disabled = true;
    stopBtn.textContent = c.cancelBtn;
    stopBtn.disabled = false;
    showError('');
    renderPendingCard();
    renderContinueCard();
    return;
  }

  if (state.status === 'waiting_for_play') {
    stopTimerLoop();
    idleActions.classList.add('hidden');
    activeActions.classList.remove('hidden');
    sessionStateBadge.className = 'session-state paused';
    sessionStateText.textContent = c.statePaused;
    timerDisplay.textContent = formatDuration((state.recordedUntil || 0) * 1000);
    statusText.textContent = c.statusWaiting;
    pauseResumeBtn.textContent = c.pauseBtn;
    pauseResumeBtn.disabled = true;
    stopBtn.textContent = c.cancelBtn;
    stopBtn.disabled = false;
    showError('');
    renderPendingCard();
    renderContinueCard();
    return;
  }

  if (state.isRecording) {
    idleActions.classList.add('hidden');
    activeActions.classList.remove('hidden');
    stopBtn.textContent = c.stopBtn;
    startTimerLoop();

    if (state.isPaused) {
      sessionStateBadge.className = 'session-state paused';
      sessionStateText.textContent = c.statePaused;
      pauseResumeBtn.textContent = c.resumeBtn;
      if (state.pauseSource === 'rewound') {
        statusText.textContent = c.statusRewound;
        pauseResumeBtn.disabled = true;
      } else if (state.interruptedByRefresh || state.pauseSource === 'refresh') {
        statusText.textContent = c.statusPausedRefresh;
        pauseResumeBtn.disabled = false;
      } else if (state.pauseSource === 'frozen') {
        statusText.textContent = c.statusPausedFrozen;
        pauseResumeBtn.disabled = false;
      } else if (state.pauseSource === 'silent') {
        statusText.textContent = c.statusPausedSilent;
        pauseResumeBtn.disabled = false;
      } else if (state.pauseSource === 'ad') {
        statusText.textContent = c.statusPausedAd;
        pauseResumeBtn.disabled = false;
      } else if (state.pauseSource === 'skipped') {
        statusText.textContent = c.statusPausedSkip;
        pauseResumeBtn.disabled = false;
      } else {
        statusText.textContent = c.statusPaused;
        pauseResumeBtn.disabled = false;
      }
    } else {
      sessionStateBadge.className = 'session-state recording';
      sessionStateText.textContent = c.stateRecording;
      pauseResumeBtn.textContent = c.pauseBtn;
      pauseResumeBtn.disabled = false;
      statusText.textContent =
        state.chunksProcessed > 0
          ? \`\${state.chunksProcessed} \${c.chunksSuffix}\`
          : c.statusRecording;
    }
    stopBtn.disabled = false;
    showError('');
    renderPendingCard();
    renderContinueCard();
    return;
  }

  stopTimerLoop();
  idleActions.classList.remove('hidden');
  activeActions.classList.add('hidden');
  stopBtn.textContent = c.stopBtn;
  sessionStateBadge.className = 'session-state';
  sessionStateText.textContent = c.stateIdle;

  if (state.status === 'processing') {
    const ms = state.recordedUntil > 0 ? state.recordedUntil * 1000 : state.elapsedMs || 0;
    timerDisplay.textContent = formatDuration(ms);
    statusText.textContent = c.statusProcessing;
    startBtn.disabled = true;
    showError('');
    renderPendingCard();
    renderContinueCard();
    return;
  }

  timerDisplay.textContent = '00:00:00';
  statusText.textContent = c.statusReady;
  startBtn.disabled = false;

  const realPendingCount = getRealPendingItems().length;
  if (realPendingCount > 0) {
    const savedSec = Number(state.lastRecordedTime) || Number(state.recordedUntil) || 0;
    incompleteNotice.textContent = \`\${c.incompleteSavedPrefix} \${formatHMS(savedSec)}. \${realPendingCount} \${c.incompleteSavedMid}\`;
    incompleteNotice.classList.remove('hidden');
  }

  if (state.status === 'error' && state.error) {
    showError(state.error);
  } else {
    showError('');
  }
  renderPendingCard();
  renderContinueCard();
}

async function verifyGeminiKey(apiKey) {
  if (!apiKey) throw new Error(t().keyMissing);
  const res = await fetch(
    \`https://generativelanguage.googleapis.com/v1beta/models?key=\${encodeURIComponent(apiKey)}\`
  );
  if (!res.ok) throw new Error(t().keyInvalid);
}

async function detectActiveVideoDuration() {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs && tabs[0];
    if (!tab || typeof tab.id !== 'number') return;
    const url = tab.url || '';
    if (
      url.startsWith('chrome://') ||
      url.startsWith('chrome-extension://') ||
      url.startsWith('edge://') ||
      url.startsWith('about:')
    ) {
      return;
    }

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const videos = Array.from(document.querySelectorAll('video'));
        if (!videos.length) return null;
        const primary =
          videos.find((v) => !v.paused && isFinite(v.duration) && v.duration > 0) ||
          videos.find((v) => isFinite(v.duration) && v.duration > 0);
        if (!primary) return null;
        return Math.max(1, Math.round(primary.duration));
      }
    });

    const totalSec = results && results[0] && results[0].result;
    if (totalSec) {
      const formatted = formatVideoDuration(totalSec);
      detectedDurationLabel = formatted;
      videoLengthInput.value = formatted;
      detectedHint.textContent = \`\${t().detectedPrefix} (\${formatted})\`;
    }
  } catch (_) {}
}

async function refreshState() {
  const resp = await chrome.runtime.sendMessage({ type: 'GET_STATE' });
  if (resp && resp.ok) {
    pendingSessions = Array.isArray(resp.pendingSessions) ? resp.pendingSessions : [];
    continueSession = resp.continueSession || null;
    if (
      armedContinueSession &&
      (!continueSession || armedContinueSession.id !== continueSession.id)
    ) {
      armedContinueSession = null;
    }
    currentState = resp.state;
    applyState(currentState);
    if (resp.hasNotes) {
      openNotesBtn.classList.remove('hidden');
    }
  }
  return resp;
}

async function init() {
  const resp = await chrome.runtime.sendMessage({ type: 'GET_STATE' });
  if (resp && resp.ok) {
    const s = resp.settings || {};
    rememberToggle.checked = s.rememberOnDevice !== false;
    setNotesLangUI(s.notesLanguage || 'hinglish');
    pendingSessions = Array.isArray(resp.pendingSessions) ? resp.pendingSessions : [];
    continueSession = resp.continueSession || null;

    if (resp.apiKey) {
      apiKeyInput.value = resp.apiKey;
      setKeyFeedback(UI_COPY[s.uiLanguage || 'en'].keyReadyHint, 'ok', 'ready');
    } else {
      setKeyFeedback(UI_COPY[s.uiLanguage || 'en'].keyDefaultHint, '', 'default');
    }

    currentState = resp.state;
    applyUiLanguage(s.uiLanguage || 'en', false);

    if (resp.hasNotes) {
      openNotesBtn.classList.remove('hidden');
    }
  } else {
    applyUiLanguage('en', false);
  }

  detectActiveVideoDuration();
}

uiLangEnBtn.addEventListener('click', () => {
  if (uiLang === 'en') return;
  applyUiLanguage('en', true);
  chrome.runtime.sendMessage({ type: 'SAVE_PREFS', uiLanguage: 'en' });
});

uiLangHiBtn.addEventListener('click', () => {
  if (uiLang === 'hi') return;
  applyUiLanguage('hi', true);
  chrome.runtime.sendMessage({ type: 'SAVE_PREFS', uiLanguage: 'hi' });
});

toggleEyeBtn.addEventListener('click', () => {
  apiKeyInput.type = apiKeyInput.type === 'password' ? 'text' : 'password';
});

verifySaveBtn.addEventListener('click', async () => {
  const c = t();
  const apiKey = apiKeyInput.value.trim();
  const rememberOnDevice = rememberToggle.checked;

  if (!apiKey) {
    setKeyFeedback(c.keyMissing, 'err', 'custom');
    return;
  }

  verifySaveBtn.disabled = true;
  verifySaveBtn.textContent = c.verifying;

  try {
    await verifyGeminiKey(apiKey);
    await chrome.runtime.sendMessage({
      type: 'SAVE_GEMINI_CONFIG',
      apiKey,
      rememberOnDevice
    });
    setKeyFeedback(
      rememberOnDevice ? c.keySavedDevice : c.keySavedSession,
      'ok',
      rememberOnDevice ? 'savedDevice' : 'savedSession'
    );
    showError('');
  } catch (err) {
    setKeyFeedback(
      err && err.message ? err.message : c.keyInvalid,
      'err',
      'custom'
    );
  } finally {
    verifySaveBtn.disabled = false;
    verifySaveBtn.textContent = t().verifySave;
  }
});

langHinglishBtn.addEventListener('click', () => {
  setNotesLangUI('hinglish');
  chrome.runtime.sendMessage({ type: 'SAVE_PREFS', notesLanguage: 'hinglish' });
});

langEnglishBtn.addEventListener('click', () => {
  setNotesLangUI('english');
  chrome.runtime.sendMessage({ type: 'SAVE_PREFS', notesLanguage: 'english' });
});

retryPendingBtn.addEventListener('click', async () => {
  if (retryInProgress || !pendingSessions.length) return;
  const target = pendingSessions[0];
  retryInProgress = true;
  lastPendingFeedback = { text: '', isErr: false };
  renderPendingCard();

  try {
    const resp = await chrome.runtime.sendMessage({
      type: 'RETRY_PENDING_PARTS',
      sessionId: target.sessionId || ''
    });
    await refreshState();
    const c = t();
    if (resp && resp.ok) {
      if (!getRealPendingItems().length) {
        lastPendingFeedback = { text: c.pendingAllDone, isErr: false };
      } else {
        lastPendingFeedback = {
          text: isQuotaOrProviderError(resp.errorKind, resp.error)
            ? c.pendingApiIssueMsg
            : c.pendingStillWaiting,
          isErr: true
        };
      }
    } else {
      lastPendingFeedback = {
        text: isQuotaOrProviderError(resp && resp.errorKind, resp && resp.error)
          ? c.pendingApiIssueMsg
          : (resp && resp.error) || c.pendingStillWaiting,
        isErr: true
      };
    }
  } catch (err) {
    lastPendingFeedback = {
      text: (err && err.message) || t().pendingStillWaiting,
      isErr: true
    };
  } finally {
    retryInProgress = false;
    renderPendingCard();
  }
});

continueBtn.addEventListener('click', () => {
  if (!continueSession) return;
  if (armedContinueSession && armedContinueSession.id === continueSession.id) {
    armedContinueSession = null;
  } else {
    armedContinueSession = continueSession;
  }
  renderContinueCard();
});

continueCancelBtn.addEventListener('click', () => {
  armedContinueSession = null;
  renderContinueCard();
});

startBtn.addEventListener('click', async () => {
  showError('');

  const rawDuration = videoLengthInput.value.trim();
  const parsedDurationSec = parseDurationToSeconds(rawDuration);
  if (Number.isNaN(parsedDurationSec)) {
    showError(t().invalidDuration);
    videoLengthInput.focus();
    return;
  }

  startBtn.disabled = true;
  statusText.textContent = t().statusStarting;

  const payload = {
    type: 'START_RECORDING',
    videoLengthInput: rawDuration,
    targetDurationSec: parsedDurationSec,
    notesLanguage: selectedNotesLang,
    uiLanguage: uiLang
  };
  if (armedContinueSession) {
    payload.continueRecordId = armedContinueSession.id;
    payload.continueSessionId = armedContinueSession.sessionId || '';
    payload.continueFromSec = armedContinueSession.continueFromSec || 0;
  }

  const resp = await chrome.runtime.sendMessage(payload);

  if (resp && resp.ok) {
    armedContinueSession = null;
    applyState(resp.state);
  } else {
    startBtn.disabled = false;
    statusText.textContent = t().statusReady;
    showError((resp && resp.error) || 'Could not start recording.');
  }
});

pauseResumeBtn.addEventListener('click', async () => {
  if (!currentState || !currentState.isRecording) return;
  const type = currentState.isPaused ? 'RESUME_RECORDING' : 'PAUSE_RECORDING';
  const payload = currentState.isPaused ? { type, showWidget: true } : { type };
  const resp = await chrome.runtime.sendMessage(payload);
  if (resp && resp.ok) {
    applyState(resp.state);
  }
});

stopBtn.addEventListener('click', async () => {
  showError('');
  stopBtn.disabled = true;
  pauseResumeBtn.disabled = true;
  statusText.textContent = t().statusStopping;

  const resp = await chrome.runtime.sendMessage({ type: 'STOP_RECORDING' });
  if (resp && resp.ok) {
    applyState(resp.state);
    refreshState();
  } else {
    showError((resp && resp.error) || 'Could not stop recording.');
  }
});

openNotesBtn.addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('notes.html') });
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') return;
  if (changes.recordingState && changes.recordingState.newValue) {
    applyState(changes.recordingState.newValue);
  }
  if (changes.latestNotes && changes.latestNotes.newValue) {
    openNotesBtn.classList.remove('hidden');
  }
  if (changes.pendingPartsMap || changes.notesHistory) {
    refreshState();
  }
});

init();
`;

export const NOTES_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Notes — Verbatim Transcript Viewer</title>
    <style>
      * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }

      body {
        background-color: #0b0b0b;
        color: #ffffff;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        min-height: 100vh;
        -webkit-font-smoothing: antialiased;
        line-height: 1.7;
      }

      .topbar {
        position: sticky;
        top: 0;
        z-index: 20;
        background-color: rgba(11, 11, 11, 0.92);
        backdrop-filter: blur(10px);
        border-bottom: 1px solid #262626;
      }

      .topbar-inner {
        width: 100%;
        padding: 14px 36px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        flex-wrap: wrap;
      }

      .brand-group {
        display: flex;
        align-items: center;
        gap: 14px;
      }

      .brand {
        font-size: 18px;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: #ffffff;
      }

      .history-select {
        background-color: #141414;
        border: 1px solid #262626;
        color: #d4d4d8;
        font-size: 13px;
        padding: 7px 11px;
        border-radius: 7px;
        max-width: 300px;
        outline: none;
      }

      .controls {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }

      .action-btn {
        background-color: #141414;
        border: 1px solid #2e2e2e;
        color: #ffffff;
        font-size: 13px;
        font-weight: 500;
        padding: 8px 15px;
        border-radius: 8px;
        cursor: pointer;
        transition: background-color 180ms ease, border-color 180ms ease;
        white-space: nowrap;
      }

      .action-btn:hover {
        background-color: #1f1f1f;
        border-color: #3f3f46;
      }

      .action-btn.primary {
        background-color: #ffffff;
        border-color: #ffffff;
        color: #0b0b0b;
        font-weight: 600;
      }

      .action-btn.primary:hover {
        background-color: #e4e4e7;
        border-color: #e4e4e7;
      }

      .container {
        max-width: 980px;
        margin: 0 auto;
        padding: 36px 24px 80px;
      }

      .note-header {
        margin-bottom: 20px;
        padding-bottom: 20px;
        border-bottom: 1px solid #262626;
      }

      .note-title {
        font-size: 28px;
        font-weight: 700;
        letter-spacing: -0.025em;
        line-height: 1.25;
        color: #ffffff;
        margin-bottom: 8px;
      }

      .note-meta {
        font-size: 13px;
        color: #a1a1aa;
      }

      .search-bar {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 20px;
      }

      .search-input {
        flex: 1;
        background-color: #141414;
        border: 1px solid #262626;
        border-radius: 8px;
        padding: 10px 14px;
        color: #ffffff;
        font-size: 14px;
        outline: none;
      }

      .search-input:focus {
        border-color: #52525b;
      }

      .match-count {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 12px;
        color: #a1a1aa;
        white-space: nowrap;
      }

      .transcript-list {
        background-color: #141414;
        border: 1px solid #262626;
        border-radius: 12px;
        overflow: hidden;
      }

      .transcript-block {
        padding: 18px 22px;
        border-bottom: 1px solid #222222;
      }

      .transcript-block:last-child {
        border-bottom: none;
      }

      .block-head {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 6px;
      }

      .ts-badge {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 12px;
        font-weight: 600;
        color: #ffffff;
        background-color: #0b0b0b;
        border: 1px solid #2e2e2e;
        border-radius: 5px;
        padding: 2px 7px;
      }

      .speaker-label {
        font-size: 12px;
        font-weight: 600;
        color: #d4d4d8;
      }

      .block-text {
        color: #e4e4e7;
        font-size: 15px;
        white-space: pre-line;
      }

      mark {
        background-color: #ffffff;
        color: #0b0b0b;
        padding: 0 2px;
        border-radius: 3px;
      }

      .empty-state {
        background-color: #141414;
        border: 1px solid #262626;
        border-radius: 12px;
        padding: 48px 32px;
        text-align: center;
      }
      .empty-state h2 { font-size: 20px; margin-bottom: 8px; }
      .empty-state p { font-size: 14px; color: #a1a1aa; }
      .hidden { display: none !important; }

      @media (max-width: 640px) {
        .topbar-inner { padding: 14px 18px; }
        .note-title { font-size: 22px; }
      }
    </style>
  </head>
  <body>
    <header class="topbar">
      <div class="topbar-inner">
        <div class="brand-group">
          <div class="brand">Notes</div>
          <select id="historySelect" class="history-select hidden" aria-label="Select recorded lecture"></select>
        </div>
        <div class="controls">
          <button id="copyBtn" class="action-btn primary" type="button">Copy Full Transcript</button>
          <button id="downloadBtn" class="action-btn" type="button">Download Transcript (.txt)</button>
        </div>
      </div>
    </header>

    <main class="container">
      <div id="noteContainer" class="hidden">
        <div class="note-header">
          <h1 id="noteTitle" class="note-title"></h1>
          <div id="noteMeta" class="note-meta"></div>
        </div>
        <div class="search-bar">
          <input
            id="searchInput"
            class="search-input"
            type="text"
            placeholder="Search verbatim transcript..."
            aria-label="Search verbatim transcript"
          />
          <span id="matchCount" class="match-count hidden"></span>
        </div>
        <div id="transcriptList" class="transcript-list"></div>
      </div>

      <section id="emptyState" class="empty-state hidden">
        <h2>No saved transcripts yet</h2>
        <p>Click the Notes extension icon on any online class tab to record your first lecture and generate a full verbatim transcript.</p>
      </section>
    </main>

    <script src="notes.js"></script>
  </body>
</html>
`;

export const NOTES_JS = `const historySelect = document.getElementById('historySelect');
const copyBtn = document.getElementById('copyBtn');
const downloadBtn = document.getElementById('downloadBtn');
const noteContainer = document.getElementById('noteContainer');
const emptyState = document.getElementById('emptyState');
const noteTitle = document.getElementById('noteTitle');
const noteMeta = document.getElementById('noteMeta');
const searchInput = document.getElementById('searchInput');
const matchCount = document.getElementById('matchCount');
const transcriptList = document.getElementById('transcriptList');

let allNotes = [];
let activeNote = null;

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getFullTranscript(note) {
  if (!note) return '';
  if (typeof note.transcript === 'string' && note.transcript.trim()) {
    return note.transcript.trim();
  }
  return (note.hinglish || note.english || '').trim();
}

function parseBlocks(rawText) {
  const lines = String(rawText || '').replace(/\\r\\n/g, '\\n').split('\\n');
  const blocks = [];
  const tsRegex = /^\\[(\\d{1,2}:\\d{2}(?::\\d{2})?)\\]\\s*(.*)$/;
  let current = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const m = line.match(tsRegex);
    if (m) {
      if (current && current.text.trim()) blocks.push(current);
      let rest = m[2].trim();
      let speaker = 'Instructor';
      const sm = rest.match(/^([A-Za-z][A-Za-z0-9\\s._-]{1,28}):\\s+(.*)$/);
      if (sm) {
        speaker = sm[1].trim();
        rest = sm[2].trim();
      }
      current = { timestamp: m[1], speaker, text: rest };
    } else if (current) {
      current.text = current.text ? \`\${current.text}\\n\${line}\` : line;
    } else {
      current = { timestamp: '00:00', speaker: 'Instructor', text: line };
    }
  }
  if (current && current.text.trim()) blocks.push(current);
  return blocks;
}

function highlightHtml(text, query) {
  const escapedText = escapeHtml(text);
  const q = (query || '').trim();
  if (!q) return escapedText;
  const safeQ = escapeHtml(q).replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&');
  return escapedText.replace(new RegExp(\`(\${safeQ})\`, 'gi'), '<mark>$1</mark>');
}

function formatDurationLabel(seconds) {
  const s = Math.max(0, Number(seconds) || 0);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return \`\${hrs}h \${mins}m\`;
  if (mins > 0) return \`\${mins}m \${secs}s\`;
  return \`\${secs}s\`;
}

function renderActiveNote() {
  if (!activeNote) {
    noteContainer.classList.add('hidden');
    emptyState.classList.remove('hidden');
    return;
  }

  emptyState.classList.add('hidden');
  noteContainer.classList.remove('hidden');

  const rawTranscript = getFullTranscript(activeNote);
  const wordCount = rawTranscript
    ? rawTranscript.replace(/\\[\\d{1,2}:\\d{2}(?::\\d{2})?\\]/g, ' ').trim().split(/\\s+/).length
    : 0;

  noteTitle.textContent = activeNote.title || activeNote.tabTitle || 'Verbatim Transcript';

  const dateText = activeNote.createdAt
    ? new Date(activeNote.createdAt).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short'
      })
    : '';
  const durationText = activeNote.durationSeconds
    ? formatDurationLabel(activeNote.durationSeconds)
    : '';
  const langLabel = activeNote.language === 'english' ? 'English' : 'Hinglish';

  noteMeta.textContent = [
    dateText,
    durationText,
    \`\${wordCount.toLocaleString()} words\`,
    activeNote.provider || 'Gemini 2.5 Flash',
    langLabel
  ]
    .filter(Boolean)
    .join(' · ');

  const q = searchInput.value.trim().toLowerCase();
  const blocks = parseBlocks(rawTranscript);
  const filtered = q
    ? blocks.filter(
        (b) =>
          b.text.toLowerCase().includes(q) ||
          b.speaker.toLowerCase().includes(q) ||
          b.timestamp.toLowerCase().includes(q)
      )
    : blocks;

  if (q) {
    matchCount.textContent = \`\${filtered.length} match\${filtered.length === 1 ? '' : 'es'}\`;
    matchCount.classList.remove('hidden');
  } else {
    matchCount.classList.add('hidden');
  }

  if (!filtered.length) {
    transcriptList.innerHTML =
      '<div class="transcript-block"><p class="block-text" style="color:#a1a1aa">No matching transcript lines found.</p></div>';
    return;
  }

  transcriptList.innerHTML = filtered
    .map(
      (b) => \`<div class="transcript-block">
        <div class="block-head">
          <span class="ts-badge">[\${escapeHtml(b.timestamp)}]</span>
          <span class="speaker-label">\${escapeHtml(b.speaker)}</span>
        </div>
        <p class="block-text">\${highlightHtml(b.text, searchInput.value)}</p>
      </div>\`
    )
    .join('');
}

searchInput.addEventListener('input', () => renderActiveNote());

copyBtn.addEventListener('click', async () => {
  const text = getFullTranscript(activeNote);
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    copyBtn.textContent = 'Copied for HinglishTube';
    setTimeout(() => {
      copyBtn.textContent = 'Copy Full Transcript';
    }, 2000);
  } catch (_) {
    copyBtn.textContent = 'Copy failed';
    setTimeout(() => {
      copyBtn.textContent = 'Copy Full Transcript';
    }, 1800);
  }
});

downloadBtn.addEventListener('click', () => {
  const text = getFullTranscript(activeNote);
  if (!text) return;
  const slug =
    (activeNote.title || 'lecture-transcript')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50) || 'lecture-transcript';
  const filename = \`\${slug}-transcript.txt\`;
  const fullContent = \`\${activeNote.title || 'Lecture Transcript'}\\n------------------------------------------------------------\\n\\n\${text}\\n\`;
  const blob = new Blob([fullContent], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

historySelect.addEventListener('change', () => {
  const selected = allNotes.find((n) => n.id === historySelect.value);
  if (selected) {
    activeNote = selected;
    renderActiveNote();
  }
});

async function init() {
  const stored = await chrome.storage.local.get(['latestNotes', 'notesHistory']);
  const history = Array.isArray(stored.notesHistory) ? stored.notesHistory : [];
  if (history.length > 0) {
    allNotes = history;
    activeNote = history[0];
  } else if (stored.latestNotes) {
    allNotes = [stored.latestNotes];
    activeNote = stored.latestNotes;
  }

  if (allNotes.length > 1) {
    historySelect.innerHTML = '';
    for (const item of allNotes) {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = item.title || item.tabTitle || 'Untitled Lecture';
      historySelect.appendChild(opt);
    }
    historySelect.classList.remove('hidden');
  }

  renderActiveNote();
}

init();
`;
