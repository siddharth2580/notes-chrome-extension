import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Info } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { ExtensionPreview } from './components/ExtensionPreview';
import { Footer } from './components/Footer';
import { InfoPages } from './components/InfoPages';
import { SavedTranscripts } from './components/SavedTranscripts';
import {
  HINGLISH_TUBE_URL,
  TRANSLATIONS,
  type Language,
  type PageView,
} from './content/translations';
import { downloadNotesExtensionZip } from './extension/extensionFiles';
import {
  getAllTranscripts,
  LOCAL_STORAGE_KEY,
  mergeTranscriptRecord,
  saveManyTranscripts,
  TRANSCRIPTS_BROADCAST_CHANNEL,
  TRANSCRIPTS_UPDATED_EVENT,
  type SavedTranscriptRecord,
} from './lib/transcriptDb';

function getInitialPage(): PageView {
  if (typeof window === 'undefined') return 'home';
  const params = new URLSearchParams(window.location.search);
  const tab = params.get('tab');
  if (tab === 'transcripts' || window.location.hash === '#transcripts') {
    return 'transcripts';
  }
  return 'home';
}

export default function App() {
  const [language, setLanguage] = useState<Language>('en');
  const [activePage, setActivePage] = useState<PageView>(getInitialPage);
  const [downloadState, setDownloadState] = useState<'idle' | 'building' | 'done'>('idle');
  const [copiedExtensionsUrl, setCopiedExtensionsUrl] = useState(false);

  const [transcripts, setTranscripts] = useState<SavedTranscriptRecord[]>([]);
  const [selectedTranscriptId, setSelectedTranscriptId] = useState<string | null>(null);
  const [syncedNotice, setSyncedNotice] = useState(false);
  const transcriptsRef = useRef<SavedTranscriptRecord[]>([]);

  useEffect(() => {
    transcriptsRef.current = transcripts;
  }, [transcripts]);

  const t = TRANSLATIONS[language];

  const applyTranscriptsList = useCallback((rows: SavedTranscriptRecord[], preferredId?: string) => {
    transcriptsRef.current = rows;
    setTranscripts(rows);
    setSelectedTranscriptId((prev) => {
      if (preferredId && rows.some((r) => r.id === preferredId)) {
        return preferredId;
      }
      if (prev && rows.some((r) => r.id === prev)) {
        return prev;
      }
      return rows[0]?.id ?? null;
    });
  }, []);

  const refreshTranscripts = useCallback(async (preferredId?: string) => {
    try {
      const rows = await getAllTranscripts();
      applyTranscriptsList(rows, preferredId);
    } catch {
      // Storage unavailable in restricted browsing modes
    }
  }, [applyTranscriptsList]);

  useEffect(() => {
    document.documentElement.dataset.notesWebsite = 'true';
    refreshTranscripts();

    const mergeIntoMemory = (incomingList: SavedTranscriptRecord[]): SavedTranscriptRecord[] => {
      const byId = new Map<string, SavedTranscriptRecord>();
      const idBySession = new Map<string, string>();
      for (const row of transcriptsRef.current) {
        byId.set(row.id, row);
        if (row.sessionId && row.sessionId.trim()) {
          idBySession.set(row.sessionId.trim(), row.id);
        }
      }
      for (const inc of incomingList) {
        const sid = inc.sessionId && inc.sessionId.trim() ? inc.sessionId.trim() : '';
        const existing =
          byId.get(inc.id) || (sid && idBySession.get(sid) ? byId.get(idBySession.get(sid)!) : undefined);
        const merged = mergeTranscriptRecord(existing, inc);
        byId.set(merged.id, merged);
        if (merged.sessionId && merged.sessionId.trim()) {
          idBySession.set(merged.sessionId.trim(), merged.id);
        }
      }
      return Array.from(byId.values()).sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime(),
      );
    };

    const handleBridgeMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || data.source !== 'NOTES_EXTENSION_BRIDGE') return;

      if (data.type === 'TRANSCRIPT_SYNCED') {
        const hasSpokenText = (transcript: unknown): boolean => {
          const raw = String(transcript ?? '').trim();
          if (!raw) return false;
          for (const line of raw.split(/\r?\n/)) {
            let body = line.trim();
            if (!body) continue;
            if (/^TITLE\s*:/i.test(body)) continue;
            body = body.replace(/^(?:\[\d{1,2}:\d{2}(?::\d{2})?\]\s*)+/, '').trim();
            if (!body) continue;
            if (/^\[NOT\s+RECORDED\b.*\]$/i.test(body)) continue;
            if (/^\[CHUNK\s+FAILED(?:\s*-\s*RETRY\s+AVAILABLE)?\]$/i.test(body)) continue;
            if (/^(?:speaker\s*\d+|teacher|host|instructor|student|interviewer|narrator)\s*:?$/i.test(body)) {
              continue;
            }
            if (
              /^(?:\[\s*(?:music|applause|laughter|laughing|silence|cheering|sound|audio|sfx|noise|singing|instrumental|background\s+music|inaudible|ambient|coughing|sigh|chuckle|gasp|blank_audio|not\s+recorded)\s*\]|\(\s*(?:music|applause|laughter|silence|cheering|noise|singing|instrumental|background\s+music|inaudible|not\s+recorded)\s*\))(?:\s*(?:\[\s*(?:music|applause|laughter|laughing|silence|cheering|sound|audio|sfx|noise|singing|instrumental|background\s+music|inaudible|ambient|coughing|sigh|chuckle|gasp|blank_audio|not\s+recorded)\s*\]|\(\s*(?:music|applause|laughter|silence|cheering|noise|singing|instrumental|background\s+music|inaudible|not\s+recorded)\s*\)))*$/i.test(
                body,
              )
            ) {
              continue;
            }
            return true;
          }
          return false;
        };

        const incomingRecords: SavedTranscriptRecord[] = Array.isArray(data.records)
          ? data.records.filter(
              (rec: SavedTranscriptRecord | null | undefined): rec is SavedTranscriptRecord =>
                Boolean(rec && rec.id && hasSpokenText(rec.transcript)),
            )
          : [];
        if (incomingRecords.length === 0) {
          return;
        }
        const syncedId =
          typeof data.id === 'string' && incomingRecords.some((r) => r.id === data.id)
            ? data.id
            : incomingRecords[0].id;

        // Immediately update in-memory state so list & reader header re-render with the new title at once
        applyTranscriptsList(mergeIntoMemory(incomingRecords), syncedId);
        setSyncedNotice(true);
        setActivePage('transcripts');

        // Persist merged records to localStorage + IndexedDB together and re-sync state from canonical result
        const savedAll = await saveManyTranscripts(incomingRecords, { emitEvent: false });
        applyTranscriptsList(savedAll, syncedId);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (data.type === 'OPEN_TRANSCRIPTS_TAB') {
        await refreshTranscripts();
        setActivePage('transcripts');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === LOCAL_STORAGE_KEY) {
        refreshTranscripts();
      }
    };

    const handleCustomSyncEvent = (event: Event) => {
      const custom = event as CustomEvent<{
        id?: string;
        records?: SavedTranscriptRecord[];
        source?: string;
      }>;
      const detail = custom.detail;
      if (!detail) {
        refreshTranscripts();
        return;
      }
      if (detail.source === 'db' && Array.isArray(detail.records)) {
        applyTranscriptsList(detail.records, detail.id);
        return;
      }
      if (Array.isArray(detail.records) && detail.records.length > 0) {
        applyTranscriptsList(mergeIntoMemory(detail.records), detail.id);
      }
      refreshTranscripts(detail.id);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshTranscripts();
      }
    };

    let broadcastChannel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        broadcastChannel = new BroadcastChannel(TRANSCRIPTS_BROADCAST_CHANNEL);
        broadcastChannel.onmessage = (ev) => {
          const id = ev?.data && typeof ev.data.id === 'string' ? ev.data.id : undefined;
          refreshTranscripts(id);
        };
      }
    } catch {
      broadcastChannel = null;
    }

    window.addEventListener('message', handleBridgeMessage);
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener(TRANSCRIPTS_UPDATED_EVENT, handleCustomSyncEvent);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.postMessage(
      { source: 'NOTES_WEBSITE', type: 'WEBSITE_READY' },
      window.location.origin,
    );

    return () => {
      window.removeEventListener('message', handleBridgeMessage);
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener(TRANSCRIPTS_UPDATED_EVENT, handleCustomSyncEvent);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (broadcastChannel) {
        try {
          broadcastChannel.close();
        } catch {
          // Ignore close error
        }
      }
    };
  }, [applyTranscriptsList, refreshTranscripts]);

  function handleNavigatePage(page: PageView) {
    setActivePage(page);
    try {
      const url = new URL(window.location.href);
      if (page === 'transcripts') {
        url.searchParams.set('tab', 'transcripts');
      } else {
        url.searchParams.delete('tab');
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history API restrictions
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleNavigateSection(sectionId: 'features' | 'hinglishtube' | 'install-guide') {
    if (activePage !== 'home') {
      handleNavigatePage('home');
      window.setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
      return;
    }

    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  async function handleDownload() {
    if (downloadState === 'building') return;
    setDownloadState('building');
    try {
      await downloadNotesExtensionZip();
      setDownloadState('done');
      window.setTimeout(() => {
        setDownloadState('idle');
      }, 2800);
    } catch {
      setDownloadState('idle');
    }
  }

  async function handleCopyExtensionsUrl() {
    try {
      await navigator.clipboard.writeText('chrome://extensions');
      setCopiedExtensionsUrl(true);
      window.setTimeout(() => {
        setCopiedExtensionsUrl(false);
      }, 1800);
    } catch {
      // Fallback ignored if clipboard permission unavailable
    }
  }

  const downloadLabel =
    downloadState === 'building'
      ? t.hero.downloadingButton
      : downloadState === 'done'
        ? t.hero.downloadedButton
        : t.hero.downloadButton;

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-clip bg-[#0b0b0b] text-white">
      <Navbar
        language={language}
        activePage={activePage}
        savedCount={transcripts.length}
        nav={t.nav}
        onChangeLanguage={setLanguage}
        onNavigatePage={handleNavigatePage}
        onNavigateSection={handleNavigateSection}
      />

      <main
        key={`${language}-${activePage}`}
        className="lang-transition w-full max-w-full flex-1 px-[16px] md:px-[24px] lg:px-[48px]"
      >
        {activePage === 'home' ? (
          <>
            {/* Hero Section */}
            <section className="grid grid-cols-1 items-center gap-10 pt-10 pb-16 md:pt-14 md:pb-20 lg:grid-cols-12 lg:gap-12 xl:gap-16 lg:pt-20 lg:pb-24">
              <div className="min-w-0 lg:col-span-7">
                <h1 className="max-w-4xl break-words text-[clamp(1.75rem,5vw,3.75rem)] font-semibold leading-[1.12] tracking-[-0.03em] text-white [text-wrap:balance]">
                  {t.hero.heading}
                </h1>

                <p className="mt-5 max-w-3xl text-[16px] leading-[1.65] text-[#a1a1aa] sm:mt-6 sm:text-[17px] xl:text-[18px]">
                  {t.hero.subtitle}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4 sm:mt-9">
                  <button
                    type="button"
                    onClick={handleDownload}
                    disabled={downloadState === 'building'}
                    className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-[8px] bg-white px-5 py-3 text-center text-[15px] font-semibold text-[#0b0b0b] transition-colors duration-200 hover:bg-[#e4e4e7] active:bg-[#d4d4d8] disabled:cursor-wait disabled:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:w-auto sm:whitespace-nowrap sm:px-6"
                  >
                    {downloadState === 'done' ? (
                      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{downloadLabel}</span>
                  </button>
                </div>

                <p className="desktop-only-notice mt-4 max-w-2xl rounded-[10px] border border-[#262626] bg-[#141414] px-4 py-3 text-[14px] leading-[1.6] text-[#d4d4d8]">
                  {t.hero.mobileExtensionNotice}
                </p>

                <p className="mt-4 text-[13px] leading-relaxed text-[#71717a] sm:mt-5">
                  {t.hero.metaLine}
                </p>
              </div>

              <div className="min-w-0 lg:col-span-5">
                <ExtensionPreview preview={t.preview} />
              </div>
            </section>

            {/* 3 Key Highlights Cards */}
            <section
              id="features"
              className="scroll-mt-20 border-t border-[#262626] py-14 md:py-16 lg:py-20"
            >
              <h2 className="text-[clamp(1.5rem,3vw,1.75rem)] font-semibold tracking-[-0.02em] text-white">
                {t.highlights.sectionTitle}
              </h2>

              <div className="mt-7 grid w-full grid-cols-1 gap-5 md:grid-cols-2 lg:mt-8 lg:grid-cols-3 lg:gap-6">
                {t.highlights.items.map((item) => (
                  <article
                    key={item.number}
                    className="min-w-0 rounded-[12px] border border-[#262626] bg-[#141414] p-6 transition-colors duration-200 hover:border-[#363636] lg:p-8"
                  >
                    <div className="font-mono text-xs font-medium text-[#71717a] tabular-nums">
                      {item.number}
                    </div>
                    <h3 className="mt-3.5 text-lg font-semibold tracking-[-0.015em] text-white">
                      {item.title}
                    </h3>
                    <p className="mt-2.5 text-[16px] leading-[1.65] text-[#a1a1aa]">
                      {item.description}
                    </p>
                  </article>
                ))}
              </div>
            </section>

            {/* From Transcript to Notes with HinglishTube */}
            <section
              id="hinglishtube"
              className="scroll-mt-20 border-t border-[#262626] py-14 md:py-16 lg:py-20"
            >
              <div className="max-w-3xl">
                <h2 className="text-[clamp(1.5rem,3vw,1.75rem)] font-semibold tracking-[-0.02em] text-white">
                  {t.hinglishTube.sectionTitle}
                </h2>
                <p className="mt-3 text-[16px] leading-[1.65] text-[#a1a1aa]">
                  {t.hinglishTube.description}
                </p>
              </div>

              <div className="mt-7 overflow-hidden rounded-[12px] border border-[#262626] bg-[#141414] lg:mt-8">
                <div className="border-b border-[#262626] px-5 py-4 sm:px-7 lg:px-8">
                  <h3 className="text-xs font-semibold tracking-[0.12em] text-[#d4d4d8] uppercase">
                    {t.hinglishTube.howItWorksHeading}
                  </h3>
                </div>
                <div className="divide-y divide-[#262626]">
                  {t.hinglishTube.modes.map((mode) => (
                    <div
                      key={mode.label}
                      className="grid grid-cols-1 gap-1.5 px-5 py-5 sm:px-7 md:grid-cols-12 md:items-baseline md:gap-6 lg:px-8"
                    >
                      <p className="min-w-0 text-[16px] font-semibold text-white md:col-span-5">
                        {mode.label}
                      </p>
                      <p className="min-w-0 text-[16px] leading-[1.65] text-[#a1a1aa] md:col-span-7">
                        {mode.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <p className="mt-5 max-w-3xl text-[16px] leading-[1.65] text-[#d4d4d8]">
                {t.hinglishTube.lectureNote}
              </p>

              <ol className="mt-7 grid w-full grid-cols-1 gap-5 md:grid-cols-2 lg:mt-8 lg:grid-cols-3 lg:gap-6">
                {t.hinglishTube.steps.map((step) => (
                  <li
                    key={step.number}
                    className="min-w-0 rounded-[12px] border border-[#262626] bg-[#141414] p-6 lg:p-8"
                  >
                    <div className="font-mono text-xs font-medium text-[#71717a] tabular-nums">
                      {step.number}
                    </div>
                    <p className="mt-3.5 text-[16px] leading-[1.65] text-[#e4e4e7]">
                      {step.text}
                    </p>
                  </li>
                ))}
              </ol>

              <div className="mt-7 lg:mt-8">
                <a
                  href={HINGLISH_TUBE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-[8px] border border-[#2e2e2e] bg-[#141414] px-5 py-2.5 text-[15px] font-semibold text-white transition-colors duration-200 hover:border-[#52525b] hover:bg-[#1a1a1a] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:w-auto"
                >
                  <span>{t.hinglishTube.ctaButton}</span>
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </section>

            {/* Simple 3-Step Drag & Drop Install Guide */}
            <section
              id="install-guide"
              className="scroll-mt-20 border-t border-[#262626] py-14 md:py-16 lg:py-20"
            >
              <div>
                <h2 className="text-[clamp(1.5rem,3vw,1.75rem)] font-semibold tracking-[-0.02em] text-white">
                  {t.install.sectionTitle}
                </h2>
                <p className="mt-2.5 text-[16px] leading-[1.6] text-[#a1a1aa]">
                  {t.install.sectionSubtitle}
                </p>
              </div>

              <ol className="mt-7 grid w-full grid-cols-1 gap-5 md:grid-cols-2 lg:mt-8 lg:grid-cols-3 lg:gap-6">
                {t.install.steps.map((step) => (
                  <li
                    key={step.number}
                    className="flex min-w-0 flex-col rounded-[12px] border border-[#262626] bg-[#141414] p-6 lg:p-8"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="font-mono text-xs font-medium text-[#71717a] tabular-nums">
                        0{step.number}
                      </span>

                      {step.showCopyUrl && (
                        <button
                          type="button"
                          onClick={handleCopyExtensionsUrl}
                          className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#262626] bg-[#0b0b0b] px-3 py-2 text-xs font-medium text-[#a1a1aa] transition-colors duration-200 hover:border-[#3f3f46] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        >
                          {copiedExtensionsUrl ? (
                            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>
                            {copiedExtensionsUrl
                              ? t.install.copiedPathLabel
                              : t.install.copyPathLabel}
                          </span>
                        </button>
                      )}
                    </div>

                    <h3 className="mt-3.5 text-lg font-semibold tracking-[-0.015em] text-white">
                      {step.title}
                    </h3>

                    <p className="mt-2.5 break-words text-[16px] leading-[1.65] text-[#a1a1aa] [overflow-wrap:anywhere]">
                      {step.parts.map((part, idx) => {
                        if (part.kind === 'code') {
                          return (
                            <span
                              key={idx}
                              className="rounded-[5px] border border-[#262626] bg-[#0b0b0b] px-1.5 py-0.5 font-mono text-[13px] text-white [overflow-wrap:anywhere]"
                            >
                              {part.text}
                            </span>
                          );
                        }
                        if (part.kind === 'bold') {
                          return (
                            <strong
                              key={idx}
                              className="font-semibold text-white"
                            >
                              {part.text}
                            </strong>
                          );
                        }
                        return <span key={idx}>{part.text}</span>;
                      })}
                    </p>
                  </li>
                ))}
              </ol>

              <div className="mt-4 flex w-full items-start gap-3 rounded-[12px] border border-[#262626] bg-[#141414] px-[20px] py-[16px]">
                <Info
                  className="mt-1 h-4 w-4 shrink-0 text-[#a1a1aa]"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-1 text-[14.5px] leading-[1.6] text-[#a1a1aa]">
                  <p className="break-words [overflow-wrap:anywhere]">
                    {t.install.noteLine1.map((part, idx) =>
                      part.highlight ? (
                        <strong key={idx} className="font-medium text-white">
                          {part.text}
                        </strong>
                      ) : (
                        <span key={idx}>{part.text}</span>
                      ),
                    )}
                  </p>
                  <p className="break-words [overflow-wrap:anywhere]">
                    {t.install.noteLine2.map((part, idx) =>
                      part.highlight ? (
                        <strong key={idx} className="font-medium text-white">
                          {part.text}
                        </strong>
                      ) : (
                        <span key={idx}>{part.text}</span>
                      ),
                    )}
                  </p>
                </div>
              </div>
            </section>
          </>
        ) : activePage === 'transcripts' ? (
          <SavedTranscripts
            copy={t.transcripts}
            records={transcripts}
            selectedId={selectedTranscriptId}
            syncedNotice={syncedNotice}
            onSelectId={setSelectedTranscriptId}
            onRefreshRecords={refreshTranscripts}
            onDismissSyncedNotice={() => setSyncedNotice(false)}
            onDownloadExtension={handleDownload}
          />
        ) : (
          <InfoPages
            page={activePage}
            pages={t.pages}
            onBackHome={() => handleNavigatePage('home')}
          />
        )}
      </main>

      <Footer
        footer={t.footer}
        onNavigatePage={handleNavigatePage}
        onNavigateSection={handleNavigateSection}
      />
    </div>
  );
}
