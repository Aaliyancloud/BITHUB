import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import { BiteHubWordmark } from './BiteHubWordmark';

interface CustomerNavbarProps {
  cartCount: number;
  onOpenCart: () => void;
  onNavigate: (view: 'landing' | 'tracker', sectionId?: string) => void;
  activeView: 'landing' | 'tracker';
}

export function CustomerNavbar({ cartCount, onOpenCart, onNavigate, activeView }: CustomerNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLink = (view: 'landing' | 'tracker', sectionId?: string) => {
    setMobileOpen(false);
    onNavigate(view, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#111111]/95 border-b border-[#D4AF37]/20 no-print">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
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

        {/* Zone 3: Visible cart button + mobile drawer trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-md bg-[#D4AF37] text-[#111111] text-xs sm:text-sm font-semibold hover:bg-[#F0D98A] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0D98A]"
            aria-label={`Open order bag (${cartCount} items)`}
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Cart</span>
            <span className="font-mono-num tabular-nums">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-md border border-[#D4AF37]/30 text-[#F7F4EC] hover:bg-[#1B1B1B] cursor-pointer"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#D4AF37]/20 bg-[#111111] px-4 py-3 space-y-1">
          <button
            type="button"
            onClick={() => handleLink('landing', 'top')}
            className="w-full text-left px-3 py-3 text-sm font-medium text-[#F7F4EC] hover:bg-[#1B1B1B] rounded-md cursor-pointer"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleLink('landing', 'menu')}
            className="w-full text-left px-3 py-3 text-sm font-medium text-[#F7F4EC] hover:bg-[#1B1B1B] rounded-md cursor-pointer"
          >
            Menu
          </button>
          <button
            type="button"
            onClick={() => handleLink('landing', 'about')}
            className="w-full text-left px-3 py-3 text-sm font-medium text-[#F7F4EC] hover:bg-[#1B1B1B] rounded-md cursor-pointer"
          >
            About
          </button>
          <button
            type="button"
            onClick={() => handleLink('landing', 'contact')}
            className="w-full text-left px-3 py-3 text-sm font-medium text-[#F7F4EC] hover:bg-[#1B1B1B] rounded-md cursor-pointer"
          >
            Contact
          </button>
          <button
            type="button"
            onClick={() => handleLink('tracker')}
            className="w-full text-left px-3 py-3 text-sm font-medium text-[#F0D98A] hover:bg-[#1B1B1B] rounded-md cursor-pointer"
          >
            Track Order
          </button>
        </div>
      )}
    </header>
  );
}
