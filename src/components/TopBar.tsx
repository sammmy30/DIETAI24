import { BarChart3, BookOpen, Camera, Home } from 'lucide-react';

export type AppPage = 'home' | 'scanner' | 'journal' | 'analytics';

interface TopBarProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
}

const NAV_ITEMS: Array<{ id: AppPage; label: string; mobileLabel: string }> = [
  { id: 'home', label: 'Home', mobileLabel: 'Home' },
  { id: 'scanner', label: 'Scanner', mobileLabel: 'Scan' },
  { id: 'journal', label: 'Journal', mobileLabel: 'Journal' },
  { id: 'analytics', label: 'Analytics', mobileLabel: 'Insights' },
];

export function TopBar({ activePage, onNavigate }: TopBarProps) {
  return (
    <>
      <header className="sticky top-0 z-30 bg-[#FAF8F3]/95 backdrop-blur-md border-b border-[#D9E6DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="font-display text-xl font-extrabold tracking-tight text-[#1B4332] whitespace-nowrap shrink-0 flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332] rounded-md cursor-pointer"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <circle cx="12" cy="12" r="10" fill="#1B4332" />
              <path
                d="M7.5 13.5C7.5 10.2 10.2 7.5 15.5 7.5C15.5 12.8 12.8 15.5 9.5 15.5C8.5 15.5 7.8 14.9 7.5 13.5Z"
                fill="#E7F1EA"
              />
              <path
                d="M9 16.5L13 11.5"
                stroke="#1B4332"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <span>DIETAI24</span>
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332] ${
                    isActive
                      ? 'text-[#1B4332] border-[#1B4332] font-semibold'
                      : 'text-[#52635A] border-transparent hover:text-[#18241E] hover:border-[#749C8C]/50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="px-4 py-2.5 min-h-[40px] rounded-xl bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#143326] transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332]"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              <span>Scan My Meal</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom tab navigation (<= 15% of 844px viewport) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#D9E6DC] h-16 px-2 grid grid-cols-4 items-center"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activePage === item.id;
          const Icon =
            item.id === 'home'
              ? Home
              : item.id === 'scanner'
                ? Camera
                : item.id === 'journal'
                  ? BookOpen
                  : BarChart3;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center rounded-lg transition-colors cursor-pointer ${
                isActive ? 'text-[#1B4332] font-semibold' : 'text-[#52635A]'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] leading-tight mt-0.5 whitespace-nowrap">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
