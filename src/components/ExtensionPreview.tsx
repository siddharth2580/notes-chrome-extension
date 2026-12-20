import { useState } from 'react';
import type { TranslationContent } from '../content/translations';

interface ExtensionPreviewProps {
  preview: TranslationContent['preview'];
}

export function ExtensionPreview({ preview }: ExtensionPreviewProps) {
  const [videoLength, setVideoLength] = useState('03:02:48');

  return (
    <div
      aria-label="Sample transcript preview"
      className="w-full min-w-0 overflow-hidden rounded-[12px] border border-[#262626] bg-[#141414]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262626] px-4 py-4 sm:px-6">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium tracking-[0.08em] text-[#71717a] uppercase">
            {preview.badgeLabel}
          </p>
          <p className="mt-1 truncate text-[15px] font-medium text-white">
            {preview.tabLabel}
          </p>
          <p className="mt-0.5 text-[13px] leading-snug text-[#a1a1aa]">
            {preview.recordingState}
          </p>
        </div>
        <div className="shrink-0 font-mono text-lg font-medium tracking-wider text-white tabular-nums">
          01:42:18
        </div>
      </div>

      <div className="border-b border-[#262626] px-4 py-4 sm:px-6">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <label
            htmlFor="preview-video-length"
            className="text-[13px] font-medium text-[#d4d4d8]"
          >
            {preview.videoLengthLabel}
          </label>
          <span className="text-[12px] text-[#71717a]">
            {preview.videoLengthDetected}
          </span>
        </div>
        <input
          id="preview-video-length"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          value={videoLength}
          onChange={(e) => setVideoLength(e.target.value)}
          placeholder={preview.videoLengthPlaceholder}
          className="min-h-[44px] w-full rounded-[8px] border border-[#262626] bg-[#0b0b0b] px-3 py-2 font-mono text-[16px] text-white tabular-nums placeholder:text-[#71717a] transition-colors focus:border-[#52525b] focus:outline-none sm:text-sm"
        />
      </div>

      <div className="space-y-4 px-4 py-5 sm:px-6 sm:py-6">
        <p className="text-[13px] font-medium text-[#a1a1aa]">
          {preview.transcriptHeading}
        </p>

        <ul className="space-y-3 text-[15px] leading-[1.6] text-[#e4e4e7]">
          {preview.sampleLines.map((line) => (
            <li key={line.time} className="flex items-baseline gap-3">
              <span className="shrink-0 font-mono text-xs text-[#71717a] tabular-nums">
                [{line.time}]
              </span>
              <span className="min-w-0 break-words">{line.text}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
