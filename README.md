<div align="center">
  <img src="docs/screenshots/home.png" alt="Notes home page" width="900" />
</div>

<br />

<div align="center">

# Notes

**Record any online class tab in the background and get a complete, timestamped transcript.**

[Live Website](https://notes-chrome-extension.vercel.app/) · [HinglishTube](https://hinglishtube.vercel.app/) · [Report an Issue](https://github.com/siddharth2580/notes-chrome-extension/issues)

![Chrome](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)
![Gemini](https://img.shields.io/badge/Powered%20by-Google%20Gemini-8E75B2)
![Local First](https://img.shields.io/badge/Storage-Local--first-111111)
![License](https://img.shields.io/badge/License-All%20rights%20reserved-lightgrey)

A product of **Siddharth Productions**

</div>

<p align="center">
  <a href="#overview">Overview</a> · <a href="#features">Features</a> · <a href="#screenshots">Screenshots</a> · <a href="#smart-recording-engine">Smart Recording Engine</a> · <a href="#how-it-works">How It Works</a> · <a href="#installation">Installation</a> · <a href="#usage">Usage</a> · <a href="#handling-api-limits">Handling API Limits</a> · <a href="#privacy">Privacy</a> · <a href="#tech-stack">Tech Stack</a> · <a href="#limitations">Limitations</a> · <a href="#responsible-use">Responsible Use</a> · <a href="#development">Development</a> · <a href="#connect">Connect</a> · <a href="#license">License</a>
</p>

---

## Overview

Notes is a Chrome extension (Manifest V3) with a companion website. It captures the audio of a class tab, transcribes it with Google Gemini using **your own API key**, and saves the transcript in your browser.

It was built for online courses and LMS platforms that do not provide transcripts.

> Notes creates **transcripts only**. To turn a transcript into structured study notes, paste it into [HinglishTube](https://hinglishtube.vercel.app/) (Long video mode).

## Features

| Feature | Description |
|---|---|
| **Background recording** | Keeps recording while the tab is muted or you work in other tabs |
| **Video-synced start** | 3-second countdown; recording follows the video |
| **Smart pause and resume** | Pauses for video pause, freeze, ads and silence; resumes automatically |
| **Skip Break** | Jump ahead during a break without stopping the session |
| **Auto-stop** | Stops when the video ends or the set duration is reached |
| **Long lecture support** | 15-minute chunks, progress saved after every chunk |
| **Video-time timestamps** | Timestamps follow the video timeline, even at 1.5x speed |
| **Transcript language** | Hinglish (as spoken) or English (AI translation) |
| **Saved Transcripts** | Searchable reader, copy full transcript, optional .txt download |
| **No automatic downloads** | Nothing is saved to your Downloads folder unless you choose |
| **Bilingual UI** | EN / HI toggle in the website and extension popup |

## Screenshots

<table width="100%">
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="docs/screenshots/saved-transcripts.png" alt="Saved Transcripts reader" width="100%" />
      <br />
      <em>Saved Transcripts reader</em>
    </td>
    <td width="50%" valign="top" align="center">
      <img src="docs/screenshots/popup.png" alt="Notes extension popup" width="380" />
      <br />
      <em>Extension popup</em>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/floating-bar.png" alt="Notes floating bar on a class video" width="720" />
  <br />
  <em>Floating recording bar on a class video</em>
</p>

<table width="100%">
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="docs/screenshots/recording-details.png" alt="Recording details and timestamped transcript blocks" width="100%" />
      <br />
      <em>Recording details and timestamped transcript blocks</em>
    </td>
    <td width="50%" valign="top" align="center">
      <img src="docs/screenshots/install-guide.png" alt="Notes install guide" width="100%" />
      <br />
      <em>Install guide</em>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/hinglishtube-section.png" alt="HinglishTube section on the Notes website" width="900" />
  <br />
  <em>HinglishTube section on the Notes website</em>
</p>

## Smart Recording Engine

Notes keeps one continuous transcript per session and never stops by itself during a class.

- **Video paused, frozen or ad playing:** recording pauses and resumes when playback continues.
- **Teacher silent for 20 seconds** (questions, breaks): recording pauses; it resumes when speech returns. A rolling 5-second buffer keeps the first words after a break from being cut.
- **Skip Break:** click it, move the video forward, and recording resumes from the new position.
- **Rewind:** already recorded parts are not recorded twice; recording resumes when the video passes the last recorded point.
- **Gaps are marked** in the transcript with time range and reason:

```text
[01:30:05] [NOT RECORDED 01:30:05 - 01:46:00: no speech / break]
```

- Silent recordings with no speech are not saved as transcripts.

## How It Works

1. The extension captures tab audio with Chrome's `tabCapture` API and records it in an offscreen document.
2. A content script follows the page's `<video>` element (play, pause, seek, ended) and shows a floating control bar.
3. Audio is split into 15-minute chunks and sent one at a time to the Gemini API with your key (retry and model fallback on 429/503).
4. The merged transcript is synced to the website's Saved Transcripts, stored in your browser.

## Installation

1. Download `Notes-Extension.zip` from the [website](https://notes-chrome-extension.vercel.app/).
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Drag and drop the `.zip` onto the page.
4. Refresh your class tab, open the Notes icon, paste your Gemini API key and click **Verify and save**.

## Usage

1. Open your class video and set the playback speed (1.5x for clear speech; 1x or 1.25x for fast speakers or technical content).
2. Check the auto-detected video length, choose the transcript language, and click **Start Recording**.
3. Keep the class tab open and your computer awake (turn off sleep).
4. When the video ends, the transcript appears in **Saved Transcripts**.
5. Click **Copy Full Transcript**, or **Copy & Open HinglishTube** to generate notes.

## Handling API Limits

Recording does not depend on Gemini being available.

- Finished audio chunks are stored on your device before being sent.
- If a chunk fails (quota, provider error), it becomes a **Pending part** and is retried automatically; recording continues.
- Use **Retry now** in the popup after your limit resets.
- **Continue from** appends a new recording to the same transcript.
- A transcript is marked **Incomplete** only while real pending parts exist.

## Privacy

- **Local-first:** your API key and saved transcripts stay in your browser (`chrome.storage.local`, localStorage, IndexedDB).
- Audio is sent directly from your browser to Google's Gemini API using your own key. It never passes through a Siddharth Productions server.
- Audio of parts that could not be transcribed is kept temporarily on your device and deleted after transcription or when cleared.
- Google processes audio under its Gemini API terms, which can differ between free and paid plans.
- No accounts, analytics or tracking.

## Tech Stack

React · TypeScript · Vite · Tailwind CSS · JSZip · Chrome Extension (Manifest V3) · Google Gemini API · Hosted on Vercel

## Limitations

- Chrome on desktop only. Mobile Chrome does not support extensions.
- Live streams are not supported.
- Some LMS players use DRM and may block audio capture. Test a few minutes first.
- Transcripts are AI-generated and not guaranteed to be perfect. Review names, technical terms, numbers and fast speech.
- English mode is an AI translation and may differ from the exact spoken words.
- Keep the class tab open and the computer awake during recording.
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

All rights reserved. © 2026 Siddharth Productions.
