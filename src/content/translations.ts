export type Language = 'en' | 'hi';
export type PageView = 'home' | 'transcripts' | 'about' | 'terms' | 'privacy' | 'faq';

export interface InfoSection {
  heading: string;
  body: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface TranslationContent {
  nav: {
    home: string;
    savedTranscripts: string;
    features: string;
    hinglishTube: string;
    installGuide: string;
    about: string;
    faq: string;
  };
  hero: {
    heading: string;
    subtitle: string;
    downloadButton: string;
    downloadingButton: string;
    downloadedButton: string;
    metaLine: string;
    mobileExtensionNotice: string;
  };
  preview: {
    badgeLabel: string;
    tabLabel: string;
    recordingState: string;
    videoLengthLabel: string;
    videoLengthPlaceholder: string;
    videoLengthDetected: string;
    transcriptHeading: string;
    sampleLines: Array<{
      time: string;
      text: string;
    }>;
  };
  highlights: {
    sectionTitle: string;
    items: Array<{
      number: string;
      title: string;
      description: string;
    }>;
  };
  hinglishTube: {
    sectionTitle: string;
    description: string;
    howItWorksHeading: string;
    modes: Array<{
      label: string;
      detail: string;
    }>;
    lectureNote: string;
    steps: Array<{
      number: string;
      text: string;
    }>;
    ctaButton: string;
  };
  install: {
    sectionTitle: string;
    sectionSubtitle: string;
    copyPathLabel: string;
    copiedPathLabel: string;
    steps: Array<{
      number: string;
      title: string;
      showCopyUrl?: boolean;
      parts: Array<{
        text: string;
        kind?: 'bold' | 'code';
      }>;
    }>;
    noteLine1: Array<{
      text: string;
      highlight?: boolean;
    }>;
    noteLine2: Array<{
      text: string;
      highlight?: boolean;
    }>;
  };
  footer: {
    brandDescPrefix: string;
    brandDescHighlight: string;
    brandDescSuffix: string;
    exploreHeading: string;
    legalHeading: string;
    ourProductsHeading: string;
    ourProductsHinglishTubeDesc: string;
    connectHeading: string;
    links: {
      savedTranscripts: string;
      features: string;
      hinglishTube: string;
      installGuide: string;
      about: string;
      faq: string;
      terms: string;
      privacy: string;
    };
    copyright: string;
    feedbackPrompt: string;
  };
  transcripts: {
    title: string;
    subtitle: string;
    historyTitle: string;
    sessionsCountLabel: string;
    copyFullButton: string;
    copiedFullButton: string;
    copyAndOpenButton: string;
    copiedShortButton: string;
    downloadTxtButton: string;
    searchPlaceholder: string;
    clearSearch: string;
    matchesLabel: string;
    noMatchesText: string;
    readyForHinglishTube: string;
    wordsLabel: string;
    deleteLabel: string;
    confirmDeleteLabel: string;
    cancelLabel: string;
    renameTitleAria: string;
    saveTitleLabel: string;
    resetTitleLabel: string;
    untitledClassLabel: string;
    historySearchPlaceholder: string;
    emptyTitle: string;
    emptySubtitle: string;
    emptyDownloadCta: string;
    syncedBanner: string;
    backToListButton: string;
    mobileExtensionNotice: string;
    statusComplete: string;
    statusIncomplete: string;
    infoPanelTitle: string;
    recordedRangesLabel: string;
    notRecordedRangesLabel: string;
    noGapsLabel: string;
    pendingPartsLabel: string;
    closeInfoPanelAria: string;
    incompleteNoticePrefix: string;
    incompleteNoticeSuffix: string;
    completeNotice: string;
    incompleteCopyHint: string;
    gapReasons: {
      paused: string;
      frozen: string;
      silent: string;
      ad: string;
      skipped: string;
      rewound: string;
      'rewound-wait': string;
    };
    includeNotRecordedLabel: string;
  };
  pages: {
    backToHome: string;
    lastUpdated: string;
    about: {
      title: string;
      subtitle: string;
      sections: InfoSection[];
      companionNotePrefix: string;
      companionLinkLabel: string;
      companionNoteSuffix: string;
      shortLinkNote: string;
    };
    terms: {
      title: string;
      subtitle: string;
      sections: InfoSection[];
    };
    privacy: {
      title: string;
      subtitle: string;
      highlights: string[];
      sections: InfoSection[];
    };
    faq: {
      title: string;
      subtitle: string;
      mobileNotice: string;
      items: FaqItem[];
    };
  };
}

export const HINGLISH_TUBE_URL = 'https://hinglishtube.vercel.app/';

export const TRANSLATIONS: Record<Language, TranslationContent> = {
  en: {
    nav: {
      home: 'Home',
      savedTranscripts: 'Saved Transcripts',
      features: 'Features',
      hinglishTube: 'HinglishTube',
      installGuide: 'Install Guide',
      about: 'About',
      faq: 'FAQ',
    },
    hero: {
      heading:
        'Record any online class tab in the background and get a complete transcript.',
      subtitle:
        'Capture audio from a lecture tab, even while it is muted or you work in other tabs, and turn long classes into a searchable transcript. Then paste it into HinglishTube to generate notes.',
      downloadButton: 'Download Extension (.zip)',
      downloadingButton: 'Preparing Notes-Extension.zip...',
      downloadedButton: 'Downloaded Notes-Extension.zip',
      metaLine:
        'Chrome Extension · Uses your own Gemini API key · No automatic downloads · Recommended: 1.5x. You can use up to 2x for clear speakers; use 1x to 1.25x for fast speech, code or technical terms.',
      mobileExtensionNotice:
        'Notes works on Chrome for desktop (Windows, Mac, Linux). Chrome on phones and tablets does not support extensions. You can still read and copy saved transcripts here.',
    },
    preview: {
      badgeLabel: 'Sample preview',
      tabLabel: 'Sample lecture',
      recordingState: 'Recording in background · Tab muted',
      videoLengthLabel: 'Video Length (MM:SS or HH:MM:SS)',
      videoLengthPlaceholder: 'e.g., 19:59 or 03:02:48',
      videoLengthDetected: 'Auto-detected (03:02:48)',
      transcriptHeading: 'Sample transcript',
      sampleLines: [
        { time: '00:00', text: "Welcome to today's lecture." },
        { time: '00:12', text: "Let's start with the basics." },
        { time: '00:25', text: 'This concept is important for the exam.' },
      ],
    },
    highlights: {
      sectionTitle: 'Built for long online lectures',
      items: [
        {
          number: '01',
          title: 'Background Tab Recording',
          description:
            'Keeps recording while the tab is muted or you work in other tabs. Pauses for breaks, freezes and ads, and resumes automatically.',
        },
        {
          number: '02',
          title: 'Built for Long Lectures',
          description:
            'Audio is processed in 15-minute chunks, so long classes can be transcribed without hitting API limits. Progress is saved after every chunk.',
        },
        {
          number: '03',
          title: 'Local-First',
          description:
            'Your Gemini API key and saved transcripts stay in your own browser. Siddharth Productions never receives them.',
        },
      ],
    },
    hinglishTube: {
      sectionTitle: 'From transcript to notes with HinglishTube',
      description:
        'Notes gives you the complete transcript. To turn it into structured study notes in Hinglish or English, paste it into HinglishTube, another product from Siddharth Productions.',
      howItWorksHeading: 'How HinglishTube works',
      modes: [
        {
          label: 'Short YouTube video (paste link)',
          detail: 'Works only with a Google Gemini API key.',
        },
        {
          label: 'Long video or lecture (paste transcript)',
          detail:
            'Works with Google Gemini, OpenAI, Anthropic, OpenRouter and Groq, using your own API key.',
        },
      ],
      lectureNote:
        'For class lectures recorded with Notes, always use Long video mode and paste the transcript.',
      steps: [
        { number: '01', text: 'Record your class with Notes.' },
        { number: '02', text: 'Click Copy Full Transcript in Saved Transcripts.' },
        {
          number: '03',
          text: 'Open HinglishTube, choose Long video mode, paste the transcript and generate notes.',
        },
      ],
      ctaButton: 'Open HinglishTube',
    },
    install: {
      sectionTitle: 'Install in 3 simple steps',
      sectionSubtitle: 'No unzipping needed — drag, drop, and start recording.',
      copyPathLabel: 'Copy link',
      copiedPathLabel: 'Copied',
      steps: [
        {
          number: '1',
          title: 'Download the Extension',
          parts: [
            { text: 'Click ' },
            { text: 'Download Extension (.zip)', kind: 'bold' },
            { text: ' to save ' },
            { text: 'Notes-Extension.zip', kind: 'code' },
            { text: '.' },
          ],
        },
        {
          number: '2',
          title: 'Enable Developer Mode',
          showCopyUrl: true,
          parts: [
            { text: 'Open ' },
            { text: 'chrome://extensions', kind: 'code' },
            { text: ' in a new tab and turn ON ' },
            { text: 'Developer mode', kind: 'bold' },
            { text: ' (top right).' },
          ],
        },
        {
          number: '3',
          title: 'Drag & Drop to Install',
          parts: [
            { text: 'Simply ' },
            { text: 'Drag & Drop', kind: 'bold' },
            { text: ' the downloaded ' },
            { text: '.zip', kind: 'code' },
            { text: ' file directly onto the ' },
            { text: 'chrome://extensions', kind: 'code' },
            { text: ' page—no unzipping required!' },
          ],
        },
      ],
      noteLine1: [
        { text: 'After installing: refresh your class tab, pin the Notes icon, paste your Gemini API key and click ' },
        { text: 'Verify and save', highlight: true },
        { text: '.' },
      ],
      noteLine2: [
        { text: 'Works on Chrome for ' },
        { text: 'desktop', highlight: true },
        { text: ' only. Phones and tablets can open this site to read saved transcripts.' },
      ],
    },
    footer: {
      brandDescPrefix: 'Notes is a product of ',
      brandDescHighlight: 'Siddharth Productions',
      brandDescSuffix:
        '. Capture any online class tab in the background and get a complete transcript of long lectures.',
      exploreHeading: 'EXPLORE',
      legalHeading: 'LEGAL',
      ourProductsHeading: 'OUR PRODUCTS',
      ourProductsHinglishTubeDesc: 'Turn transcripts into study notes',
      connectHeading: 'CONNECT',
      links: {
        savedTranscripts: 'Saved Transcripts',
        features: 'Features',
        hinglishTube: 'HinglishTube',
        installGuide: 'Install Guide',
        about: 'About',
        faq: 'FAQ',
        terms: 'Terms & Conditions',
        privacy: 'Privacy Policy',
      },
      copyright: '© 2026 Siddharth Productions. All rights reserved.',
      feedbackPrompt:
        'Want to connect or share feedback? Reach out on social media.',
    },
    transcripts: {
      title: 'Saved Transcripts',
      subtitle:
        'Complete transcripts from your recorded classes—saved locally inside your browser with no automatic file downloads.',
      historyTitle: 'Saved Sessions',
      sessionsCountLabel: 'lectures saved locally',
      copyFullButton: 'Copy Full Transcript',
      copiedFullButton: 'Copied',
      copyAndOpenButton: 'Copy & Open HinglishTube',
      copiedShortButton: 'Copied',
      downloadTxtButton: 'Download .txt',
      searchPlaceholder: 'Search transcript (keywords, code terms, timestamps)...',
      clearSearch: 'Clear',
      matchesLabel: 'matching blocks',
      noMatchesText: 'No transcript blocks match your search.',
      readyForHinglishTube:
        'Complete transcript — copy and paste it into HinglishTube to generate notes.',
      wordsLabel: 'words',
      deleteLabel: 'Delete',
      confirmDeleteLabel: 'Confirm delete',
      cancelLabel: 'Cancel',
      renameTitleAria: 'Rename transcript',
      saveTitleLabel: 'Save',
      resetTitleLabel: 'Reset to original',
      untitledClassLabel: 'Untitled class',
      historySearchPlaceholder: 'Search saved transcripts...',
      emptyTitle: 'No saved transcripts yet',
      emptySubtitle:
        'Record any online class tab with the Notes Chrome Extension. When the lecture stops, the complete transcript appears automatically right here—without cluttering your Downloads folder.',
      emptyDownloadCta: 'Download Extension (.zip)',
      syncedBanner: 'New transcript synced from Notes extension.',
      backToListButton: 'Back to list',
      mobileExtensionNotice:
        'Notes works on Chrome for desktop (Windows, Mac, Linux). Chrome on phones and tablets does not support extensions. You can still read and copy saved transcripts here.',
      statusComplete: 'Complete',
      statusIncomplete: 'Incomplete (waiting for API)',
      infoPanelTitle: 'Recording details',
      recordedRangesLabel: 'Recorded ranges',
      notRecordedRangesLabel: 'Not recorded',
      noGapsLabel: 'None',
      pendingPartsLabel: 'Pending parts (waiting for API)',
      closeInfoPanelAria: 'Dismiss recording details',
      incompleteNoticePrefix: 'Saved up to',
      incompleteNoticeSuffix:
        '. Your API limit may be reached or the provider had an issue. Open the extension and click Retry or Continue.',
      completeNotice:
        'Full recording completed. Not-recorded ranges above had no lecture audio (paused, frozen, ad, silent or skipped).',
      incompleteCopyHint:
        'Incomplete transcript — you can still copy what is saved so far, or retry pending parts in the Notes extension first.',
      gapReasons: {
        paused: 'video paused',
        frozen: 'video froze',
        silent: 'no speech or break',
        ad: 'ad',
        skipped: 'skipped',
        rewound: 'rewound (already recorded)',
        'rewound-wait': 'rewound (already recorded)',
      },
      includeNotRecordedLabel: 'Include not-recorded markers when copying',
    },
    pages: {
      backToHome: 'Back to Home',
      lastUpdated: 'Last updated · January 2027',
      about: {
        title: 'About Notes',
        subtitle:
          'A Siddharth Productions product that captures any online class tab in the background and saves a complete transcript locally in this workspace.',
        sections: [
          {
            heading: 'Background Class Recording',
            body: 'Notes captures any online class tab in the background—even if the tab is muted or you switch to other tabs—with auto-pause when the video stops and auto-stop when the lecture ends.',
          },
          {
            heading: 'Complete Transcripts',
            body: 'Powered by your personal Google Gemini API key (Gemini 2.5 Flash) with 15-minute chunking, Notes produces a complete transcript. Choose Hinglish (as spoken) or English (AI translation), then search or paste it into HinglishTube.',
          },
          {
            heading: 'Direct Sync to Saved Transcripts',
            body: 'Nothing auto-downloads to your File Manager or Downloads folder. When recording ends, your complete searchable transcript syncs directly into Saved Transcripts locally in your browser.',
          },
          {
            heading: 'Smart Video Sync',
            body: "Recording starts with a 3-second countdown and follows your video: it pauses when the video pauses, freezes, plays a YouTube ad, or stays silent for 20 seconds, and resumes automatically with a 5-second rolling audio buffer so words are never cut. Skipping ahead logs the gap and resumes immediately, while rewinding waits so nothing is recorded twice. Timestamps match the video's own timeline.",
          },
          {
            heading: 'Smart Pause and Resume',
            body: 'Notes pauses by itself when the video pauses, freezes, an ad plays, or the teacher is silent for 20 seconds (for example during a break). It resumes automatically when speech returns, in the same transcript. You can also use Skip Break to jump ahead. Skipped or silent parts are marked as [NOT RECORDED] with the reason. If a class freezes and you refresh the page, Notes shows where it stopped and continues in the same transcript when you press play. Each transcript keeps the class title, which you can rename in Saved Transcripts.',
          },
        ],
        companionNotePrefix: 'Want notes? Paste your transcript into',
        companionLinkLabel: 'HinglishTube',
        companionNoteSuffix: '(Long video mode).',
        shortLinkNote:
          'For a short YouTube link, HinglishTube needs a Google Gemini API key.',
      },
      terms: {
        title: 'Terms & Conditions',
        subtitle:
          'Concise terms for using Notes and the Saved Transcripts workspace.',
        sections: [
          {
            heading: '1. Bring Your Own Gemini API Key (BYOK)',
            body: 'Notes runs exclusively on your personal Google Gemini API key. You are responsible for managing your key, Gemini free-tier or paid quotas, and complying with Google’s Gemini API terms.',
          },
          {
            heading: '2. Personal Educational Use Only',
            body: 'Notes is intended strictly for personal study and revision. You are solely responsible for ensuring you have permission to record any class or LMS session and must not redistribute copyrighted or paid course content.',
          },
          {
            heading: '3. Local-First Browser Storage',
            body: 'Notes stores your key and transcripts locally inside your browser (chrome.storage, localStorage, and IndexedDB). Siddharth Productions never sees, collects, hosts, or stores your API key or transcripts on any external server, and provides Notes “as is”.',
          },
          {
            heading: '4. Accuracy Disclaimer',
            body: 'Transcripts are generated by AI and may contain errors. Verify important information before relying on it.',
          },
          {
            heading: '5. Third-Party Services',
            body: "Transcription uses Google Gemini and is subject to Google's terms. Siddharth Productions is not responsible for Google's service availability, quotas or charges.",
          },
          {
            heading: '6. Content Rights',
            body: 'Only record classes you are authorized to access. Do not share or resell recorded or transcribed course material.',
          },
          {
            heading: '7. HinglishTube',
            body: 'HinglishTube is a separate product from Siddharth Productions. Using it is optional and it is governed by its own terms.',
          },
          {
            heading: '8. API Limits',
            body: "Your Gemini key's quota, limits and charges are your responsibility. If limits are reached, parts may stay pending until you retry. An Incomplete transcript may be missing parts until they are transcribed.",
          },
        ],
      },
      privacy: {
        title: 'Privacy Policy',
        subtitle:
          'Local-first architecture. Your API key and transcripts stay inside your own browser.',
        highlights: [
          'Zero external Siddharth Productions servers or databases',
          'Gemini API key stored strictly inside chrome.storage.local',
          'No automatic .webm or .txt downloads cluttering your device',
          'No analytics, no cookies, and no third-party tracking scripts',
        ],
        sections: [
          {
            heading: '1. Local-First Browser Capture',
            body: "Tab audio is captured locally in your Chrome browser. To transcribe it, your browser sends audio chunks directly to Google's Gemini API using your own API key. The audio never passes through any Siddharth Productions server.",
          },
          {
            heading: '2. Saved Locally in Saved Transcripts',
            body: 'Your transcript is saved only in your browser (localStorage and IndexedDB). Notes saves the class title and the website address (host) of the page you record, only in your browser together with the transcript. They are not sent to any Siddharth Productions server. Audio of parts that could not be transcribed (for example due to an API limit) is kept temporarily on your device and deleted after it is transcribed or cleared. Silent parts are not sent to Gemini.',
          },
          {
            heading: '3. Strict Local API Key Storage',
            body: 'Your personal Gemini API key is stored exclusively inside chrome.storage.local in your own Chrome profile. It is only sent directly via HTTPS from your browser to Google’s official Gemini API endpoint (generativelanguage.googleapis.com) to transcribe your audio.',
          },
          {
            heading: '4. Zero Tracking & No Accounts',
            body: 'Notes does not require sign-up, login, email addresses, or cloud sync. Neither this website nor the Chrome extension uses ad trackers, behavioral telemetry, or hidden background data collection.',
          },
          {
            heading: '5. Managing or Deleting Your Data',
            body: 'You can delete any transcript inside Saved Transcripts in one click, or clear your saved API key anytime by removing the Notes extension from chrome://extensions.',
          },
          {
            heading: '6. Google Gemini data handling',
            body: "Audio is processed by Google under Google's Gemini API terms. Depending on your API plan (free or paid), Google may handle data differently. For sensitive content, review Google's terms or use a paid key.",
          },
          {
            heading: '7. HinglishTube',
            body: 'HinglishTube is a separate website with its own data handling. Notes does not send your transcript to it automatically; you paste it yourself.',
          },
        ],
      },
      faq: {
        title: 'Frequently Asked Questions',
        subtitle:
          'Quick answers on background recording, 15-minute chunking, Saved Transcripts, HinglishTube, and playback speed.',
        mobileNotice:
          'Notes works on Chrome for desktop (Windows, Mac, Linux). Chrome on phones and tablets does not support extensions. You can still read and copy saved transcripts here.',
        items: [
          {
            question:
              'How does Notes record in the background and stop automatically?',
            answer:
              'Notes uses Chrome’s tab capture and offscreen recorder to capture class audio continuously even if the tab is muted or you switch to other tabs. It automatically pauses if the video freezes or pauses, and stops automatically when the video ends or reaches your entered duration.',
          },
          {
            question:
              'How does 15-minute chunking handle long lectures without rate limits?',
            answer:
              'Notes is built for long lectures: audio is split into 15-minute chunks and transcribed sequentially with Google Gemini 2.5 Flash. This helps avoid API size or rate limits while merging every chunk into one complete transcript.',
          },
          {
            question:
              'Does Notes download video or text files to my Downloads folder?',
            answer:
              'No. Notes never auto-downloads .webm or .txt files to your File Manager. Instead, your complete transcript syncs straight into the Saved Transcripts tab inside your browser (with an optional Download .txt button if you ever want a copy).',
          },
          {
            question: 'Why is 1.5x speed recommended?',
            answer:
              'Recommended: 1.5x. You can use up to 2x for clear speakers; use 1x to 1.25x for fast speech, code or technical terms.',
          },
          {
            question: 'Can I use 2x speed?',
            answer:
              'Yes. 2x saves more time but may reduce accuracy for names, numbers and technical terms. Test a few minutes first.',
          },
          {
            question: 'Do the timestamps match my video?',
            answer:
              "Yes. Transcript timestamps follow the video's timeline, even at 1.5x speed.",
          },
          {
            question: 'What if I rewind or skip ahead?',
            answer:
              'If you rewind, Notes waits and resumes automatically when the video passes the already-recorded point so nothing is recorded twice. If you skip ahead, Notes logs the skipped range as [NOT RECORDED: skipped], shows a short info message, and resumes recording immediately from the new position.',
          },
          {
            question: 'What if a chunk fails?',
            answer:
              'A failed chunk is marked [CHUNK FAILED] and its audio is kept locally so you can retry.',
          },
          {
            question: 'What do I need to keep open during a long class?',
            answer:
              'Keep the class tab open, the laptop awake (turn off sleep), and the internet connected. You can mute the tab or work in other tabs.',
          },
          {
            question: 'How accurate is the transcript?',
            answer:
              'Transcription is done by Google Gemini and is accurate for most clear speech, though it is not always perfect. Names, technical terms and fast speech may occasionally need a quick review.',
          },
          {
            question: 'How do I get notes from my transcript?',
            answer:
              'Copy the transcript and paste it into HinglishTube in Long video mode. This works with Gemini, OpenAI, Anthropic, OpenRouter and Groq keys.',
          },
          {
            question: 'Can I paste a YouTube link in HinglishTube?',
            answer:
              'Yes for short videos, but only with a Google Gemini API key. Other providers support transcript paste only.',
          },
          {
            question: 'Which videos work?',
            answer:
              'Videos that play in a normal browser video player. Live streams are not supported. Some LMS players use DRM protection and may block audio capture. Test with a few minutes first.',
          },
          {
            question: 'Is it free?',
            answer:
              "Notes is free to use, but transcription uses your own Gemini API key, which is subject to Google's quotas and pricing.",
          },
          {
            question: 'Does Notes work on mobile?',
            answer:
              'Recording needs Chrome on a computer. On phones and tablets you can open this website to read your transcripts, but not install the extension.',
          },
          {
            question: 'What happens when the video pauses, freezes or the teacher is silent?',
            answer:
              'Recording pauses automatically and resumes when the video plays or speech returns. The gap is marked in the transcript as [NOT RECORDED] with the time range and reason.',
          },
          {
            question: 'What about class breaks?',
            answer:
              'If the teacher is silent for 20 seconds, Notes pauses. When the teacher speaks again, it resumes in the same transcript. You can also click Skip Break and move the video forward.',
          },
          {
            question: 'What if my Gemini limit is reached during a class?',
            answer:
              'Recording continues. Parts that could not be transcribed are saved on your device as Pending parts. Open the Notes popup and click Retry now after the limit resets, or use Continue from to add more to the same transcript.',
          },
          {
            question: 'What does Incomplete mean?',
            answer:
              'Some parts are waiting for the Gemini API. The transcript is complete only after those parts are retried.',
          },
          {
            question: 'Why is no transcript saved for a silent recording?',
            answer:
              'If no speech is recorded, there is nothing to transcribe, so nothing is saved.',
          },
          {
            question: 'How do I skip a break?',
            answer:
              'Just seek forward past the break or click Skip Break on the floating widget. Notes never auto-stops on a forward skip — it logs the missed range as [NOT RECORDED: skipped] and resumes recording from the new position.',
          },
          {
            question: 'What if my class freezes and I refresh the page?',
            answer:
              "The Notes bar comes back and shows 'Recorded up to HH:MM:SS'. Move the video to that time (or 5-10 seconds before it) and press play. Recording continues in the same transcript. If you jump ahead, the skipped part is marked as [NOT RECORDED].",
          },
          {
            question: 'Can I rename a transcript?',
            answer:
              'Yes. Click the pencil icon next to the title in Saved Transcripts. You can reset to the original title anytime.',
          },
          {
            question: 'Where does the class title come from?',
            answer:
              'Notes reads the video or lesson title from the page when you start recording. If it cannot find one, you can type your own name.',
          },
        ],
      },
    },
  },
  hi: {
    nav: {
      home: 'Home',
      savedTranscripts: 'Saved Transcripts',
      features: 'Features',
      hinglishTube: 'HinglishTube',
      installGuide: 'Install Guide',
      about: 'About',
      faq: 'FAQ',
    },
    hero: {
      heading:
        'Kisi bhi online class tab ko background mein record karein aur complete transcript paayein.',
      subtitle:
        'Kisi bhi lecture tab ki audio capture karein, chahe tab mute ho ya aap doosre tabs mein kaam kar rahe hon, aur lambi classes ko ek searchable transcript mein badlein. Phir notes banane ke liye ise HinglishTube mein paste karein.',
      downloadButton: 'Download Extension (.zip)',
      downloadingButton: 'Notes-Extension.zip tayyar ho raha hai...',
      downloadedButton: 'Notes-Extension.zip download ho gaya',
      metaLine:
        'Chrome Extension · Apni khud ki Gemini API key use karta hai · Koi automatic downloads nahi · Recommended: 1.5x. Clear speakers ke liye 2x tak use kar sakte hain; fast speech, code ya technical terms ke liye 1x se 1.25x use karein.',
      mobileExtensionNotice:
        'Notes desktop Chrome (Windows, Mac, Linux) par kaam karta hai. Phone aur tablet ke Chrome mein extensions support nahi hote. Aap yahan apne saved transcripts padh aur copy kar sakte hain.',
    },
    preview: {
      badgeLabel: 'Sample preview',
      tabLabel: 'Sample lecture',
      recordingState: 'Background mein recording · Tab muted',
      videoLengthLabel: 'Video Length (MM:SS ya HH:MM:SS)',
      videoLengthPlaceholder: 'e.g., 19:59 or 03:02:48',
      videoLengthDetected: 'Auto-detected (03:02:48)',
      transcriptHeading: 'Sample transcript',
      sampleLines: [
        { time: '00:00', text: 'Aaj ke lecture mein aapka swagat hai.' },
        { time: '00:12', text: 'Chaliye basics se start karte hain.' },
        { time: '00:25', text: 'Yeh concept exam ke liye important hai.' },
      ],
    },
    highlights: {
      sectionTitle: 'Lambi online classes ke liye bana',
      items: [
        {
          number: '01',
          title: 'Background Tab Recording',
          description:
            'Tab mute hone par ya doosre tabs mein kaam karte waqt bhi recording jaari rehti hai. Breaks, freezes aur ads ke liye pause hota hai aur automatically resume ho jaata hai.',
        },
        {
          number: '02',
          title: 'Built for Long Lectures',
          description:
            'Audio ko 15-minute ke chunks mein process kiya jaata hai, taaki lambi classes bina API limits ke transcribe ho sakein. Har chunk ke baad progress save hoti hai.',
        },
        {
          number: '03',
          title: 'Local-First',
          description:
            'Aapki Gemini API key aur saved transcripts aapke apne browser mein hi rehte hain. Siddharth Productions tak yeh kabhi nahi pahunchte.',
        },
      ],
    },
    hinglishTube: {
      sectionTitle: 'HinglishTube ke saath transcript se notes',
      description:
        'Notes aapko complete transcript deta hai. Use Hinglish ya English mein structured study notes mein badalne ke liye HinglishTube mein paste karein, jo Siddharth Productions ka ek aur product hai.',
      howItWorksHeading: 'HinglishTube kaise kaam karta hai',
      modes: [
        {
          label: 'Short YouTube video (link paste karein)',
          detail: 'Sirf Google Gemini API key ke saath kaam karta hai.',
        },
        {
          label: 'Long video ya lecture (transcript paste karein)',
          detail:
            'Aapki apni API key ke saath Google Gemini, OpenAI, Anthropic, OpenRouter aur Groq sab par kaam karta hai.',
        },
      ],
      lectureNote:
        'Notes se record kiye gaye class lectures ke liye hamesha Long video mode choose karein aur transcript paste karein.',
      steps: [
        { number: '01', text: 'Notes se apni class record karein.' },
        {
          number: '02',
          text: 'Saved Transcripts mein Copy Full Transcript par click karein.',
        },
        {
          number: '03',
          text: 'HinglishTube kholein, Long video mode choose karein, transcript paste karein aur notes generate karein.',
        },
      ],
      ctaButton: 'Open HinglishTube',
    },
    install: {
      sectionTitle: '3 aasaan steps mein install karein',
      sectionSubtitle: 'Bina unzip kiye seedha Drag & Drop karein aur shuru ho jayein.',
      copyPathLabel: 'Copy karein',
      copiedPathLabel: 'Copy ho gaya',
      steps: [
        {
          number: '1',
          title: 'Extension Download Karein',
          parts: [
            { text: 'Download Extension (.zip)', kind: 'bold' },
            { text: ' par click karke ' },
            { text: 'Notes-Extension.zip', kind: 'code' },
            { text: ' save karein.' },
          ],
        },
        {
          number: '2',
          title: 'Developer Mode ON Karein',
          showCopyUrl: true,
          parts: [
            { text: 'Naye tab mein ' },
            { text: 'chrome://extensions', kind: 'code' },
            { text: ' kholein aur top right mein ' },
            { text: 'Developer mode', kind: 'bold' },
            { text: ' ON karein.' },
          ],
        },
        {
          number: '3',
          title: 'Drag & Drop Karke Install Karein',
          parts: [
            { text: 'Downloaded ' },
            { text: '.zip', kind: 'code' },
            { text: ' file ko bina unzip kiye seedha ' },
            { text: 'chrome://extensions', kind: 'code' },
            { text: ' page par ' },
            { text: 'Drag & Drop', kind: 'bold' },
            { text: ' karein!' },
          ],
        },
      ],
      noteLine1: [
        { text: 'Install ke baad: apna class tab refresh karein, Notes icon pin karein, apni Gemini API key paste karein aur ' },
        { text: 'Verify and save', highlight: true },
        { text: ' par click karein.' },
      ],
      noteLine2: [
        { text: 'Sirf ' },
        { text: 'desktop', highlight: true },
        { text: ' Chrome par kaam karta hai. Phone aur tablet par yeh site khol kar saved transcripts padh sakte hain.' },
      ],
    },
    footer: {
      brandDescPrefix: 'Notes, ',
      brandDescHighlight: 'Siddharth Productions',
      brandDescSuffix:
        ' ka ek product hai. Kisi bhi online class tab ko background mein capture karein aur lambe lectures ka complete transcript paayein.',
      exploreHeading: 'EXPLORE',
      legalHeading: 'LEGAL',
      ourProductsHeading: 'HAMARE PRODUCTS',
      ourProductsHinglishTubeDesc: 'Transcript ko study notes mein badlein',
      connectHeading: 'CONNECT',
      links: {
        savedTranscripts: 'Saved Transcripts',
        features: 'Features',
        hinglishTube: 'HinglishTube',
        installGuide: 'Install Guide',
        about: 'About',
        faq: 'FAQ',
        terms: 'Terms & Conditions',
        privacy: 'Privacy Policy',
      },
      copyright: '© 2026 Siddharth Productions. All rights reserved.',
      feedbackPrompt:
        'Connect karna chahte hain ya feedback dena hai? Social media par sampark karein.',
    },
    transcripts: {
      title: 'Saved Transcripts',
      subtitle:
        'Aapki recorded classes ka complete transcript—bina kisi automatic file download ke locally browser mein saved.',
      historyTitle: 'Saved Sessions',
      sessionsCountLabel: 'lectures locally saved hain',
      copyFullButton: 'Copy Full Transcript',
      copiedFullButton: 'Copied',
      copyAndOpenButton: 'Copy & Open HinglishTube',
      copiedShortButton: 'Copied',
      downloadTxtButton: 'Download .txt',
      searchPlaceholder: 'Transcript mein search karein (topic, code terms, timestamps)...',
      clearSearch: 'Clear',
      matchesLabel: 'matching blocks',
      noMatchesText: 'Aapki search se koi transcript block match nahi hua.',
      readyForHinglishTube:
        'Complete transcript — copy karke HinglishTube mein paste karein aur wahan notes banayein.',
      wordsLabel: 'words',
      deleteLabel: 'Delete',
      confirmDeleteLabel: 'Confirm delete',
      cancelLabel: 'Cancel',
      renameTitleAria: 'Transcript ka naam badlein',
      saveTitleLabel: 'Save',
      resetTitleLabel: 'Reset to original',
      untitledClassLabel: 'Bina naam ki class',
      historySearchPlaceholder: 'Saved transcripts search karein...',
      emptyTitle: 'Abhi koi saved transcript nahi hai',
      emptySubtitle:
        'Notes Chrome Extension se koi bhi online class tab record karein. Recording stop hote hi complete transcript automatically yahin dikhega—aapke Downloads folder mein koi file download nahi hogi.',
      emptyDownloadCta: 'Download Extension (.zip)',
      syncedBanner: 'Naya transcript Notes extension se sync ho gaya.',
      backToListButton: 'List par wapas jayein',
      mobileExtensionNotice:
        'Notes desktop Chrome (Windows, Mac, Linux) par kaam karta hai. Phone aur tablet ke Chrome mein extensions support nahi hote. Aap yahan apne saved transcripts padh aur copy kar sakte hain.',
      statusComplete: 'Complete',
      statusIncomplete: 'Incomplete (waiting for API)',
      infoPanelTitle: 'Recording details',
      recordedRangesLabel: 'Recorded ranges',
      notRecordedRangesLabel: 'Not recorded',
      noGapsLabel: 'Koi nahi',
      pendingPartsLabel: 'Pending parts (API ka intezaar)',
      closeInfoPanelAria: 'Recording details band karein',
      incompleteNoticePrefix: 'Saved up to',
      incompleteNoticeSuffix:
        '. Shayad aapki API limit poori ho gayi ya provider mein problem thi. Extension kholkar Retry ya Continue par click karein.',
      completeNotice:
        'Poori recording complete ho gayi. Upar diye not-recorded ranges mein koi lecture audio nahi thi (paused, frozen, ad, silent ya skipped).',
      incompleteCopyHint:
        'Incomplete transcript — aap ab tak save hua hissa copy kar sakte hain, ya pehle Notes extension mein pending parts retry karein.',
      gapReasons: {
        paused: 'video paused',
        frozen: 'video froze',
        silent: 'no speech or break',
        ad: 'ad',
        skipped: 'skipped',
        rewound: 'rewound (pehle se recorded)',
        'rewound-wait': 'rewound (pehle se recorded)',
      },
      includeNotRecordedLabel: 'Include not-recorded markers when copying',
    },
    pages: {
      backToHome: 'Back to Home',
      lastUpdated: 'Last updated · January 2027',
      about: {
        title: 'Notes Ke Baare Mein',
        subtitle:
          'Siddharth Productions ka ek product jo kisi bhi online class tab ko background mein capture karke complete transcript locally is workspace mein save karta hai.',
        sections: [
          {
            heading: 'Background Class Recording',
            body: 'Notes kisi bhi online class tab ko background mein capture karta hai—chahe tab mute ho ya aap doosre tabs mein kaam kar rahe hon—video rukne par auto-pause aur lecture khatam hone par auto-stop ke saath.',
          },
          {
            heading: 'Complete Transcripts',
            body: 'Aapki personal Google Gemini API key (Gemini 2.5 Flash) aur 15-minute chunking ke saath, Notes complete transcript banata hai. Hinglish (jaisa bola gaya) ya English (AI translation) chunein, phir search karein ya HinglishTube mein paste karein.',
          },
          {
            heading: 'Seedha Saved Transcripts Mein Auto-Sync',
            body: 'Aapke File Manager ya Downloads folder mein koi file auto-download nahi hoti. Recording stop hote hi complete searchable transcript seedha aapke browser ke Saved Transcripts tab mein save ho jaata hai.',
          },
          {
            heading: 'Smart Video Sync',
            body: 'Recording 3-second countdown ke saath shuru hoti hai aur aapke video ke saath chalti hai: video pause, freeze, YouTube ad ya 20 seconds silence par yeh automatically pause ho jaati hai, aur 5-second rolling audio buffer ke saath resume hoti hai taaki koi word cut na ho. Aage skip karne par gap mark hokar recording turant resume ho jaati hai, aur rewind karne par wait karti hai taaki kuch double record na ho. Timestamps video ki apni timeline se match karte hain.',
          },
          {
            heading: 'Smart Pause and Resume',
            body: 'Video pause hone, freeze hone, ad chalne ya teacher ke 20 seconds tak chup rehne par (jaise break ke dauran) Notes khud pause ho jaata hai. Aawaz wapas aate hi usi transcript mein automatically resume ho jaata hai. Aap aage badhne ke liye Skip Break bhi use kar sakte hain. Skipped ya silent parts reason ke saath [NOT RECORDED] mark hote hain. Agar koi class freeze ho jaaye aur aap page refresh karein, to Notes dikhata hai ki kahan ruka tha aur play karne par usi transcript mein continue karta hai. Har transcript apna class title rakhta hai, jise aap Saved Transcripts mein rename kar sakte hain.',
          },
        ],
        companionNotePrefix: 'Notes chahiye? Apna transcript paste karein:',
        companionLinkLabel: 'HinglishTube',
        companionNoteSuffix: '(Long video mode).',
        shortLinkNote:
          'Short YouTube link ke liye HinglishTube ko Google Gemini API key chahiye.',
      },
      terms: {
        title: 'Terms & Conditions',
        subtitle:
          'Notes aur Saved Transcripts workspace use karne ke mukhya aur clear rules.',
        sections: [
          {
            heading: '1. Bring Your Own Gemini API Key (BYOK)',
            body: 'Notes poori tarah aapki apni personal Google Gemini API key par chalta hai. Aapki key, Gemini free-tier ya paid quotas aur Google Gemini API terms ka palan aapki zimmedari hai.',
          },
          {
            heading: '2. Sirf Personal Educational Use',
            body: 'Notes sirf personal padhai aur revision ke liye banaya gaya hai. Kisi bhi class ya LMS session ko record karne ki permission sunishchit karna aapki zimmedari hai, aur copyrighted ya paid course content redistribute karna mana hai.',
          },
          {
            heading: '3. Local-First Browser Storage',
            body: 'Notes aapki key aur transcripts ko locally aapke browser mein store karta hai (chrome.storage, localStorage aur IndexedDB). Siddharth Productions kabhi bhi aapki API key ya transcripts ko dekhta, collect karta ya kisi external server par store nahi karta, aur Notes “as is” provide kiya jaata hai.',
          },
          {
            heading: '4. Accuracy Disclaimer',
            body: 'Transcripts AI dwara generate hote hain aur inmein galtiyan ho sakti hain. Kisi bhi zaroori jaankari par bharosa karne se pehle use verify karein.',
          },
          {
            heading: '5. Third-Party Services',
            body: 'Transcription Google Gemini ka use karta hai aur Google ke terms ke adheen hai. Google ki service availability, quotas ya charges ke liye Siddharth Productions zimmedar nahi hai.',
          },
          {
            heading: '6. Content Rights',
            body: 'Sirf wahi classes record karein jinka access aapko authorized hai. Recorded ya transcribed course material ko share ya resell na karein.',
          },
          {
            heading: '7. HinglishTube',
            body: 'HinglishTube, Siddharth Productions ka ek alag product hai. Iska use optional hai aur is par iske apne terms lagu hote hain.',
          },
          {
            heading: '8. API Limits',
            body: 'Aapki Gemini key ka quota, limits aur charges aapki zimmedari hai. Agar limits poori ho jaayein, to parts retry karne tak pending reh sakte hain. Incomplete transcript mein kuch parts missing ho sakte hain jab tak wo transcribe na ho jaayein.',
          },
        ],
      },
      privacy: {
        title: 'Privacy Policy',
        subtitle:
          'Local-first architecture. Aapki API key aur transcripts sirf aapke apne browser mein rehte hain.',
        highlights: [
          'Siddharth Productions ka koi external server ya database nahi',
          'Gemini API key sirf aapke browser ke chrome.storage.local mein safe rehti hai',
          'Downloads folder mein koi automatic .webm ya .txt file download nahi hoti',
          'Zero analytics, zero cookies aur zero tracking scripts',
        ],
        sections: [
          {
            heading: '1. Local-First Browser Capture',
            body: 'Tab audio aapke Chrome browser mein locally capture hoti hai. Transcribe karne ke liye aapka browser audio chunks seedha Google ke Gemini API ko aapki apni API key ke saath bhejta hai. Audio kabhi bhi Siddharth Productions ke kisi server se nahi guzarti.',
          },
          {
            heading: '2. Saved Transcripts Mein Local Storage',
            body: 'Aapka transcript sirf aapke browser mein (localStorage aur IndexedDB) save hota hai. Notes jis page ko aap record karte hain uska class title aur website address (host) sirf aapke browser mein transcript ke saath save karta hai. Yeh kisi bhi Siddharth Productions server par nahi bheje jaate. Jo parts transcribe nahi ho paaye (jaise API limit ki wajah se) unki audio temporarily aapke device par rakhi jaati hai aur transcribe hone ya clear karne ke baad delete ho jaati hai. Silent parts Gemini ko nahi bheje jaate.',
          },
          {
            heading: '3. API Key Sirf chrome.storage.local Mein',
            body: 'Aapki Gemini API key sirf aapke apne Chrome profile ke chrome.storage.local mein store hoti hai. Yeh key sirf tabhi use hoti hai jab aapka browser audio transcribe karne ke liye seedha Google ke official Gemini API endpoint (generativelanguage.googleapis.com) ko HTTPS request bhejta hai.',
          },
          {
            heading: '4. Zero Tracking aur Koi Account Nahi',
            body: 'Notes use karne ke liye aapko koi account, email ya login nahi banana padta. Na is website par aur na hi extension ke andar koi ads, tracking pixels ya hidden telemetry chalayi jaati hai.',
          },
          {
            heading: '5. Apna Data Delete Karna',
            body: 'Aap Saved Transcripts tab ke andar ek click mein kisi bhi transcript ko delete kar sakte hain, aur chrome://extensions se extension remove karke saved API key hata sakte hain.',
          },
          {
            heading: '6. Google Gemini data handling',
            body: 'Audio Google ke Gemini API terms ke tahat process hoti hai. Aapke API plan (free ya paid) ke hisaab se Google data ko alag tarike se handle kar sakta hai. Sensitive content ke liye Google ke terms check karein ya paid key use karein.',
          },
          {
            heading: '7. HinglishTube',
            body: 'HinglishTube ek alag website hai jiski apni data handling hoti hai. Notes aapka transcript wahan automatically nahi bhejta; aap use khud paste karte hain.',
          },
        ],
      },
      faq: {
        title: 'Frequently Asked Questions',
        subtitle:
          'Background recording, 15-minute chunking, Saved Transcripts, HinglishTube aur playback speed se jude zaroori sawal.',
        mobileNotice:
          'Notes desktop Chrome (Windows, Mac, Linux) par kaam karta hai. Phone aur tablet ke Chrome mein extensions support nahi hote. Aap yahan apne saved transcripts padh aur copy kar sakte hain.',
        items: [
          {
            question:
              'Notes background mein kaise record karta hai aur video khatam hone par auto-stop kaise hota hai?',
            answer:
              'Notes Chrome ke tab capture aur offscreen recorder se lecture audio lagataar capture karta hai—chahe tab mute ho ya aap doosre tabs mein kaam kar rahe hon. Video pause ya freeze hone par recording automatically pause ho jaati hai, aur video khatam hote hi ya aapki set length poori hote hi auto-stop ho jaati hai.',
          },
          {
            question:
              '15-minute chunking lambi classes mein rate limits kaise rokta hai?',
            answer:
              'Notes lambi classes ke liye bana hai: audio ko 15-minute ke chunks mein baant kar Google Gemini 2.5 Flash se sequentially transcribe kiya jaata hai. Isse API size ya rate limits se bachne mein madad milti hai aur sab chunks ek complete transcript mein merge ho jaate hain.',
          },
          {
            question:
              'Kya Notes mere Downloads folder mein video ya text files download karta hai?',
            answer:
              'Nahi. Notes kabhi bhi aapke File Manager mein .webm ya .txt files auto-download nahi karta. Complete transcript seedha aapke browser ke Saved Transcripts tab mein sync hota hai (zaroorat padne par reader mein optional Download .txt button bhi diya gaya hai).',
          },
          {
            question: '1.5x speed kyun recommended hai?',
            answer:
              'Recommended: 1.5x. Clear speakers ke liye 2x tak use kar sakte hain; fast speech, code ya technical terms ke liye 1x se 1.25x use karein.',
          },
          {
            question: 'Kya main 2x speed use kar sakta hoon?',
            answer:
              'Haan. 2x zyada time bachata hai lekin names, numbers aur technical terms ki accuracy kam ho sakti hai. Pehle kuch minute test kar lein.',
          },
          {
            question: 'Kya timestamps mere video se match karte hain?',
            answer:
              'Haan. Transcript timestamps video ki timeline ko follow karte hain, 1.5x speed par bhi.',
          },
          {
            question: 'Agar main rewind ya skip ahead kar doon to kya hoga?',
            answer:
              'Rewind karne par Notes wait karta hai aur video ke pehle recorded point se aage nikalte hi automatically resume ho jaata hai taaki kuch double record na ho. Aage skip karne par Notes us hisse ko [NOT RECORDED: skipped] mark karta hai, chhota info message dikhata hai, aur nayi position se turant recording resume kar deta hai.',
          },
          {
            question: 'Agar koi chunk fail ho jaye to kya hoga?',
            answer:
              'Failed chunk ko [CHUNK FAILED] mark kar diya jaata hai aur uski audio locally safe rakhi jaati hai taaki aap retry kar sakein.',
          },
          {
            question: 'Lambi class ke dauran kya open rakhna zaroori hai?',
            answer:
              'Class tab open rakhein, laptop ko awake rakhein (sleep mode band rakhein) aur internet connected rakhein. Aap tab mute kar sakte hain ya doosre tabs mein kaam kar sakte hain.',
          },
          {
            question: 'Transcript kitna accurate hota hai?',
            answer:
              'Transcription Google Gemini karta hai aur clear speech ke liye kaafi accurate hota hai, par hamesha perfect nahi hota. Names, technical terms aur fast speech ko kabhi-kabhi halka review karne ki zaroorat pad sakti hai.',
          },
          {
            question: 'Transcript se notes kaise banayein?',
            answer:
              'Transcript copy karein aur HinglishTube mein Long video mode mein paste karein. Yeh Gemini, OpenAI, Anthropic, OpenRouter aur Groq keys ke saath kaam karta hai.',
          },
          {
            question: 'Kya main HinglishTube mein YouTube link paste kar sakta hoon?',
            answer:
              'Haan, short videos ke liye, lekin sirf Google Gemini API key ke saath. Baaki providers sirf transcript paste support karte hain.',
          },
          {
            question: 'Kaun se videos kaam karte hain?',
            answer:
              'Normal browser video player mein chalne wale videos kaam karte hain. Live streams supported nahi hain. Kuch LMS players DRM protection use karte hain jo audio capture block kar sakte hain. Pehle kuch minutes test karke dekhein.',
          },
          {
            question: 'Kya yeh free hai?',
            answer:
              'Notes use karna free hai, lekin transcription aapki apni Gemini API key use karta hai, jis par Google ke quotas aur pricing lagu hote hain.',
          },
          {
            question: 'Kya Notes mobile par kaam karta hai?',
            answer:
              'Recording ke liye computer par Chrome zaroori hai. Phone aur tablet par aap yeh website khol kar apne transcripts padh sakte hain, lekin extension install nahi kar sakte.',
          },
          {
            question: 'Video pause, freeze hone ya teacher ke chup rehne par kya hota hai?',
            answer:
              'Recording automatically pause ho jaati hai aur video play hone ya aawaz wapas aane par resume ho jaati hai. Gap ko transcript mein time range aur reason ke saath [NOT RECORDED] mark kiya jaata hai.',
          },
          {
            question: 'Class breaks ka kya hota hai?',
            answer:
              'Agar teacher 20 seconds tak chup rahein, to Notes pause ho jaata hai. Jab teacher phir se bolna shuru karte hain, to yeh usi transcript mein resume ho jaata hai. Aap Skip Break par click karke video aage bhi badha sakte hain.',
          },
          {
            question: 'Agar class ke dauran meri Gemini limit poori ho jaaye to kya hoga?',
            answer:
              'Recording chalti rehti hai. Jo parts transcribe nahi ho paaye wo aapke device par Pending parts ke roop mein save rehte hain. Limit reset hone ke baad Notes popup kholkar Retry now par click karein, ya usi transcript mein aur jodne ke liye Continue from use karein.',
          },
          {
            question: 'Incomplete ka matlab kya hai?',
            answer:
              'Kuch parts Gemini API ka intezaar kar rahe hain. Transcript tabhi complete hota hai jab un parts ko retry kar liya jaaye.',
          },
          {
            question: 'Silent recording ke liye koi transcript save kyun nahi hota?',
            answer:
              'Agar koi speech record nahi hui hai, to transcribe karne ke liye kuch nahi hai, isliye kuch save nahi hota.',
          },
          {
            question: 'Break kaise skip karein?',
            answer:
              'Break ke aage seedha seek karein ya floating widget par Skip Break dabayein. Forward skip par recording kabhi auto-stop nahi hoti — missed range ko [NOT RECORDED: skipped] mark karke nayi position se recording resume ho jaati hai.',
          },
          {
            question: 'Agar meri class freeze ho jaaye aur main page refresh kar doon to kya hoga?',
            answer:
              "Notes bar wapas aa jaata hai aur 'Recorded up to HH:MM:SS' dikhata hai. Video ko us time (ya 5-10 seconds pehle) par le jaakar play karein. Recording usi transcript mein continue hoti hai. Agar aap aage jump karte hain, to skipped part [NOT RECORDED] mark hota hai.",
          },
          {
            question: 'Kya main transcript rename kar sakta hoon?',
            answer:
              'Haan. Saved Transcripts mein title ke paas pencil icon par click karein. Aap kabhi bhi original title par reset kar sakte hain.',
          },
          {
            question: 'Class title kahan se aata hai?',
            answer:
              'Jab aap recording shuru karte hain, Notes page se video ya lesson ka title padhta hai. Agar koi title nahi milta, to aap apna naam type kar sakte hain.',
          },
        ],
      },
    },
  },
};
