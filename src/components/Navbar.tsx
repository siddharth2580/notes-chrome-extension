import { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { Language, PageView, TranslationContent } from '../content/translations';

interface NavbarProps {
  language: Language;
  activePage: PageView;
  savedCount: number;
  nav: TranslationContent['nav'];
  onChangeLanguage: (lang: Language) => void;
  onNavigatePage: (page: PageView) => void;
  onNavigateSection: (sectionId: 'features' | 'hinglishtube' | 'install-guide') => void;
}

export function Navbar({
  language,
  activePage,
  savedCount,
  nav,
  onChangeLanguage,
  onNavigatePage,
  onNavigateSection,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    function handleOutsidePointer(event: MouseEvent | TouchEvent) {
      if (
        headerRef.current &&
        event.target instanceof Node &&
        !headerRef.current.contains(event.target)
      ) {
        setMenuOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }

    function handleResize() {
      if (window.innerWidth >= 900) {
        setMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handleOutsidePointer);
    document.addEventListener('touchstart', handleOutsidePointer, { passive: true });
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', handleResize);

    return () => {
      document.removeEventListener('mousedown', handleOutsidePointer);
      document.removeEventListener('touchstart', handleOutsidePointer);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', handleResize);
    };
  }, [menuOpen]);

  function handleMobilePage(page: PageView) {
    setMenuOpen(false);
    onNavigatePage(page);
  }

  function handleMobileSection(sectionId: 'features' | 'hinglishtube' | 'install-guide') {
    setMenuOpen(false);
    onNavigateSection(sectionId);
  }

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-30 w-full border-b border-[#262626] bg-[#0b0b0b]/95 backdrop-blur-md"
    >
      <div className="flex min-h-[64px] w-full max-w-full items-center justify-between gap-2 px-[16px] py-2 md:px-[24px] lg:px-[48px] min-[900px]:gap-4">
        <button
          type="button"
          onClick={() => handleMobilePage('home')}
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-[8px] pr-2 text-lg font-bold tracking-[-0.025em] text-white transition-opacity duration-200 hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-[#2e2e2e] bg-[#141414] text-xs font-bold text-white"
          >
            N
          </span>
          <span>Notes</span>
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-3 text-[13px] font-medium min-[900px]:flex lg:gap-5 lg:text-sm xl:gap-7"
        >
          <button
            type="button"
            onClick={() => onNavigatePage('home')}
            className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center whitespace-nowrap px-1 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              activePage === 'home'
                ? 'text-white'
                : 'text-[#a1a1aa] hover:text-white'
            }`}
          >
            {nav.home}
          </button>
          <button
            type="button"
            onClick={() => onNavigatePage('transcripts')}
            className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap px-1 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              activePage === 'transcripts'
                ? 'text-white'
                : 'text-[#a1a1aa] hover:text-white'
            }`}
          >
            <span>{nav.savedTranscripts}</span>
            {savedCount > 0 && (
              <span className="font-mono text-[11px] text-[#71717a] tabular-nums">
                ({savedCount})
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('features')}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center whitespace-nowrap px-1 text-[#a1a1aa] transition-colors duration-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {nav.features}
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('install-guide')}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center whitespace-nowrap px-1 text-[#a1a1aa] transition-colors duration-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {nav.installGuide}
          </button>
          <button
            type="button"
            onClick={() => onNavigatePage('about')}
            className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center whitespace-nowrap px-1 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              activePage === 'about'
                ? 'text-white'
                : 'text-[#a1a1aa] hover:text-white'
            }`}
          >
            {nav.about}
          </button>
          <button
            type="button"
            onClick={() => onNavigatePage('faq')}
            className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center whitespace-nowrap px-1 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              activePage === 'faq'
                ? 'text-white'
                : 'text-[#a1a1aa] hover:text-white'
            }`}
          >
            {nav.faq}
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('hinglishtube')}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center whitespace-nowrap px-1 text-[#a1a1aa] transition-colors duration-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {nav.hinglishTube}
          </button>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <div
            role="group"
            aria-label="Language switch"
            className="inline-flex shrink-0 items-center rounded-[8px] border border-[#2e2e2e] bg-[#1a1a1a] p-[2px]"
          >
            <button
              type="button"
              onClick={() => onChangeLanguage('en')}
              aria-pressed={language === 'en'}
              className={`inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center whitespace-nowrap rounded-[6px] px-2.5 text-xs font-semibold tracking-wide transition-colors duration-[250ms] ease-in-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                language === 'en'
                  ? 'bg-[#000000] text-white'
                  : 'bg-transparent text-[#a1a1aa] hover:text-white'
              }`}
            >
              EN
            </button>

            <span
              aria-hidden="true"
              className="mx-[1px] h-4 w-[1px] shrink-0 bg-[#2e2e2e]"
            />

            <button
              type="button"
              onClick={() => onChangeLanguage('hi')}
              aria-pressed={language === 'hi'}
              className={`inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center whitespace-nowrap rounded-[6px] px-2.5 text-xs font-semibold tracking-wide transition-colors duration-[250ms] ease-in-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                language === 'hi'
                  ? 'bg-[#000000] text-white'
                  : 'bg-transparent text-[#a1a1aa] hover:text-white'
              }`}
            >
              HI
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[8px] border border-[#2e2e2e] bg-[#141414] text-white transition-colors duration-200 hover:border-[#3f3f46] hover:bg-[#1a1a1a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white min-[900px]:hidden"
          >
            {menuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Full-Width Dropdown Drawer (below 900px) */}
      {menuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Mobile navigation"
          className="absolute inset-x-0 top-full max-h-[calc(100dvh-64px)] w-full overflow-y-auto border-b border-[#262626] bg-[#0b0b0b] px-[16px] py-3 shadow-2xl md:px-[24px] min-[900px]:hidden"
        >
          <ul className="flex flex-col divide-y divide-[#1f1f1f]">
            <li>
              <button
                type="button"
                onClick={() => handleMobilePage('home')}
                className={`flex min-h-[48px] w-full cursor-pointer items-center justify-between px-2 text-left text-[16px] font-medium transition-colors ${
                  activePage === 'home'
                    ? 'text-white'
                    : 'text-[#a1a1aa] hover:text-white'
                }`}
              >
                <span>{nav.home}</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => handleMobilePage('transcripts')}
                className={`flex min-h-[48px] w-full cursor-pointer items-center justify-between px-2 text-left text-[16px] font-medium transition-colors ${
                  activePage === 'transcripts'
                    ? 'text-white'
                    : 'text-[#a1a1aa] hover:text-white'
                }`}
              >
                <span>{nav.savedTranscripts}</span>
                {savedCount > 0 && (
                  <span className="font-mono text-xs text-[#a1a1aa] tabular-nums">
                    ({savedCount})
                  </span>
                )}
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => handleMobileSection('features')}
                className="flex min-h-[48px] w-full cursor-pointer items-center px-2 text-left text-[16px] font-medium text-[#a1a1aa] transition-colors hover:text-white"
              >
                {nav.features}
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => handleMobileSection('install-guide')}
                className="flex min-h-[48px] w-full cursor-pointer items-center px-2 text-left text-[16px] font-medium text-[#a1a1aa] transition-colors hover:text-white"
              >
                {nav.installGuide}
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => handleMobilePage('about')}
                className={`flex min-h-[48px] w-full cursor-pointer items-center px-2 text-left text-[16px] font-medium transition-colors ${
                  activePage === 'about'
                    ? 'text-white'
                    : 'text-[#a1a1aa] hover:text-white'
                }`}
              >
                {nav.about}
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => handleMobilePage('faq')}
                className={`flex min-h-[48px] w-full cursor-pointer items-center px-2 text-left text-[16px] font-medium transition-colors ${
                  activePage === 'faq'
                    ? 'text-white'
                    : 'text-[#a1a1aa] hover:text-white'
                }`}
              >
                {nav.faq}
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => handleMobileSection('hinglishtube')}
                className="flex min-h-[48px] w-full cursor-pointer items-center px-2 text-left text-[16px] font-medium text-[#a1a1aa] transition-colors hover:text-white"
              >
                {nav.hinglishTube}
              </button>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
