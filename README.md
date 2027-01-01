<div align="center">

# Notes

**Record any online class tab in the background and get a complete, timestamped transcript.**

[Live Website](https://notes-chrome-extension.vercel.app/) · [HinglishTube](https://hinglishtube.vercel.app/) · [Report an Issue](https://github.com/siddharth2580/notes-chrome-extension/issues)

![Chrome](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)
![Gemini](https://img.shields.io/badge/Powered%20by-Google%20Gemini-8E75B2)
![Storage](https://img.shields.io/badge/Storage-Local--first-111111)
![License](https://img.shields.io/badge/License-All%20rights%20reserved-lightgrey)

A product of **Siddharth Productions**

[Overview](#overview) · [Features](#features) · [Smart Recording Engine](#smart-recording-engine) · [How It Works](#how-it-works) · [Installation](#installation) · [Usage](#usage) · [API Limits](#handling-api-limits) · [Privacy](#privacy) · [Limitations](#limitations) · [Connect](#connect)

</div>

---

## Overview

Notes is a Chrome extension (Manifest V3) with a website for reading your saved transcripts. It captures the audio of a class tab, transcribes it with Google Gemini using **your own API key**, and stores the transcript in your browser.

It is built for online courses and LMS platforms that do not provide transcripts.

> **Notes creates transcripts only.** To turn a transcript into structured study notes, paste it into [HinglishTube](https://hinglishtube.vercel.app/) (Long video mode).

## Features

| Feature | Description |
|---|---|
| **Background recording** | Keeps recording while the tab is muted or you work in other tabs |
| **Video-synced start** | 3-second countdown; recording follows the video |
| **Smart pause and resume** | Pauses for video pause, freeze, ads and silence; resumes automatically |
| **Skip Break** | Jump ahead during a break without stopping the session |
| **Refresh recovery** | After a page refresh, the bar shows where it stopped and continues in the same transcript |
| **Auto-stop** | Stops when the video ends or the set duration is reached |
| **Long lecture support** | 15-minute chunks, progress saved after every chunk |
| **Video-time timestamps** | Timestamps follow the video timeline, even at 1.5x speed |
| **Transcript language** | Hinglish (as spoken) or English (AI translation) |
| **Class title and rename** | Saves the lesson title with each transcript; rename anytime |
| **Saved Transcripts** | Searchable reader, copy full transcript, optional .txt download |
| **No automatic downloads** | Nothing goes to your Downloads folder unless you choose |
| **Bilingual UI** | EN / HI toggle in the website and extension popup |

## Smart Recording Engine

Notes keeps one continuous transcript per session and does not stop by itself during a class.

| Situation | What Notes does |
|---|---|
| Video paused, frozen or ad playing | Pauses recording; resumes when playback continues |
| Teacher silent for 20 seconds | Pauses; resumes when speech returns. A rolling 5-second buffer keeps the first words from being cut |
| Skip Break | Click it, move the video forward; recording resumes from the new position |
| Rewind | Already recorded parts are not recorded twice |
| Page refresh | The bar returns with the last recorded time. Move the video to that time (or 5-10 seconds before) and press play |
| Video ends | Stops automatically and saves the transcript |

Gaps are marked in the transcript with time range and reason:

```text
[01:30:05] [NOT RECORDED 01:30:05 - 01:46:00: no speech / break]
```

## How It Works

1. The extension captures tab audio with Chrome's `tabCapture` API and records it in an offscreen document.
2. A content script follows the page's `<video>` element and shows a floating control bar.
3. Audio is split into 15-minute chunks and sent one at a time to the Gemini API with your key (retry and model fallback on 429/503).
4. The merged transcript is synced to Saved Transcripts, stored in your browser.

## Installation

1. Download `Notes-Extension.zip` from the [website](https://notes-chrome-extension.vercel.app/).
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Drag and drop the `.zip` onto the page.
4. Refresh your class tab, open the Notes icon, paste your Gemini API key and click **Verify and save**.

> After installing or updating the extension, always refresh (F5) the class tab before recording.

## Usage

1. Open your class video and set the speed: 1.5x recommended, up to 2x for clear speakers, 1x to 1.25x for fast speech, code or technical terms.
2. Check the auto-detected video length, choose the transcript language and click **Start Recording**.
3. Keep the class tab open and your computer awake.
4. When the video ends, the transcript appears in **Saved Transcripts**.
5. Click **Copy Full Transcript**, or **Copy & Open HinglishTube** to generate notes.

## Handling API Limits

Recording does not depend on Gemini being available.

- Finished audio chunks are stored on your device before being sent.
- If a chunk fails (quota, provider error), it becomes a **Pending part** and is retried automatically while recording continues.
- Use **Retry now** in the popup after your limit resets.
- **Continue from** appends a new recording to the same transcript.
- A transcript is **Incomplete** only while real pending parts exist.

## Privacy

- **Local-first:** your API key and saved transcripts stay in your browser (`chrome.storage.local`, localStorage, IndexedDB).
- Audio goes directly from your browser to Google's Gemini API using your own key. It never passes through a Siddharth Productions server.
- Audio of parts that could not be transcribed is kept temporarily on your device and deleted after transcription or when cleared.
- The class title and website host are saved only in your browser with the transcript.
- Google processes audio under its Gemini API terms, which can differ between free and paid plans.
- No accounts, analytics or tracking.

## Tech Stack

React · TypeScript · Vite · Tailwind CSS · JSZip · Chrome Extension (Manifest V3) · Google Gemini API · Vercel

## Limitations

- Chrome on desktop only. Mobile Chrome does not support extensions.
- Live streams are not supported.
- Some LMS players use DRM and may block audio capture. Test a few minutes first.
- Transcripts are AI-generated and not guaranteed to be perfect. Review names, technical terms, numbers and fast speech. Accuracy can drop at 2x.
- English mode is an AI translation and may differ from the exact spoken words.
- Keep the class tab open and the computer awake while recording.
- Your Gemini quotas and charges apply.

## Responsible Use

Use Notes only for personal study of content you are authorized to access. Do not share or resell recorded or transcribed course material.

## Development

```bash
npm install
npm run dev
```

Never commit API keys or `.env` files.

## Connect

[Website](https://siddharthproduction.vercel.app/) · [Instagram](https://www.instagram.com/thesiddharth.in/) · [Reddit](https://www.reddit.com/user/siddharthsharma01/) · [Threads](https://www.threads.com/@thesiddharth.in) · [X](https://x.com/siddharth_in)

## License

All rights reserved. © 2027 Siddharth Productions.
