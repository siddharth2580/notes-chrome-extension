import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  HINGLISH_TUBE_URL,
  type TranslationContent,
} from '../content/translations';
import {
  countTranscriptWords,
  deleteTranscript,
  formatSecondsClock,
  formatTranscriptPlainText,
  getDisplayTitle,
  getRecordSourceHost,
  parseTranscriptBlocks,
  renameTranscript,
  stripNotRecordedMarkers,
  type RecordingGap,
  type SavedTranscriptRecord,
} from '../lib/transcriptDb';

interface SavedTranscriptsProps {
  copy: TranslationContent['transcripts'];
  records: SavedTranscriptRecord[];
  selectedId: string | null;
  syncedNotice: boolean;
  onSelectId: (id: string | null) => void;
  onRefreshRecords: (preferredId?: string) => Promise<void>;
  onDismissSyncedNotice: () => void;
  onDownloadExtension: () => void;
}

function highlightText(text: string, query: string) {
  const q = query.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark
        key={idx}
        className="rounded-[3px] bg-white px-0.5 font-medium text-[#0b0b0b]"
      >
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}

function formatHMS(totalSeconds: number): string {
  const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

const REAL_PENDING_ERROR_KINDS = new Set(['quota', 'provider', 'auth', 'network']);

function isRealPendingChunk(
  chunk: SavedTranscriptRecord['pendingChunks'] extends Array<infer T> ? T : unknown,
  fallbackErrorKind?: string,
): boolean {
  if (!chunk || typeof chunk !== 'object') return false;
  const c = chunk as { noSpeech?: boolean; status?: string; errorKind?: string; error?: string };
  if (c.noSpeech || c.status === 'completed (no speech)' || c.status === 'no_speech') {
    return false;
  }
  const kind = String(c.errorKind || fallbackErrorKind || '').toLowerCase();
  if (kind) {
    return REAL_PENDING_ERROR_KINDS.has(kind);
  }
  const msg = String(c.error || '').toLowerCase();
  if (!msg) return false;
  return /quota|rate limit|resource_exhausted|429|401|403|invalid api key|api_key_invalid|api key not valid|permission_denied|unauthenticated|500|502|503|504|overloaded|high demand|unavailable|failed to fetch|networkerror|network|offline|err_/.test(
    msg,
  );
}

function getRecordStatus(rec: SavedTranscriptRecord): 'complete' | 'incomplete' {
  if (
    Array.isArray(rec.pendingChunks) &&
    rec.pendingChunks.some((ch) => isRealPendingChunk(ch, rec.errorKind))
  ) {
    return 'incomplete';
  }
  return 'complete';
}

export function SavedTranscripts({
  copy,
  records,
  selectedId,
  syncedNotice,
  onSelectId,
  onRefreshRecords,
  onDismissSyncedNotice,
  onDownloadExtension,
}: SavedTranscriptsProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [listSearchQuery, setListSearchQuery] = useState('');
  const [copiedFull, setCopiedFull] = useState(false);
  const [copiedAndOpening, setCopiedAndOpening] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [mobileReaderOpen, setMobileReaderOpen] = useState(syncedNotice);
  const [includeNotRecorded, setIncludeNotRecorded] = useState(true);
  const [infoPanelOpen, setInfoPanelOpen] = useState(true);
  const [editingTarget, setEditingTarget] = useState<{ id: string; area: 'list' | 'reader' } | null>(null);
  const [editingTitleValue, setEditingTitleValue] = useState('');

  useEffect(() => {
    if (syncedNotice) {
      setMobileReaderOpen(true);
    }
  }, [syncedNotice]);

  useEffect(() => {
    if (!mobileReaderOpen) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && window.innerWidth < 1024) {
        setMobileReaderOpen(false);
      }
    }

    function handleResize() {
      if (window.innerWidth >= 1024) {
        document.body.style.overflow = '';
      } else {
        document.body.style.overflow = 'hidden';
      }
    }

    handleResize();
    window.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', handleResize);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', handleResize);
    };
  }, [mobileReaderOpen]);

  const filteredRecords = useMemo(() => {
    const q = listSearchQuery.trim().toLowerCase();
    if (!q) return records;
    return records.filter((rec) => {
      const display = getDisplayTitle(rec, copy.untitledClassLabel).toLowerCase();
      const orig = (rec.originalTitle || rec.title || '').toLowerCase();
      const host = getRecordSourceHost(rec).toLowerCase();
      return display.includes(q) || orig.includes(q) || host.includes(q);
    });
  }, [records, listSearchQuery, copy.untitledClassLabel]);

  const activeRecord = useMemo(() => {
    if (!records.length) return null;
    return records.find((r) => r.id === selectedId) || records[0];
  }, [records, selectedId]);

  const activeStatus = useMemo(
    () => (activeRecord ? getRecordStatus(activeRecord) : 'complete'),
    [activeRecord],
  );

  useEffect(() => {
    setInfoPanelOpen(true);
  }, [activeRecord?.id]);

  function startEditingTitle(rec: SavedTranscriptRecord, area: 'list' | 'reader') {
    setEditingTarget({ id: rec.id, area });
    setEditingTitleValue(getDisplayTitle(rec, copy.untitledClassLabel));
  }

  function cancelEditingTitle() {
    setEditingTarget(null);
    setEditingTitleValue('');
  }

  async function saveEditedTitle(rec: SavedTranscriptRecord) {
    const trimmed = editingTitleValue.trim();
    if (!trimmed) {
      cancelEditingTitle();
      return;
    }
    const original = (rec.originalTitle || rec.title || '').trim();
    await renameTranscript(rec.id, original && trimmed === original ? null : trimmed);
    cancelEditingTitle();
    await onRefreshRecords(rec.id);
  }

  async function handleResetTitle(rec: SavedTranscriptRecord) {
    await renameTranscript(rec.id, null);
    if (editingTarget && editingTarget.id === rec.id) {
      cancelEditingTitle();
    }
    await onRefreshRecords(rec.id);
  }

  const blocks = useMemo(
    () => parseTranscriptBlocks(activeRecord?.transcript || ''),
    [activeRecord?.transcript],
  );

  const filteredBlocks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return blocks;
    return blocks.filter(
      (b) =>
        b.text.toLowerCase().includes(q) ||
        b.speaker.toLowerCase().includes(q) ||
        b.timestamp.toLowerCase().includes(q),
    );
  }, [blocks, searchQuery]);

  const wordCount = useMemo(
    () => (activeRecord ? countTranscriptWords(activeRecord.transcript) : 0),
    [activeRecord],
  );

  function getCopyText(): string {
    if (!activeRecord?.transcript) return '';
    return includeNotRecorded
      ? activeRecord.transcript.trim()
      : stripNotRecordedMarkers(activeRecord.transcript);
  }

  async function handleCopyFullTranscript() {
    const text = getCopyText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedFull(true);
      window.setTimeout(() => setCopiedFull(false), 2200);
    } catch {
      // Clipboard permission unavailable
    }
  }

  async function handleCopyAndOpenHinglishTube() {
    const text = getCopyText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAndOpening(true);
      window.setTimeout(() => {
        setCopiedAndOpening(false);
        const link = document.createElement('a');
        link.href = HINGLISH_TUBE_URL;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        link.remove();
      }, 2000);
    } catch {
      // Clipboard permission unavailable
    }
  }

  function handleDownloadTxt() {
    if (!activeRecord) return;
    const content = formatTranscriptPlainText(activeRecord, includeNotRecorded);
    const displayTitle = getDisplayTitle(activeRecord, copy.untitledClassLabel);
    const slug =
      (displayTitle || 'untitled-class')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60) || 'untitled-class';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-transcript.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function handleConfirmDelete(id: string) {
    await deleteTranscript(id);
    setConfirmDeleteId(null);
    if (records.length <= 1) {
      setMobileReaderOpen(false);
    }
    await onRefreshRecords();
  }

  return (
    <section className="w-full max-w-full py-10 lg:py-12">
      {/* Top Header */}
      <div className="flex flex-col items-start justify-between gap-4 border-b border-[#262626] pb-6 sm:flex-row sm:items-end lg:pb-7">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.75rem,4vw,2.25rem)] font-semibold leading-[1.15] tracking-[-0.025em] text-white">
            {copy.title}
          </h1>
          <p className="mt-2 max-w-3xl text-[16px] leading-[1.65] text-[#a1a1aa]">
            {copy.subtitle}
          </p>
        </div>

        {records.length > 0 && (
          <span className="shrink-0 font-mono text-xs text-[#a1a1aa] tabular-nums">
            {records.length} {copy.sessionsCountLabel}
          </span>
        )}
      </div>

      {/* Synced Notification */}
      {syncedNotice && (
        <div className="mt-6 flex items-center justify-between gap-3 rounded-[10px] border border-[#3a3a3a] border-l-[3px] border-l-white bg-[#141414] px-4 py-2 text-[15px] text-white">
          <span className="min-w-0 break-words">{copy.syncedBanner}</span>
          <button
            type="button"
            onClick={onDismissSyncedNotice}
            aria-label="Dismiss notice"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-[#a1a1aa] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Empty State */}
      {!activeRecord ? (
        <div className="mt-8 rounded-[12px] border border-[#262626] bg-[#141414] px-5 py-12 text-center sm:mt-10 sm:px-6 sm:py-16">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[10px] border border-[#2e2e2e] bg-[#0b0b0b] text-[#a1a1aa]">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-5 text-xl font-semibold tracking-[-0.015em] text-white">
            {copy.emptyTitle}
          </h2>
          <p className="mx-auto mt-2.5 max-w-xl text-[16px] leading-[1.65] text-[#a1a1aa]">
            {copy.emptySubtitle}
          </p>
          <div className="mt-7 flex flex-col items-center justify-center gap-3">
            <button
              type="button"
              onClick={onDownloadExtension}
              className="inline-flex min-h-[48px] w-full max-w-xs cursor-pointer items-center justify-center gap-2 rounded-[8px] bg-white px-5 py-3 text-[15px] font-semibold text-[#0b0b0b] transition-colors hover:bg-[#e4e4e7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{copy.emptyDownloadCta}</span>
            </button>
            <p className="desktop-only-notice max-w-md rounded-[8px] border border-[#262626] bg-[#0b0b0b] px-4 py-3 text-left text-[14px] leading-[1.6] text-[#d4d4d8]">
              {copy.mobileExtensionNotice}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid w-full grid-cols-1 items-start gap-6 lg:mt-7 lg:grid-cols-12">
          {/* LEFT SIDEBAR: Saved Class Transcripts List (shown first on mobile/tablet) */}
          <aside className="min-w-0 lg:sticky lg:top-24 lg:col-span-4 xl:col-span-3">
            <div className="overflow-hidden rounded-[12px] border border-[#262626] bg-[#141414]">
              <div className="space-y-2.5 border-b border-[#262626] px-4 py-3.5">
                <span className="block text-xs font-semibold tracking-[0.12em] text-[#a1a1aa] uppercase">
                  {copy.historyTitle}
                </span>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#71717a]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={listSearchQuery}
                    onChange={(e) => setListSearchQuery(e.target.value)}
                    placeholder={copy.historySearchPlaceholder}
                    className="w-full rounded-[7px] border border-[#262626] bg-[#0b0b0b] py-1.5 pr-7 pl-8 text-xs text-white placeholder-[#71717a] outline-none transition-colors focus:border-[#52525b]"
                  />
                  {listSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setListSearchQuery('')}
                      aria-label={copy.clearSearch}
                      className="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer p-1 text-[#71717a] hover:text-white"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <div className="divide-y divide-[#222222] lg:max-h-[72vh] lg:overflow-y-auto">
                {filteredRecords.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-[#71717a]">
                    {copy.noMatchesText}
                  </div>
                ) : (
                  filteredRecords.map((rec) => {
                    const isSelected = rec.id === activeRecord.id;
                    const displayTitle = getDisplayTitle(rec, copy.untitledClassLabel);
                    const sourceHost = getRecordSourceHost(rec);
                    const isEditingList =
                      editingTarget?.id === rec.id && editingTarget.area === 'list';
                    const isCustomized = Boolean(rec.customTitle && rec.customTitle.trim());
                    return (
                      <div
                        key={rec.id}
                        className={`p-4 transition-colors ${
                          isSelected
                            ? 'bg-[#1a1a1a] lg:border-l-2 lg:border-l-white'
                            : 'hover:bg-[#171717]'
                        }`}
                      >
                        {isEditingList ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editingTitleValue}
                              autoFocus
                              onChange={(e) => setEditingTitleValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  saveEditedTitle(rec);
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  cancelEditingTitle();
                                }
                              }}
                              className="w-full rounded-[7px] border border-[#52525b] bg-[#0b0b0b] px-2.5 py-1.5 text-[14px] font-medium text-white outline-none focus:border-white"
                            />
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => saveEditedTitle(rec)}
                                className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[6px] bg-white px-2.5 py-1 text-xs font-semibold text-[#0b0b0b] hover:bg-[#e4e4e7]"
                              >
                                <Check className="h-3 w-3" aria-hidden="true" />
                                <span>{copy.saveTitleLabel}</span>
                              </button>
                              <button
                                type="button"
                                onClick={cancelEditingTitle}
                                className="inline-flex min-h-[32px] cursor-pointer items-center rounded-[6px] border border-[#2e2e2e] px-2.5 py-1 text-xs text-[#a1a1aa] hover:text-white"
                              >
                                {copy.cancelLabel}
                              </button>
                              {isCustomized && (
                                <button
                                  type="button"
                                  onClick={() => handleResetTitle(rec)}
                                  className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 px-1.5 text-[11px] text-[#71717a] hover:text-white"
                                >
                                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                  <span>{copy.resetTitleLabel}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onSelectId(rec.id);
                                setConfirmDeleteId(null);
                                setSearchQuery('');
                                setMobileReaderOpen(true);
                              }}
                              className="min-h-[44px] min-w-0 flex-1 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                            >
                              <div className="line-clamp-2 break-words text-[15px] font-semibold leading-snug text-white">
                                {displayTitle}
                              </div>
                              {sourceHost && (
                                <div className="mt-0.5 truncate text-[12px] text-[#71717a]">
                                  {sourceHost}
                                </div>
                              )}
                              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-[#a1a1aa] tabular-nums">
                                <span>
                                  {new Date(rec.createdAt).toLocaleDateString(undefined, {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                  })}
                                </span>
                                {rec.durationSeconds > 0 && (
                                  <>
                                    <span>·</span>
                                    <span className="inline-flex items-center gap-1">
                                      <Clock className="h-3 w-3" aria-hidden="true" />
                                      {formatSecondsClock(rec.durationSeconds)}
                                    </span>
                                  </>
                                )}
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                startEditingTitle(rec, 'list');
                              }}
                              aria-label={`${copy.renameTitleAria}: ${displayTitle}`}
                              title={copy.renameTitleAria}
                              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-[#71717a] transition-colors hover:bg-[#222222] hover:text-white"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                        {!isEditingList && isCustomized && (
                          <button
                            type="button"
                            onClick={() => handleResetTitle(rec)}
                            className="mt-1 inline-flex cursor-pointer items-center gap-1 text-[11px] text-[#71717a] transition-colors hover:text-white"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            <span>{copy.resetTitleLabel}</span>
                          </button>
                        )}

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-[5px] border px-2 py-0.5 text-[11px] font-medium ${
                              getRecordStatus(rec) === 'incomplete'
                                ? 'border-[#5a4119] bg-[#1b150c] text-[#fde68a]'
                                : 'border-[#2e2e2e] bg-[#0b0b0b] text-[#d4d4d8]'
                            }`}
                          >
                            {getRecordStatus(rec) === 'incomplete'
                              ? copy.statusIncomplete
                              : copy.statusComplete}
                          </span>
                          <span className="inline-flex items-center rounded-[5px] border border-[#262626] bg-[#0b0b0b] px-2 py-0.5 text-[11px] font-medium text-[#a1a1aa]">
                            {rec.language === 'english' ? 'English' : 'Hinglish'}
                          </span>
                        </div>

                        {confirmDeleteId === rec.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(rec.id)}
                              className="inline-flex min-h-[44px] cursor-pointer items-center px-2 text-xs font-semibold text-[#fca5a5] hover:text-white"
                            >
                              {copy.confirmDeleteLabel}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="inline-flex min-h-[44px] cursor-pointer items-center px-2 text-xs text-[#a1a1aa] hover:text-white"
                            >
                              {copy.cancelLabel}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rec.id)}
                            aria-label={`${copy.deleteLabel} ${displayTitle}`}
                            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 px-2 text-xs text-[#71717a] transition-colors hover:text-[#fca5a5]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{copy.deleteLabel}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
                )}
              </div>
            </div>
          </aside>

          {/* MAIN READING PANE: Full-screen modal/view on mobile/tablet, side-by-side on desktop */}
          <div
            className={`${
              mobileReaderOpen
                ? 'fixed inset-0 z-40 flex flex-col overflow-y-auto bg-[#0b0b0b]'
                : 'hidden'
            } min-w-0 lg:static lg:inset-auto lg:z-auto lg:col-span-8 lg:block lg:overflow-visible lg:bg-transparent xl:col-span-9`}
          >
            {/* Mobile/Tablet Sticky Back Bar */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#262626] bg-[#0b0b0b]/95 px-4 py-2.5 backdrop-blur-md lg:hidden">
              <button
                type="button"
                onClick={() => setMobileReaderOpen(false)}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[8px] border border-[#262626] bg-[#141414] px-3.5 py-2 text-[15px] font-medium text-white transition-colors hover:border-[#3f3f46] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{copy.backToListButton}</span>
              </button>
            </div>

            <div className="w-full min-w-0 flex-1 bg-[#141414] lg:overflow-hidden lg:rounded-[12px] lg:border lg:border-[#262626]">
              {/* Lecture Metadata & Action Bar */}
              <div className="border-b border-[#262626] px-4 py-5 sm:px-6">
                <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-start">
                  <div className="min-w-0 flex-1">
                    {editingTarget?.id === activeRecord.id &&
                    editingTarget.area === 'reader' ? (
                      <div className="space-y-2.5">
                        <input
                          type="text"
                          value={editingTitleValue}
                          autoFocus
                          onChange={(e) => setEditingTitleValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              saveEditedTitle(activeRecord);
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              cancelEditingTitle();
                            }
                          }}
                          className="w-full max-w-2xl rounded-[8px] border border-[#52525b] bg-[#0b0b0b] px-3 py-2 text-lg font-semibold text-white outline-none focus:border-white sm:text-xl"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => saveEditedTitle(activeRecord)}
                            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[7px] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0b0b0b] hover:bg-[#e4e4e7]"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{copy.saveTitleLabel}</span>
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditingTitle}
                            className="inline-flex min-h-[36px] cursor-pointer items-center rounded-[7px] border border-[#2e2e2e] px-3.5 py-1.5 text-xs text-[#a1a1aa] hover:text-white"
                          >
                            {copy.cancelLabel}
                          </button>
                          {Boolean(activeRecord.customTitle && activeRecord.customTitle.trim()) && (
                            <button
                              type="button"
                              onClick={() => handleResetTitle(activeRecord)}
                              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 px-2 text-xs text-[#a1a1aa] hover:text-white"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              <span>{copy.resetTitleLabel}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="flex flex-wrap items-start gap-2">
                          <h2 className="min-w-0 break-words text-xl font-semibold leading-snug tracking-[-0.015em] text-white sm:text-2xl">
                            {getDisplayTitle(activeRecord, copy.untitledClassLabel)}
                          </h2>
                          <button
                            type="button"
                            onClick={() => startEditingTitle(activeRecord, 'reader')}
                            aria-label={copy.renameTitleAria}
                            title={copy.renameTitleAria}
                            className="mt-0.5 inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-[#71717a] transition-colors hover:bg-[#222222] hover:text-white"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          {Boolean(activeRecord.customTitle && activeRecord.customTitle.trim()) && (
                            <button
                              type="button"
                              onClick={() => handleResetTitle(activeRecord)}
                              className="mt-1 inline-flex cursor-pointer items-center gap-1 text-xs text-[#71717a] transition-colors hover:text-white"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              <span>{copy.resetTitleLabel}</span>
                            </button>
                          )}
                        </div>
                        {getRecordSourceHost(activeRecord) && (
                          <div className="mt-1 text-xs text-[#71717a]">
                            {getRecordSourceHost(activeRecord)}
                          </div>
                        )}
                      </div>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#a1a1aa]">
                      <span>
                        {new Date(activeRecord.createdAt).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                      {activeRecord.durationSeconds > 0 && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {formatSecondsClock(activeRecord.durationSeconds)}
                          </span>
                        </>
                      )}
                      <span>·</span>
                      <span className="font-mono tabular-nums">
                        {wordCount.toLocaleString()} {copy.wordsLabel}
                      </span>
                      <span>·</span>
                      <span
                        className={`inline-flex items-center rounded-[5px] border px-2 py-0.5 text-[11px] font-medium ${
                          activeStatus === 'incomplete'
                            ? 'border-[#5a4119] bg-[#1b150c] text-[#fde68a]'
                            : 'border-[#2e2e2e] bg-[#0b0b0b] text-[#d4d4d8]'
                        }`}
                      >
                        {activeStatus === 'incomplete'
                          ? copy.statusIncomplete
                          : copy.statusComplete}
                      </span>
                      <span className="inline-flex items-center rounded-[5px] border border-[#262626] bg-[#0b0b0b] px-2 py-0.5 text-[11px] font-medium text-[#a1a1aa]">
                        {activeRecord.language === 'english' ? 'English' : 'Hinglish'}
                      </span>
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#71717a]">
                      {activeStatus === 'incomplete'
                        ? copy.incompleteCopyHint
                        : copy.readyForHinglishTube}
                    </p>
                  </div>

                  <div className="flex w-full shrink-0 flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                    <button
                      type="button"
                      onClick={handleCopyFullTranscript}
                      className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 text-center sm:whitespace-nowrap rounded-[8px] bg-white px-5 py-2.5 text-[15px] font-semibold text-[#0b0b0b] transition-colors duration-200 hover:bg-[#e4e4e7] active:bg-[#d4d4d8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:w-auto sm:text-sm"
                    >
                      {copiedFull ? (
                        <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {copiedFull ? copy.copiedFullButton : copy.copyFullButton}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyAndOpenHinglishTube}
                      className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 text-center sm:whitespace-nowrap rounded-[8px] border border-[#2e2e2e] bg-[#0b0b0b] px-4 py-2.5 text-[15px] font-medium text-white transition-colors duration-200 hover:border-[#3f3f46] hover:bg-[#1a1a1a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:w-auto sm:text-sm"
                    >
                      {copiedAndOpening ? (
                        <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {copiedAndOpening
                          ? copy.copiedShortButton
                          : copy.copyAndOpenButton}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadTxt}
                      className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 text-center sm:whitespace-nowrap rounded-[8px] border border-[#2e2e2e] bg-[#0b0b0b] px-4 py-2.5 text-[15px] font-medium text-white transition-colors duration-200 hover:border-[#3f3f46] hover:bg-[#1a1a1a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:w-auto sm:text-sm"
                    >
                      <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{copy.downloadTxtButton}</span>
                    </button>
                  </div>
                </div>

                {/* Search Transcript Input + Include not-recorded toggle */}
                <div className="mt-5 w-full space-y-3">
                  <div className="relative w-full">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#71717a]"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={copy.searchPlaceholder}
                      aria-label={copy.searchPlaceholder}
                      className="min-h-[44px] w-full rounded-[8px] border border-[#262626] bg-[#0b0b0b] py-2.5 pr-4 pl-10 text-[16px] text-white placeholder:text-[#71717a] transition-colors focus:border-[#52525b] focus:outline-none sm:text-sm"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-[#d4d4d8] select-none">
                      <input
                        type="checkbox"
                        checked={includeNotRecorded}
                        onChange={(e) => setIncludeNotRecorded(e.target.checked)}
                        className="h-4 w-4 shrink-0 cursor-pointer accent-white"
                      />
                      <span>{copy.includeNotRecordedLabel}</span>
                    </label>
                    {searchQuery && (
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-[#a1a1aa] tabular-nums">
                          {filteredBlocks.length} {copy.matchesLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="inline-flex min-h-[44px] cursor-pointer items-center rounded-[6px] border border-[#2e2e2e] bg-[#0b0b0b] px-4 py-1.5 text-xs font-medium text-[#d4d4d8] hover:border-[#3f3f46] hover:text-white"
                        >
                          {copy.clearSearch}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* E2: Dismissible Recording Details Panel */}
              {infoPanelOpen && (
                <div
                  className={`mx-4 mt-4 rounded-[10px] border px-4 py-3 sm:mx-6 ${
                    activeStatus === 'incomplete'
                      ? 'border-[#5a4119] bg-[#17130d]'
                      : 'border-[#262626] bg-[#0f0f0f]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-2.5 text-sm">
                      <div className="font-semibold text-white">
                        {copy.infoPanelTitle}
                      </div>
                      <p
                        className={`leading-relaxed ${
                          activeStatus === 'incomplete'
                            ? 'text-[#fde68a]'
                            : 'text-[#d4d4d8]'
                        }`}
                      >
                        {activeStatus === 'incomplete'
                          ? `${copy.incompleteNoticePrefix} ${formatHMS(
                              activeRecord.lastRecordedTime ||
                                activeRecord.durationSeconds ||
                                0,
                            )}${copy.incompleteNoticeSuffix}`
                          : copy.completeNotice}
                      </p>

                      <div className="grid grid-cols-1 gap-2 pt-1 text-xs sm:grid-cols-2">
                        <div>
                          <div className="font-medium text-[#a1a1aa]">
                            {copy.recordedRangesLabel}
                          </div>
                          <div className="mt-1 space-y-1 font-mono text-[#e4e4e7] tabular-nums">
                            {activeRecord.recordedRanges &&
                            activeRecord.recordedRanges.length > 0 ? (
                              activeRecord.recordedRanges.map((rng, idx) => (
                                <div key={`${rng.from}-${rng.to}-${idx}`}>
                                  {formatHMS(rng.from)} - {formatHMS(rng.to)}
                                </div>
                              ))
                            ) : activeRecord.durationSeconds > 0 ? (
                              <div>
                                00:00:00 - {formatHMS(activeRecord.durationSeconds)}
                              </div>
                            ) : (
                              <div className="text-[#71717a]">{copy.noGapsLabel}</div>
                            )}
                          </div>
                        </div>

                        <div>
                          <div className="font-medium text-[#a1a1aa]">
                            {copy.notRecordedRangesLabel}
                          </div>
                          <div className="mt-1 space-y-1 font-mono text-[#d4d4d8] tabular-nums">
                            {activeRecord.gaps && activeRecord.gaps.length > 0 ? (
                              activeRecord.gaps.map((gap: RecordingGap, idx: number) => (
                                <div key={`${gap.type}-${gap.from}-${gap.to}-${idx}`}>
                                  {formatHMS(gap.from)} - {formatHMS(gap.to)}{' '}
                                  <span className="font-sans text-[#a1a1aa]">
                                    ({copy.gapReasons[gap.type] || gap.type})
                                  </span>
                                </div>
                              ))
                            ) : (
                              <div className="font-sans text-[#71717a]">
                                {copy.noGapsLabel}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {activeRecord.pendingChunks &&
                        activeRecord.pendingChunks.length > 0 && (
                          <div className="pt-1 text-xs">
                            <div className="font-medium text-[#fbbf24]">
                              {copy.pendingPartsLabel}
                            </div>
                            <div className="mt-1 space-y-1 font-mono text-[#fde68a] tabular-nums">
                              {activeRecord.pendingChunks.map((ch, idx) => {
                                const start = ch.videoStartSec || 0;
                                const end =
                                  ch.videoEndSec && ch.videoEndSec > start
                                    ? ch.videoEndSec
                                    : start + (ch.expectedDurationSec || 900);
                                return (
                                  <div key={`${ch.chunkIndex}-${idx}`}>
                                    {formatHMS(start)} - {formatHMS(end)}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setInfoPanelOpen(false)}
                      aria-label={copy.closeInfoPanelAria}
                      className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-[#a1a1aa] transition-colors hover:bg-[#1a1a1a] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              {/* Verbatim Transcript Paragraphs */}
              <div className="mt-4 divide-y divide-[#222222] border-t border-[#222222] pb-8 lg:pb-0">
                {filteredBlocks.length === 0 ? (
                  <div className="px-4 py-14 text-center text-[16px] text-[#a1a1aa] sm:px-6">
                    {copy.noMatchesText}
                  </div>
                ) : (
                  filteredBlocks.map((block) =>
                    block.isNotRecordedMarker ? (
                      <div
                        key={block.id}
                        className="min-w-0 bg-[#101010] px-4 py-3 sm:px-6"
                      >
                        <p className="break-words font-mono text-xs leading-relaxed text-[#8a8a93] tabular-nums [overflow-wrap:anywhere]">
                          <span className="mr-2 text-[#6b6b73]">
                            [{block.timestamp}]
                          </span>
                          {highlightText(block.text, searchQuery)}
                        </p>
                      </div>
                    ) : (
                      <div
                        key={block.id}
                        className="min-w-0 px-4 py-5 transition-colors hover:bg-[#171717] sm:px-6"
                      >
                        <div className="mb-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <span className="font-mono text-xs font-medium text-[#71717a] tabular-nums">
                            [{block.timestamp}]
                          </span>
                          <span className="text-xs font-semibold text-[#d4d4d8]">
                            {block.speaker}
                          </span>
                        </div>
                        <p className="break-words whitespace-pre-line text-[16px] leading-[1.75] text-[#e4e4e7] [overflow-wrap:anywhere]">
                          {highlightText(block.text, searchQuery)}
                        </p>
                      </div>
                    ),
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
