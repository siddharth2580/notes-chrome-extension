<div align="center">

# Notes

**Record any online class tab in the background and get a complete, timestamped transcript.**

[Live Website](https://notes-chrome-extension.vercel.app/) · [HinglishTube](https://hinglishtube.vercel.app/)

A product of Siddharth Productions.

</div>

---

## Overview

Notes is a Chrome extension (Manifest V3) with a website. It captures the audio of a class tab, transcribes it with Google Gemini using your own API key, and saves the transcript in your browser.

It was built for online courses and LMS platforms that do not provide transcripts.

Notes creates **transcripts only**. To turn a transcript into structured study notes, paste it into [HinglishTube](https://hinglishtube.vercel.app/) (Long video mode).

## Features

- **Background recording:** keeps recording while the tab is muted or you work in other tabs.
- **Video-synced recording:** starts with a 3-second countdown, pauses when the video pauses or buffers, and resumes when it plays.
- **Rewind and skip handling:** if you rewind, Notes waits and resumes automatically when the video passes the already-recorded point. If you skip ahead, you get 60 seconds to go back, otherwise recording stops and the transcript so far is saved.
- **Auto-stop:** stops when the video ends or the set duration is reached.
- **Long lecture support:** audio is processed in 15-minute chunks, with progress saved after every chunk, retry and model fallback on API errors (503/429).
- **Video-time timestamps:** timestamps follow the video's timeline, even at 1.5x speed.
- **Transcript language:** Hinglish (as spoken) or English (AI translation).
- **Saved Transcripts:** searchable reader in the website, copy full transcript, optional .txt download.
- **No automatic downloads.**
- **Bilingual UI:** EN | HI toggle in the website and extension popup.

## How it works

1. The extension captures tab audio with Chrome's `tabCapture` API and records it in an offscreen document.
2. A content script follows the page's `<video>` element (play, pause, seek, ended).
3. Audio is split into 15-minute chunks and sent, one at a time, to the Gemini API with your key.
4. The merged transcript is synced to the website's Saved Transcripts (stored in your browser).

## Installation

1. Download `Notes-Extension.zip` from the [website](https://notes-chrome-extension.vercel.app/).
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Drag and drop the `.zip` onto the page.
4. Refresh your class tab, open the Notes icon, paste your Gemini API key and click **Verify and save**.

## Usage

1. Open your class video and set the playback speed (1.5x recommended for clear speech; use 1x or 1.25x for fast speakers or technical content).
2. Check the auto-detected video length, choose the transcript language, and click **Start Recording**.
3. Keep the class tab open and your computer awake.
4. When the video ends, the transcript appears in **Saved Transcripts**.
5. Click **Copy Full Transcript**, or **Copy & Open HinglishTube** to generate notes.

## Privacy

- Local-first: your API key and saved transcripts stay in your browser (`chrome.storage.local`, localStorage, IndexedDB).
- Audio is sent directly from your browser to Google's Gemini API using your own key. It never passes through a Siddharth Productions server.
- Google processes audio under its Gemini API terms, which can differ between free and paid plans.
- No accounts, analytics or tracking.

## Tech stack

React, TypeScript, Vite, Tailwind CSS, JSZip, Chrome Extension (Manifest V3), Google Gemini API. Website hosted on Vercel.

## Limitations

- Works on Chrome for desktop only. Mobile Chrome does not support extensions.
- Live streams are not supported.
- Some LMS players use DRM and may block audio capture. Test a few minutes first.
- Transcripts are AI-generated and not guaranteed to be perfect. Review names, technical terms and fast speech.
- English mode is an AI translation and may differ from the exact spoken words.
- Keep the class tab open and the computer awake during recording.
- Gemini free-tier quotas apply to your own API key.

## Responsible use

Use Notes only for personal study of content you are authorized to access. Do not share or resell recorded or transcribed course material.

## Run locally

```bash
npm install
npm run dev
```

Never commit API keys or `.env` files.

## Connect

- Instagram: https://www.instagram.com/thesiddharth.in/
- Reddit: https://www.reddit.com/user/siddharthsharma01/
- Threads: https://www.threads.com/@thesiddharth.in
- X (Twitter): https://x.com/siddharth_in
- Website: https://siddharthproduction.vercel.app/

## License

All rights reserved. © 2026 Siddharth Productions.
