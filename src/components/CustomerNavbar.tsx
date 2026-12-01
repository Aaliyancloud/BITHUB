import { Flame, MapPin, Pizza, ShoppingBag, Sparkles, UtensilsCrossed } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { BiteHubWordmark } from './BiteHubWordmark';

interface CustomerNavbarProps {
  cartCount: number;
  onOpenCart: () => void;
  onNavigate: (view: 'landing' | 'tracker', sectionId?: string) => void;
  activeView: 'landing' | 'tracker';
}

/**
 * Interactive real burger navigation toggle:
 * - Closed: assembled compact burger (sesame bun, tomato, lettuce, patty, bottom bun)
 * - Open: disassembles & expands layers vertically with playful rotation so users see each ingredient separate
 */
function RealBurgerToggleIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 36 36"
      className="w-7 h-7 overflow-visible"
      aria-hidden="true"
    >
      {/* Top Sesame Bun — lifts and tilts upward when open */}
      <g
        className={`transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] origin-center ${
          open ? '-translate-y-[5px] -rotate-6' : 'translate-y-0 rotate-0'
        }`}
      >
        <path
          d="M6 14 C6 7.5, 30 7.5, 30 14 Z"
          fill="#D99B38"
          stroke="#F0D98A"
          strokeWidth="1.2"
        />
        <ellipse cx="13" cy="10.8" rx="1.4" ry="0.8" fill="#F7F4EC" />
        <ellipse cx="18.5" cy="9.6" rx="1.4" ry="0.8" fill="#F7F4EC" />
        <ellipse cx="23.5" cy="11" rx="1.4" ry="0.8" fill="#F7F4EC" />
      </g>

      {/* Juicy Red Tomato Slice — separates right & slightly up when open */}
      <rect
        x="7"
        y="15.2"
        width="22"
        height="3.1"
        rx="1.5"
        fill="#D94B38"
        stroke="#F58D7E"
        strokeWidth="0.6"
        className={`transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] origin-center ${
          open ? '-translate-y-[1.8px] translate-x-[2px] rotate-[5deg]' : 'translate-y-0 translate-x-0 rotate-0'
        }`}
      />

      {/* Crisp Lettuce & Melted Gold Cheese Wave — floats cleanly in middle */}
      <path
        d="M5.5 19.8 Q10 17.6 14.5 19.8 T23.5 19.8 T30.5 19.8"
        fill="none"
        stroke="#6FA85B"
        strokeWidth="2.4"
        strokeLinecap="round"
        className={`transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] origin-center ${
          open ? 'translate-y-[1.2px] -translate-x-[1.5px] -rotate-3' : 'translate-y-0 translate-x-0 rotate-0'
        }`}
      />

      {/* Grilled Burger Patty */}
      <rect
        x="6.5"
        y="21.6"
        width="23"
        height="3.8"
        rx="1.9"
        fill="#7C3419"
        stroke="#D4AF37"
        strokeWidth="0.9"
        className={`transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] origin-center ${
          open ? 'translate-y-[3.4px] rotate-2' : 'translate-y-0 rotate-0'
        }`}
      />

      {/* Bottom Bun — lowers downward when open */}
      <path
        d="M7 26.6 H29 C29 29.8, 26.5 31, 18 31 C9.5 31, 7 29.8, 7 26.6 Z"
        fill="#C88D32"
        stroke="#F0D98A"
        strokeWidth="1.1"
        className={`transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] origin-center ${
          open ? 'translate-y-[5.6px] rotate-6' : 'translate-y-0 rotate-0'
        }`}
      />
    </svg>
  );
}

export function CustomerNavbar({ cartCount, onOpenCart, onNavigate, activeView }: CustomerNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const openScrollYRef = useRef<number>(0);

  // When mobile nav drawer is open and the user scrolls down, auto-close & re-assemble the burger
  useEffect(() => {
    if (!mobileOpen) return;
    openScrollYRef.current = window.scrollY;

    const handleScroll = () => {
      if (window.scrollY - openScrollYRef.current > 18) {
        setMobileOpen(false);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [mobileOpen]);

  const handleLink = (view: 'landing' | 'tracker', sectionId?: string) => {
    setMobileOpen(false);
    onNavigate(view, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#111111]/95 backdrop-blur-sm border-b border-[#D4AF37]/20 no-print">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleLink('landing', 'top');
          }}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-sm shrink-0"
        >
          <BiteHubWordmark size="sm" />
        </a>

        {/* Zone 2: Clean customer navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A7A7A7]" aria-label="Primary navigation">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              handleLink('landing', 'top');
            }}
            className="hover:text-[#F0D98A] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#D4AF37]"
          >
            Home
          </a>
          <a
            href="#menu"
            onClick={(e) => {
              e.preventDefault();
              handleLink('landing', 'menu');
            }}
            className="hover:text-[#F0D98A] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#D4AF37]"
          >
            Menu
          </a>
          <a
            href="#about"
            onClick={(e) => {
              e.preventDefault();
              handleLink('landing', 'about');
            }}
            className="hover:text-[#F0D98A] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#D4AF37]"
          >
            About
          </a>
          <a
            href="#contact"
            onClick={(e) => {
              e.preventDefault();
              handleLink('landing', 'contact');
            }}
            className="hover:text-[#F0D98A] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#D4AF37]"
          >
            Contact
          </a>
          <a
            href="#track"
            onClick={(e) => {
              e.preventDefault();
              handleLink('tracker');
            }}
            className={`transition-colors whitespace-nowrap shrink-0 py-1 border-b ${
              activeView === 'tracker'
                ? 'text-[#F0D98A] border-[#D4AF37]'
                : 'border-transparent hover:text-[#F0D98A] hover:border-[#D4AF37]'
            }`}
          >
            Track Order
          </a>
        </nav>

        {/* Zone 3: Fast-food styled Cart button + Real Burger Mobile Toggle */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 min-h-[42px] rounded-lg bg-[#D4AF37] border-b-[3px] border-[#9A7818] text-[#111111] text-xs sm:text-sm font-semibold hover:bg-[#F0D98A] active:translate-y-[1px] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0D98A]"
            aria-label={`Open order bag (${cartCount} items)`}
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Order Bag</span>
            <span className="font-mono-num tabular-nums">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className={`md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border transition-colors cursor-pointer ${
              mobileOpen
                ? 'bg-[#1D1B17] border-[#D4AF37] shadow-inner'
                : 'bg-[#161513] border-[#D4AF37]/35 hover:border-[#D4AF37]'
            }`}
            aria-label={mobileOpen ? 'Close navigation burger' : 'Open navigation burger'}
            aria-expanded={mobileOpen}
          >
            <RealBurgerToggleIcon open={mobileOpen} />
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#D4AF37]/25 bg-[#12110F]/98 backdrop-blur-md px-4 py-3 space-y-1.5 shadow-2xl">
          <button
            type="button"
            onClick={() => handleLink('landing', 'top')}
            className="w-full flex items-center gap-3 text-left px-3.5 py-3 min-h-[44px] text-sm font-medium text-[#F7F4EC] bg-[#181714] border border-[#2C2923] hover:border-[#D4AF37]/50 rounded-lg cursor-pointer transition-colors"
          >
            <Flame className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
            <span>Home</span>
          </button>
          <button
            type="button"
            onClick={() => handleLink('landing', 'menu')}
            className="w-full flex items-center gap-3 text-left px-3.5 py-3 min-h-[44px] text-sm font-medium text-[#F7F4EC] bg-[#181714] border border-[#2C2923] hover:border-[#D4AF37]/50 rounded-lg cursor-pointer transition-colors"
          >
            <Pizza className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
            <span>Menu</span>
          </button>
          <button
            type="button"
            onClick={() => handleLink('landing', 'about')}
            className="w-full flex items-center gap-3 text-left px-3.5 py-3 min-h-[44px] text-sm font-medium text-[#F7F4EC] bg-[#181714] border border-[#2C2923] hover:border-[#D4AF37]/50 rounded-lg cursor-pointer transition-colors"
          >
            <UtensilsCrossed className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
            <span>About Kitchen</span>
          </button>
          <button
            type="button"
            onClick={() => handleLink('landing', 'contact')}
            className="w-full flex items-center gap-3 text-left px-3.5 py-3 min-h-[44px] text-sm font-medium text-[#F7F4EC] bg-[#181714] border border-[#2C2923] hover:border-[#D4AF37]/50 rounded-lg cursor-pointer transition-colors"
          >
            <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
            <span>Contact &amp; Hours</span>
          </button>
          <button
            type="button"
            onClick={() => handleLink('tracker')}
            className="w-full flex items-center gap-3 text-left px-3.5 py-3 min-h-[44px] text-sm font-semibold text-[#111111] bg-[#D4AF37] border-b-2 border-[#9A7818] hover:bg-[#F0D98A] rounded-lg cursor-pointer transition-colors"
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Track Live Order</span>
          </button>
        </div>
      )}
    </header>
  );
}
