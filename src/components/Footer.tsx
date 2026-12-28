import { ExternalLink, Globe } from 'lucide-react';
import {
  HINGLISH_TUBE_URL,
  type PageView,
  type TranslationContent,
} from '../content/translations';

interface FooterProps {
  footer: TranslationContent['footer'];
  onNavigatePage: (page: PageView) => void;
  onNavigateSection: (sectionId: 'features' | 'hinglishtube' | 'install-guide') => void;
}

function InstagramIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function RedditIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0"
    >
      <circle cx="12" cy="14" r="7" />
      <circle cx="9.5" cy="13.5" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="13.5" r="0.9" fill="currentColor" stroke="none" />
      <path d="M9.5 16.5c.8.6 1.6.9 2.5.9s1.7-.3 2.5-.9" />
      <path d="M12 7l1.5-3.5L17 4.2" />
      <circle cx="18.2" cy="4.4" r="1.2" />
      <path d="M5.2 12.2a1.8 1.8 0 0 1 1.4-2.5" />
      <path d="M18.8 12.2a1.8 1.8 0 0 0-1.4-2.5" />
    </svg>
  );
}

function ThreadsIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0"
    >
      <path d="M19 12a7 7 0 1 0-2.6 5.5" />
      <path d="M15.5 12c0-2.5-1.5-4-3.5-4-2.2 0-3.8 1.7-3.8 4s1.6 4 3.8 4c1.6 0 2.9-.8 3.4-2.1" />
      <path d="M15.5 12v1.2c0 1.4.8 2.3 2 2.3 1.3 0 2-1.2 2-3.5" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0"
    >
      <path d="M4 4l16 16" />
      <path d="M20 4L4 20" />
    </svg>
  );
}

const SOCIAL_LINKS = [
  {
    label: 'Website',
    href: 'https://siddharthproduction.vercel.app/',
    icon: <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />,
  },
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/thesiddharth.in/',
    icon: <InstagramIcon />,
  },
  {
    label: 'Reddit',
    href: 'https://www.reddit.com/user/siddharthsharma01/',
    icon: <RedditIcon />,
  },
  {
    label: 'Threads',
    href: 'https://www.threads.com/@thesiddharth.in?xmt=AQG0fzpgY0KwSuFsGedN_OYrcyP2gzB7twcUXlpo2ynkIT0',
    icon: <ThreadsIcon />,
  },
  {
    label: 'X (Twitter)',
    href: 'https://x.com/siddharth_in',
    icon: <XIcon />,
  },
];

export function Footer({
  footer,
  onNavigatePage,
  onNavigateSection,
}: FooterProps) {
  return (
    <footer className="w-full max-w-full border-t border-[#2e2e2e] bg-[#121212]">
      <div className="w-full max-w-full px-[16px] pt-14 pb-12 md:px-[24px] lg:px-[48px] lg:pt-16">
        {/* Responsive Footer Grid: 1 col mobile (<640px), brand + 2x2 tablet (640-1023px), brand + 4 cols desktop (>=1024px) */}
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-x-10 sm:gap-y-8 lg:grid-cols-[minmax(260px,1.4fr)_repeat(4,minmax(130px,1fr))] lg:items-start lg:gap-x-[40px]">
          {/* Brand block */}
          <div className="min-w-0 sm:col-span-2 lg:col-span-1 lg:max-w-[380px]">
            <button
              type="button"
              onClick={() => onNavigatePage('home')}
              className="inline-flex h-7 cursor-pointer items-center gap-2.5 pr-2 text-left text-lg font-bold leading-none tracking-[-0.025em] text-white transition-opacity duration-200 hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span
                aria-hidden="true"
                className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-[#3a3a3a] bg-[#1a1a1a] text-xs font-bold text-white"
              >
                N
              </span>
              <span>Notes</span>
            </button>

            <p className="mt-3 max-w-md text-[15px] leading-[1.7] text-[#a1a1aa]">
              {footer.brandDescPrefix}
              <strong className="font-semibold text-white">
                {footer.brandDescHighlight}
              </strong>
              {footer.brandDescSuffix}
            </p>
          </div>

          {/* Column 1: EXPLORE */}
          <div className="min-w-0">
            <h3 className="flex h-7 items-center text-xs font-semibold tracking-[0.14em] text-[#e4e4e7]">
              {footer.exploreHeading}
            </h3>
            <ul className="mt-3.5 flex flex-col gap-[14px] text-[15px]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigatePage('transcripts')}
                  className="inline-flex cursor-pointer items-center text-left leading-snug text-[#e4e4e7] transition-colors duration-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {footer.links.savedTranscripts}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('features')}
                  className="inline-flex cursor-pointer items-center text-left leading-snug text-[#e4e4e7] transition-colors duration-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {footer.links.features}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('install-guide')}
                  className="inline-flex cursor-pointer items-center text-left leading-snug text-[#e4e4e7] transition-colors duration-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {footer.links.installGuide}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 2: LEGAL */}
          <div className="min-w-0">
            <h3 className="flex h-7 items-center text-xs font-semibold tracking-[0.14em] text-[#e4e4e7]">
              {footer.legalHeading}
            </h3>
            <ul className="mt-3.5 flex flex-col gap-[14px] text-[15px]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigatePage('terms')}
                  className="inline-flex cursor-pointer items-center text-left leading-snug text-[#e4e4e7] transition-colors duration-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {footer.links.terms}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigatePage('privacy')}
                  className="inline-flex cursor-pointer items-center text-left leading-snug text-[#e4e4e7] transition-colors duration-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {footer.links.privacy}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigatePage('about')}
                  className="inline-flex cursor-pointer items-center text-left leading-snug text-[#e4e4e7] transition-colors duration-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {footer.links.about}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigatePage('faq')}
                  className="inline-flex cursor-pointer items-center text-left leading-snug text-[#e4e4e7] transition-colors duration-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {footer.links.faq}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: OUR PRODUCTS */}
          <div className="min-w-0">
            <h3 className="flex h-7 items-center text-xs font-semibold tracking-[0.14em] text-[#e4e4e7]">
              {footer.ourProductsHeading}
            </h3>
            <ul className="mt-3.5 flex flex-col gap-[14px] text-[15px]">
              <li>
                <a
                  href={HINGLISH_TUBE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 leading-snug text-[#e4e4e7] transition-colors duration-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span>{footer.links.hinglishTube}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#a1a1aa]" aria-hidden="true" />
                </a>
                <p className="mt-1.5 text-xs leading-relaxed text-[#a1a1aa]">
                  {footer.ourProductsHinglishTubeDesc}
                </p>
              </li>
            </ul>
          </div>

          {/* Column 4: CONNECT (always visible on all screen sizes) */}
          <div className="min-w-0">
            <h3 className="flex h-7 items-center text-xs font-semibold tracking-[0.14em] text-[#e4e4e7]">
              {footer.connectHeading}
            </h3>
            <ul className="mt-3.5 flex flex-col gap-[14px] text-[15px]">
              {SOCIAL_LINKS.map((item) => (
                <li key={item.label}>
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2.5 leading-snug text-[#e4e4e7] transition-colors duration-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 border-t border-[#262626] pt-8">
          <div className="flex flex-col items-start justify-between gap-3 text-sm leading-relaxed text-[#a1a1aa] sm:flex-row sm:items-center">
            <p>{footer.copyright}</p>
            <p>{footer.feedbackPrompt}</p>
          </div>

          <p className="mt-6 text-center text-[15px] font-semibold tracking-[0.16em] text-[#d4d4d8] uppercase sm:text-[18px] sm:tracking-[0.25em]">
            A SIDDHARTH PRODUCTION
          </p>
        </div>
      </div>
    </footer>
  );
}
