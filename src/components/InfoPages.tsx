import { useState } from 'react';
import { ArrowLeft, Check, ChevronDown } from 'lucide-react';
import {
  HINGLISH_TUBE_URL,
  type PageView,
  type TranslationContent,
} from '../content/translations';

interface InfoPagesProps {
  page: Exclude<PageView, 'home' | 'transcripts'>;
  pages: TranslationContent['pages'];
  onBackHome: () => void;
}

export function InfoPages({ page, pages, onBackHome }: InfoPagesProps) {
  const [openFaqIndices, setOpenFaqIndices] = useState<number[]>([0]);

  function toggleFaq(index: number) {
    setOpenFaqIndices((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index],
    );
  }

  return (
    <section className="w-full max-w-full py-10 md:py-12 lg:py-16">
      <button
        type="button"
        onClick={onBackHome}
        className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-[8px] border border-[#262626] bg-[#141414] px-4 py-2 text-[15px] font-medium text-[#d4d4d8] transition-colors duration-200 hover:border-[#3f3f46] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{pages.backToHome}</span>
      </button>

      {page === 'about' && (
        <div className="mt-8 w-full max-w-4xl lg:mt-10">
          <div>
            <h1 className="text-[clamp(1.75rem,4vw,3rem)] font-semibold leading-[1.15] tracking-[-0.03em] text-white [text-wrap:balance]">
              {pages.about.title}
            </h1>
            <p className="mt-4 text-[16px] leading-[1.7] text-[#a1a1aa]">
              {pages.about.subtitle}
            </p>
          </div>

          <div className="mt-8 grid w-full grid-cols-1 divide-y divide-[#262626] rounded-[12px] border border-[#262626] bg-[#141414] lg:mt-10">
            {pages.about.sections.map((sec, idx) => (
              <article key={sec.heading} className="min-w-0 p-5 sm:p-7 lg:p-8">
                <div className="font-mono text-xs font-medium text-[#71717a] tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </div>
                <h2 className="mt-2.5 text-[18px] font-semibold leading-[1.4] tracking-[-0.015em] text-white">
                  {sec.heading}
                </h2>
                <p className="mt-2.5 break-words text-[16px] leading-[1.7] text-[#a1a1aa] [overflow-wrap:anywhere]">
                  {sec.body}
                </p>
              </article>
            ))}
          </div>

          <div className="mt-8 space-y-2.5 text-[16px] leading-[1.7] text-[#a1a1aa]">
            <p>
              {pages.about.companionNotePrefix}{' '}
              <a
                href={HINGLISH_TUBE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center font-semibold text-white underline underline-offset-4 transition-colors hover:text-[#d4d4d8]"
              >
                {pages.about.companionLinkLabel}
              </a>{' '}
              {pages.about.companionNoteSuffix}
            </p>
            <p>{pages.about.shortLinkNote}</p>
          </div>
        </div>
      )}

      {page === 'terms' && (
        <div className="mt-8 w-full max-w-4xl lg:mt-10">
          <div>
            <p className="text-sm font-medium text-[#71717a]">
              {pages.lastUpdated}
            </p>
            <h1 className="mt-2 text-[clamp(1.75rem,4vw,3rem)] font-semibold leading-[1.15] tracking-[-0.03em] text-white [text-wrap:balance]">
              {pages.terms.title}
            </h1>
            <p className="mt-4 text-[16px] leading-[1.7] text-[#a1a1aa]">
              {pages.terms.subtitle}
            </p>
          </div>

          <div className="mt-8 grid w-full grid-cols-1 divide-y divide-[#262626] rounded-[12px] border border-[#262626] bg-[#141414] lg:mt-10">
            {pages.terms.sections.map((sec) => (
              <article key={sec.heading} className="min-w-0 p-5 sm:p-7 lg:p-8">
                <h2 className="text-[18px] font-semibold leading-[1.4] tracking-[-0.015em] text-white">
                  {sec.heading}
                </h2>
                <p className="mt-2.5 break-words text-[16px] leading-[1.7] text-[#a1a1aa] [overflow-wrap:anywhere]">
                  {sec.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}

      {page === 'privacy' && (
        <div className="mt-8 w-full max-w-4xl lg:mt-10">
          <div>
            <p className="text-sm font-medium text-[#71717a]">
              {pages.lastUpdated}
            </p>
            <h1 className="mt-2 text-[clamp(1.75rem,4vw,3rem)] font-semibold leading-[1.15] tracking-[-0.03em] text-white [text-wrap:balance]">
              {pages.privacy.title}
            </h1>
            <p className="mt-4 text-[16px] leading-[1.7] text-[#a1a1aa]">
              {pages.privacy.subtitle}
            </p>
          </div>

          <div className="mt-8 grid w-full grid-cols-1 gap-4 lg:mt-10">
            {pages.privacy.highlights.map((item) => (
              <div
                key={item}
                className="flex items-start gap-3 rounded-[12px] border border-[#262626] bg-[#141414] p-5 sm:p-6"
              >
                <Check
                  className="mt-1.5 h-4 w-4 shrink-0 text-white"
                  aria-hidden="true"
                />
                <p className="min-w-0 break-words text-[16px] leading-[1.7] text-[#e4e4e7]">
                  {item}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-8 grid w-full grid-cols-1 divide-y divide-[#262626] rounded-[12px] border border-[#262626] bg-[#141414] lg:mt-10">
            {pages.privacy.sections.map((sec) => (
              <article key={sec.heading} className="min-w-0 p-5 sm:p-7 lg:p-8">
                <h2 className="text-[18px] font-semibold leading-[1.4] tracking-[-0.015em] text-white">
                  {sec.heading}
                </h2>
                <p className="mt-2.5 break-words text-[16px] leading-[1.7] text-[#a1a1aa] [overflow-wrap:anywhere]">
                  {sec.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}

      {page === 'faq' && (
        <div className="mt-8 w-full max-w-4xl lg:mt-10">
          <div>
            <h1 className="text-[clamp(1.75rem,4vw,3rem)] font-semibold leading-[1.15] tracking-[-0.03em] text-white [text-wrap:balance]">
              {pages.faq.title}
            </h1>
            <p className="mt-4 text-[16px] leading-[1.7] text-[#a1a1aa]">
              {pages.faq.subtitle}
            </p>
            <div className="mt-5 rounded-[10px] border border-[#262626] bg-[#141414] px-4 py-3.5 text-[15px] leading-[1.65] text-[#d4d4d8]">
              {pages.faq.mobileNotice}
            </div>
          </div>

          <div className="mt-8 grid w-full grid-cols-1 divide-y divide-[#262626] rounded-[12px] border border-[#262626] bg-[#141414] lg:mt-10">
            {pages.faq.items.map((item, idx) => {
              const isOpen = openFaqIndices.includes(idx);

              return (
                <div key={item.question} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleFaq(idx)}
                    aria-expanded={isOpen}
                    className="flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-4 px-5 py-5 text-left transition-colors duration-200 hover:bg-[#191919] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white sm:gap-6 sm:px-7 sm:py-6 lg:px-8"
                  >
                    <span className="flex min-w-0 items-baseline gap-3 sm:gap-4">
                      <span className="shrink-0 font-mono text-xs font-medium text-[#71717a] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="min-w-0 break-words text-[18px] font-semibold leading-[1.4] tracking-[-0.015em] text-white">
                        {item.question}
                      </span>
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-5 w-5 shrink-0 text-[#a1a1aa] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-white' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-6 pl-[46px] sm:px-7 sm:pl-[58px] lg:px-8 lg:pl-[62px]">
                      <p className="break-words text-[16px] leading-[1.7] text-[#a1a1aa] [overflow-wrap:anywhere]">
                        {item.answer}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
