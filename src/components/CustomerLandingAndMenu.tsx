import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ChefHat,
  Clock,
  Flame,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  Pizza,
  Search,
  Sparkles,
  Utensils,
  UtensilsCrossed,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  scrollWithGlobalLenis,
  useCustomerScrollAnimations,
} from '../hooks/useLenisAndScrollAnimations';
import type { BusinessSettings, CafeStatus, Category, DiningTable, Product } from '../types';
import { format24To12, formatPkr, formatWhatsAppUrl } from '../utils/format';
import { Footer } from './Footer';
import { ThreeCafeAtmosphere } from './ThreeCafeAtmosphere';

interface CustomerLandingAndMenuProps {
  settings: BusinessSettings | null;
  cafeStatus: CafeStatus | null;
  categories: Category[];
  products: Product[];
  tables: DiningTable[];
  selectedTableNumber: number | null;
  qrLocked: boolean;
  scrollRequest?: { sectionId: string; nonce: number } | null;
  onSelectTable: (tableNum: number) => void;
  onSelectProduct: (product: Product) => void;
  onOpenTracker: () => void;
}

const STORY_PLATES = [
  {
    src: '/src/assets/images/cafe_evening_interior_1796136129365.jpg',
    alt: 'Warm black and gold evening dine-in lounge at BITE HUB',
    kicker: 'Dine-In Sanctuary',
    title: 'Three Intimate Tables in Adda Parmat',
    caption: 'Designed for relaxed evening dining on BWP Road, where every dish arrives hot from the kitchen to your table.',
  },
  {
    src: '/src/assets/images/cafe_shawarma_fries_platter_1796136127539.jpg',
    alt: 'Freshly grilled chicken shawarma and loaded fries platter at BITE HUB',
    kicker: 'Fire & Crisp',
    title: 'Grilled Shawarma, Paratha Rolls & Loaded Sides',
    caption: 'From crispy zinger fillets to smoky paratha rolls and seasoned wings, prepared strictly to order.',
  },
  {
    src: '/src/assets/images/dining_table_ambience_1796134147127.jpg',
    alt: 'Dine-in table service and QR ordering setup at BITE HUB',
    kicker: 'Table QR Service',
    title: 'Scan, Order & Track from Your Seat',
    caption: 'Instant QR table recognition locks your order to your table and keeps live kitchen progress at your fingertips.',
  },
];

function SafeMenuImage({
  src,
  alt,
  categoryLabel,
  className = '',
  priority = false,
}: {
  src: string | null;
  alt: string;
  categoryLabel?: string;
  className?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center gap-2 px-4 text-center bg-gradient-to-br from-[#1C1B18] via-[#151412] to-[#111111] ${className}`}
      >
        <Utensils className="w-7 h-7 text-[#D4AF37]/55" aria-hidden="true" />
        {categoryLabel && <span className="text-xs text-[#A7A7A7]">{categoryLabel}</span>}
        <span className="text-xs font-medium text-[#F7F4EC]/85 line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function CustomerLandingAndMenu({
  settings,
  cafeStatus,
  categories,
  products,
  tables,
  selectedTableNumber,
  qrLocked,
  scrollRequest,
  onSelectTable,
  onSelectProduct,
  onOpenTracker,
}: CustomerLandingAndMenuProps) {
  const [activeCategoryId, setActiveCategoryId] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const menuGridRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!scrollRequest) return;
    scrollWithGlobalLenis(scrollRequest.sectionId);
  }, [scrollRequest]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return categories
      .filter((c) => activeCategoryId === 'all' || c.id === activeCategoryId)
      .map((cat) => {
        const items = products.filter((p) => {
          if (p.category_id !== cat.id) return false;
          if (!q) return true;
          return (
            p.name.toLowerCase().includes(q) ||
            (p.description && p.description.toLowerCase().includes(q)) ||
            cat.name.toLowerCase().includes(q)
          );
        });
        return { category: cat, items };
      })
      .filter((group) => group.items.length > 0);
  }, [categories, products, activeCategoryId, searchQuery]);

  // GSAP ScrollTrigger animations coordinated with the global Lenis instance
  useCustomerScrollAnimations({
    rootRef,
    menuGridRef,
    filterKey: `${activeCategoryId}-${searchQuery.trim().toLowerCase()}-${filteredCategories.length}`,
  });

  const openHoursLabel = settings
    ? `${format24To12(settings.opening_time)} – ${format24To12(settings.closing_time)}${
        settings.closing_time_provisional ? ' (Provisional)' : ''
      }`
    : '1:00 PM – 1:30 AM';

  return (
    <div ref={rootRef} id="top" className="min-h-screen bg-[#111111] text-[#F7F4EC]">
      {/* Scroll-linked Gold Progress Bar */}
      <div
        className="gs-scroll-progress fixed top-16 left-0 right-0 h-[2px] z-30 origin-left scale-x-0 bg-gradient-to-r from-[#D4AF37] via-[#F0D98A] to-[#D4AF37] pointer-events-none no-print"
        aria-hidden="true"
      />

      {/* ==================== 1. LAYERED EDITORIAL HERO ==================== */}
      <section className="gs-hero-section relative overflow-hidden border-b border-[#D4AF37]/20">
        <ThreeCafeAtmosphere />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#111111] via-[#111111]/90 to-[#111111]/60 pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative max-w-[1200px] mx-auto px-4 sm:px-6 pt-8 pb-12 sm:pt-14 sm:pb-20 lg:pt-16 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Hero Editorial Copy */}
            <div className="gs-hero-copy-drift lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="space-y-3">
                <p className="gs-hero-stagger text-xs sm:text-sm text-[#D4AF37] tracking-[0.22em] uppercase font-medium">
                  {settings?.location_short || 'Adda Parmat, Lodhran, Punjab, Pakistan'}
                </p>

                <h1 className="gs-hero-mask font-display text-[clamp(2.6rem,5.2vw,4.75rem)] font-bold leading-[1.02] tracking-[-0.015em] text-balance text-[#F7F4EC]">
                  {settings?.business_name || 'BITE HUB'}
                  <span className="block text-[#F0D98A] italic font-semibold mt-1">
                    {settings?.tagline || 'Grab. Bite. Repeat.'}
                  </span>
                </h1>
              </div>

              <p className="gs-hero-stagger text-base sm:text-[17px] text-[#A7A7A7] max-w-xl leading-relaxed">
                Stone-baked signature pizzas, crispy zinger burgers, flame-grilled shawarma, and hot sides served fresh to your table at Adda Parmat.
              </p>

              {/* Table QR Session Banner */}
              <div className="gs-hero-stagger p-4 rounded-xl bg-[#181714]/95 border border-[#D4AF37]/30 max-w-xl space-y-2">
                {qrLocked && selectedTableNumber ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-sm font-medium text-[#F7F4EC]">
                      <Lock className="w-4 h-4 text-[#D4AF37] shrink-0" />
                      <span>
                        QR Verified Table: <strong className="text-[#F0D98A]">Table {selectedTableNumber}</strong>
                      </span>
                    </div>
                    <span className="text-xs text-[#A7A7A7]">Dine-in ordering active</span>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-sm font-medium text-[#F7F4EC]">
                        <Lock className="w-4 h-4 text-[#D4AF37] shrink-0" />
                        <span>Scan the QR code on Table 1, 2, or 3 to unlock ordering</span>
                      </div>
                      <span className="font-mono-num text-xs text-[#F0D98A] shrink-0">
                        {tables.length || 3} Tables
                      </span>
                    </div>
                    <p className="text-xs text-[#A7A7A7]">
                      Browse our menu and prepare your bag anytime. Scanning your table QR card automatically locks your table for order confirmation.
                    </p>
                  </div>
                )}
              </div>

              {/* Primary CTA + Quick Contact (Fast-Food Craft Buttons) */}
              <div className="gs-hero-stagger flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => scrollWithGlobalLenis('menu')}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[46px] rounded-lg bg-[#D4AF37] border-b-[3px] border-[#9A7818] text-[#111111] font-semibold text-sm hover:bg-[#F0D98A] active:translate-y-[1px] transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Pizza className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Explore Hot Menu</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <a
                  href={formatWhatsAppUrl(
                    settings?.whatsapp_number || '03205500511',
                    'Salam BITE HUB! I have a question about my dine-in order.'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[46px] rounded-lg bg-[#181714] border border-[#D4AF37]/40 border-b-2 border-b-[#D4AF37]/60 text-[#F7F4EC] text-sm font-medium hover:border-[#D4AF37] hover:text-[#F0D98A] active:translate-y-[1px] transition-all duration-150 whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
                  <span>WhatsApp Kitchen</span>
                </a>
              </div>

              {/* Unboxed Metadata Line */}
              <div className="gs-hero-stagger flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#A7A7A7]">
                <span className={cafeStatus?.isOpen ? 'text-[#F0D98A] font-medium' : 'text-[#A7A7A7]'}>
                  {cafeStatus?.note || 'Open for Dine-In'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{openHoursLabel} PKT</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{settings?.contact_number || '03205500511'}</span>
              </div>
            </div>

            {/* Layered Dual-Image Parallax Visual Composition */}
            <div className="lg:col-span-6 relative flex items-stretch min-h-[250px] sm:min-h-[380px] lg:min-h-[500px]">
              {/* Primary Hero Food Plate */}
              <div className="relative w-full lg:w-[88%] lg:ml-auto rounded-2xl overflow-hidden border border-[#D4AF37]/30 bg-[#1B1B1B]">
                <img
                  src="/src/assets/images/hero_bitehub_feast_1796134145682.jpg"
                  alt="Stone-baked pizza and crispy zinger burger feast at BITE HUB"
                  referrerPolicy="no-referrer"
                  decoding="async"
                  className="gs-hero-parallax-main w-full h-[112%] -mt-[4%] object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent pointer-events-none" />
                <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[#D4AF37] font-medium">
                      Kitchen Counter
                    </p>
                    <p className="font-display text-2xl font-semibold text-[#F7F4EC]">
                      Freshly Baked Daily
                    </p>
                  </div>
                  <span className="font-mono-num text-xs text-[#F0D98A]">PKR · Dine-In</span>
                </div>
              </div>

              {/* Floating Offset Secondary Frame (Visible on Mobile + Desktop with Parallax) */}
              <div className="gs-hero-parallax-float gs-hero-float-badge absolute -bottom-3 left-2 sm:-bottom-4 sm:left-0 w-32 sm:w-44 md:w-52 aspect-[4/3] rounded-xl overflow-hidden border border-[#D4AF37]/50 bg-[#111111] shadow-2xl">
                <img
                  src="/src/assets/images/cafe_stone_oven_flame_1796136127814.jpg"
                  alt="High-heat stone oven baking crust at BITE HUB"
                  referrerPolicy="no-referrer"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
                <p className="absolute bottom-2 left-2.5 text-[10px] sm:text-[11px] font-medium text-[#F0D98A]">
                  Chef Ali Shair · Oven Craft
                </p>
              </div>
            </div>
          </div>

          {/* Scroll Transition Cue */}
          <div className="mt-8 sm:mt-10 pt-5 sm:pt-6 border-t border-[#D4AF37]/15 flex items-center justify-between gap-3 text-xs text-[#A7A7A7]">
            <span className="truncate">Scroll for Chef Ali Shair&apos;s kitchen &amp; menu</span>
            <button
              type="button"
              onClick={() => scrollWithGlobalLenis('about')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181714] border border-[#D4AF37]/30 text-[#F0D98A] hover:bg-[#D4AF37] hover:text-[#111111] transition-colors cursor-pointer shrink-0"
            >
              <Flame className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Our Craft</span>
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* ==================== 2. STICKY FOOD INTRODUCTION & STORYTELLING ==================== */}
      <section
        id="about"
        className="relative bg-gradient-to-b from-[#151412] via-[#161513] to-[#111111] border-b border-[#D4AF37]/15"
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-start">
            {/* Sticky Left Narrative Column */}
            <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
              <div className="space-y-3">
                <p className="text-xs uppercase tracking-[0.22em] text-[#D4AF37] font-medium">
                  The BITE HUB Kitchen
                </p>
                <h2 className="gs-mask-reveal font-display text-3xl sm:text-4xl lg:text-[2.8rem] font-semibold leading-[1.08] text-balance text-[#F7F4EC]">
                  Artisanal Crusts &amp; Late-Night Table Hospitality
                </h2>
              </div>

              <div className="gs-scroll-line h-[1px] w-full bg-gradient-to-r from-[#D4AF37] via-[#D4AF37]/30 to-transparent" />

              <p className="gs-reveal-section text-sm sm:text-base text-[#A7A7A7] leading-relaxed">
                Led by owner <strong className="text-[#F7F4EC] font-medium">Chef Ali Shair</strong> at Adda Parmat on BWP Road near PSO Pump, BITE HUB brings stone-baked specialty pizzas, loaded fries, smoky paratha rolls, and crispy burgers to a focused 3-table dine-in setting.
              </p>

              <div className="gs-reveal-section grid grid-cols-2 gap-6 pt-2 border-t border-[#2C2923]">
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#A7A7A7]">Service Hours</p>
                  <p className="font-mono-num text-sm sm:text-base font-semibold text-[#F0D98A] mt-1">
                    {openHoursLabel}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#A7A7A7]">Host &amp; Dining</p>
                  <p className="text-sm sm:text-base font-semibold text-[#F7F4EC] mt-1">
                    Chef Ali Shair · 3 Tables
                  </p>
                </div>
              </div>

              <div className="gs-reveal-section pt-1">
                <button
                  type="button"
                  onClick={() => scrollWithGlobalLenis('menu')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg bg-[#1B1B1B] border border-[#D4AF37]/40 border-b-2 border-b-[#D4AF37] text-sm font-semibold text-[#F0D98A] hover:bg-[#D4AF37] hover:text-[#111111] active:translate-y-[1px] transition-all cursor-pointer"
                >
                  <ChefHat className="w-4 h-4" aria-hidden="true" />
                  <span>Jump to Full Menu</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrolling Visual Storytelling Plates */}
            <div className="lg:col-span-7 space-y-10 sm:space-y-14">
              {STORY_PLATES.map((plate, index) => (
                <article
                  key={plate.title}
                  className="gs-story-plate group rounded-2xl overflow-hidden bg-[#191815] border border-[#2C2923] hover:border-[#D4AF37]/45 transition-colors duration-200"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-[#111111]">
                    <img
                      src={plate.src}
                      alt={plate.alt}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="gs-story-img w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-[#191815] via-black/20 to-transparent pointer-events-none"
                      aria-hidden="true"
                    />
                    <span className="font-mono-num absolute top-4 left-4 text-xs font-semibold text-[#F0D98A] bg-[#111111]/85 px-2.5 py-1 rounded border border-[#D4AF37]/30">
                      0{index + 1}
                    </span>
                  </div>
                  <div className="p-5 sm:p-7 space-y-2">
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[#D4AF37] font-medium">
                      {plate.kicker}
                    </p>
                    <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F4EC]">
                      {plate.title}
                    </h3>
                    <p className="text-sm text-[#A7A7A7] leading-relaxed">{plate.caption}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 3. EDITORIAL MENU REDESIGN ==================== */}
      <section id="menu" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-24 space-y-8 sm:space-y-10">
        {/* Menu Section Introduction */}
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs uppercase tracking-[0.22em] text-[#D4AF37] font-medium">
                Official BITE HUB Menu
              </p>
              <h2 className="gs-mask-reveal font-display text-4xl sm:text-5xl font-semibold leading-[1.06] text-balance text-[#F7F4EC]">
                Explore Our Kitchen
              </h2>
              <p className="text-sm sm:text-base text-[#A7A7A7]">
                Select any dish to inspect available sizes, add preparation notes, and send your order straight to our kitchen.
              </p>
            </div>

            {/* Search Input */}
            <div className="relative w-full lg:w-80 shrink-0">
              <Search className="w-4 h-4 text-[#A7A7A7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pizza, zinger, shawarma..."
                aria-label="Search menu items"
                className="w-full min-h-[44px] pl-10 pr-4 rounded-lg bg-[#1B1B1B] border border-[#2C2923] text-sm text-[#F7F4EC] placeholder:text-[#A7A7A7]/60 focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="gs-scroll-line h-[1px] w-full bg-gradient-to-r from-[#D4AF37]/60 via-[#2C2923] to-transparent" />

          {/* Category Navigation Tabs (Fast-Food Craft Buttons) */}
          <div className="flex items-center gap-2 sm:gap-2.5 overflow-x-auto pb-1.5" role="tablist" aria-label="Menu categories">
            <button
              type="button"
              role="tab"
              aria-selected={activeCategoryId === 'all'}
              onClick={() => setActiveCategoryId('all')}
              className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 min-h-[42px] rounded-lg text-xs sm:text-sm font-medium transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer active:translate-y-[1px] ${
                activeCategoryId === 'all'
                  ? 'bg-[#D4AF37] border-b-[3px] border-[#9A7818] text-[#111111] font-semibold'
                  : 'bg-[#1B1B1B] text-[#A7A7A7] border border-[#2C2923] border-b-2 border-b-[#2C2923] hover:text-[#F7F4EC] hover:border-[#D4AF37]/45'
              }`}
            >
              <Utensils className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>All Menu</span>
            </button>
            {categories.map((cat) => {
              const active = activeCategoryId === cat.id;
              const CatIcon =
                cat.slug === 'signature-pizza-menu'
                  ? Pizza
                  : cat.slug === 'regular-pizza-flavours'
                    ? Flame
                    : UtensilsCrossed;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategoryId(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 min-h-[42px] rounded-lg text-xs sm:text-sm font-medium transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer active:translate-y-[1px] ${
                    active
                      ? 'bg-[#D4AF37] border-b-[3px] border-[#9A7818] text-[#111111] font-semibold'
                      : 'bg-[#1B1B1B] text-[#A7A7A7] border border-[#2C2923] border-b-2 border-b-[#2C2923] hover:text-[#F7F4EC] hover:border-[#D4AF37]/45'
                  }`}
                >
                  <CatIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{cat.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Menu Groups with Category-Specific Editorial Layouts */}
        <div ref={menuGridRef}>
          {filteredCategories.length === 0 ? (
            <div className="p-12 rounded-2xl bg-[#1B1B1B] border border-[#2C2923] text-center space-y-3">
              <p className="font-display text-2xl text-[#F7F4EC]">No matching dishes found</p>
              <p className="text-sm text-[#A7A7A7]">Try clearing your search or switching back to all categories.</p>
              {(searchQuery || activeCategoryId !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveCategoryId('all');
                  }}
                  className="mt-2 inline-flex items-center px-4 py-2 rounded-md bg-[#D4AF37] text-[#111111] text-xs font-semibold cursor-pointer"
                >
                  Reset Menu Filters
                </button>
              )}
            </div>
          ) : (
            <motion.div
              key={`${activeCategoryId}-${searchQuery.trim().toLowerCase()}`}
              initial={{ opacity: 0.92 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25 }}
              className="space-y-16"
            >
              {filteredCategories.map(({ category, items }) => {
                const isSignature = category.slug === 'signature-pizza-menu';
                const isRegular = category.slug === 'regular-pizza-flavours';
                const isSides = category.slug === 'side-orders';

                // For Signature Pizzas, feature the flagship BITE HUB SP. PIZZA (or first item) in an editorial spotlight
                const spotlightItem =
                  isSignature && items.length > 2
                    ? items.find((p) => p.name.toUpperCase().includes('BITE HUB SP')) ?? items[0]
                    : null;
                const remainingItems = spotlightItem
                  ? items.filter((p) => p.id !== spotlightItem.id)
                  : items;

                return (
                  <div key={category.id} className="gs-menu-section space-y-7">
                    {/* Category Editorial Header */}
                    <div className="space-y-3">
                      <div className="gs-menu-group-header flex flex-wrap items-baseline justify-between gap-4 py-1">
                        <div className="gs-menu-heading-parallax space-y-1 will-change-transform">
                          <span className="text-[11px] uppercase tracking-[0.22em] text-[#D4AF37] font-medium block">
                            {isSignature
                              ? 'House Creations'
                              : isRegular
                                ? 'Classic Kitchen Flavours'
                                : 'Burgers, Wraps & Platters'}
                          </span>
                          <h3 className="font-display text-3xl sm:text-4xl font-semibold text-[#F0D98A]">
                            {category.name}
                          </h3>
                        </div>
                        <span className="gs-menu-count-parallax font-mono-num text-xs text-[#A7A7A7] will-change-transform">
                          {items.length} {items.length === 1 ? 'dish' : 'dishes'}
                        </span>
                      </div>
                      <div className="gs-menu-divider h-[1px] w-full bg-gradient-to-r from-[#D4AF37]/55 via-[#2C2923] to-transparent" />
                    </div>

                    {/* Signature Spotlight Card (Editorial 2-Column Feature) */}
                    {spotlightItem && (
                      <article className="gs-menu-card group rounded-2xl bg-[#1A1916] border border-[#D4AF37]/30 hover:border-[#D4AF37]/65 transition-colors duration-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
                        <div
                          onClick={() => spotlightItem.is_available && onSelectProduct(spotlightItem)}
                          className="lg:col-span-7 relative aspect-[16/10] lg:aspect-auto lg:min-h-[320px] bg-[#111111] overflow-hidden cursor-pointer"
                        >
                          <SafeMenuImage
                            src={spotlightItem.image_url}
                            alt={spotlightItem.name}
                            categoryLabel={category.name}
                            priority
                            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent pointer-events-none lg:bg-gradient-to-r lg:from-transparent lg:to-[#1A1916]/40" />
                          <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#F0D98A] bg-[#111111]/85 px-3 py-1 rounded border border-[#D4AF37]/35">
                            <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                            <span>Signature Spotlight</span>
                          </div>
                        </div>

                        <div className="lg:col-span-5 p-4 sm:p-8 flex flex-col justify-between gap-4 sm:gap-6">
                          <div className="space-y-3 sm:space-y-4">
                            <div>
                              <p className="text-xs uppercase tracking-[0.18em] text-[#D4AF37] font-medium">
                                {category.name}
                              </p>
                              <h4 className="font-sans text-lg sm:text-2xl font-bold text-[#F7F4EC] tracking-tight mt-1">
                                {spotlightItem.name}
                              </h4>
                            </div>

                            {spotlightItem.description && (
                              <p className="text-xs sm:text-sm text-[#A7A7A7] leading-relaxed">
                                {spotlightItem.description}
                              </p>
                            )}

                            {/* Clean 4-Size Price Matrix */}
                            {spotlightItem.variants.length > 0 && (
                              <div className="grid grid-cols-2 gap-2 pt-1">
                                {spotlightItem.variants.map((v) => (
                                  <div
                                    key={v.id}
                                    className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg bg-[#111111] border border-[#2C2923] flex items-center justify-between gap-2"
                                  >
                                    <span className="text-[11px] font-medium text-[#A7A7A7]">{v.name}</span>
                                    <span className="font-mono-num text-xs font-semibold text-[#F0D98A]">
                                      {formatPkr(v.price)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={!spotlightItem.is_available}
                            onClick={() => onSelectProduct(spotlightItem)}
                            className="w-full min-h-[46px] px-5 py-3 rounded-lg bg-[#D4AF37] border-b-[3px] border-[#9A7818] text-[#111111] text-sm font-semibold hover:bg-[#F0D98A] active:translate-y-[1px] disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-150 cursor-pointer flex items-center justify-center gap-2"
                          >
                            <Pizza className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>
                              {spotlightItem.is_available ? 'Select Size & Order' : 'Currently Unavailable'}
                            </span>
                            {spotlightItem.is_available && <ArrowRight className="w-4 h-4" />}
                          </button>
                        </div>
                      </article>
                    )}

                    {/* Main Category Layout — Compact Mobile Alignment + Editorial Tablet/Desktop Grid */}
                    <div
                      className={
                        isSides
                          ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6'
                          : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6'
                      }
                    >
                      {remainingItems.map((product, idx) => {
                        const hasVariants = product.variants.length > 0;
                        const minPrice = hasVariants
                          ? Math.min(...product.variants.map((v) => v.price))
                          : product.base_price;
                        const maxPrice = hasVariants
                          ? Math.max(...product.variants.map((v) => v.price))
                          : product.base_price;
                        const FoodActionIcon = isSides ? Flame : Pizza;

                        // Asymmetric featured horizontal cards for key Side Orders on desktop/tablet
                        const isWideSideCard =
                          isSides &&
                          !searchQuery.trim() &&
                          (idx === 0 || idx === 8 || idx === 11);

                        if (isWideSideCard) {
                          return (
                            <article
                              key={product.id}
                              className={`gs-menu-card md:col-span-2 group rounded-xl bg-[#191918] border transition-colors duration-150 overflow-hidden flex flex-row sm:grid sm:grid-cols-12 items-stretch ${
                                product.is_available
                                  ? 'border-[#2C2923] hover:border-[#D4AF37]/60'
                                  : 'border-[#2C2923]/60 opacity-65'
                              }`}
                            >
                              <div
                                onClick={() => product.is_available && onSelectProduct(product)}
                                className="w-28 sm:w-auto sm:col-span-6 relative sm:aspect-auto sm:min-h-[230px] shrink-0 bg-[#111111] overflow-hidden cursor-pointer border-r sm:border-r-0 border-[#2C2923]"
                              >
                                <SafeMenuImage
                                  src={product.image_url}
                                  alt={product.name}
                                  categoryLabel={categoryMap.get(product.category_id)?.name}
                                  className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                                />
                                {!product.is_available && (
                                  <div className="absolute inset-0 bg-black/65 flex items-center justify-center p-2 text-center">
                                    <span className="px-2 py-1 rounded bg-[#111111] border border-[#2C2923] text-[10px] sm:text-xs font-semibold text-[#A7A7A7]">
                                      Unavailable
                                    </span>
                                  </div>
                                )}
                              </div>

                              <div className="flex-1 min-w-0 sm:col-span-6 p-3.5 sm:p-6 flex flex-col justify-between gap-2.5 sm:gap-4">
                                <div className="space-y-1.5 sm:space-y-2.5">
                                  <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-[#D4AF37] font-medium">
                                    <Flame className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                                    <span>House Plate</span>
                                  </div>
                                  <div className="flex items-start justify-between gap-2 sm:gap-3">
                                    <h4 className="font-sans text-sm sm:text-lg font-bold text-[#F7F4EC] leading-snug">
                                      {product.name}
                                    </h4>
                                    <span className="font-mono-num text-xs sm:text-base font-semibold text-[#F0D98A] whitespace-nowrap shrink-0">
                                      {formatPkr(minPrice)}
                                    </span>
                                  </div>
                                  {product.description ? (
                                    <p className="text-[11px] sm:text-sm text-[#A7A7A7] leading-relaxed line-clamp-2">
                                      {product.description}
                                    </p>
                                  ) : (
                                    <p className="text-[11px] sm:text-xs text-[#A7A7A7]/75 line-clamp-1 sm:line-clamp-none">
                                      Freshly prepared to order · Kitchen notes supported
                                    </p>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  disabled={!product.is_available}
                                  onClick={() => onSelectProduct(product)}
                                  className="w-full min-h-[40px] sm:min-h-[44px] px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg border border-[#D4AF37]/45 border-b-2 border-b-[#D4AF37] bg-[#111111] text-[#F0D98A] text-xs font-semibold hover:bg-[#D4AF37] hover:text-[#111111] active:translate-y-[1px] disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-150 cursor-pointer inline-flex items-center justify-center gap-1.5"
                                >
                                  <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>{product.is_available ? 'Add Bite' : 'Unavailable'}</span>
                                </button>
                              </div>
                            </article>
                          );
                        }

                        return (
                          <article
                            key={product.id}
                            className={`gs-menu-card group rounded-xl bg-[#1B1B1B] border transition-colors duration-150 flex flex-row sm:flex-col overflow-hidden ${
                              product.is_available
                                ? 'border-[#2C2923] hover:border-[#D4AF37]/55'
                                : 'border-[#2C2923]/60 opacity-65'
                            }`}
                          >
                            {/* Mobile: Compact 112px Square Thumb | Tablet/Desktop: Prominent 4:3 Image Frame */}
                            <div
                              onClick={() => product.is_available && onSelectProduct(product)}
                              className="relative w-28 sm:w-full shrink-0 sm:aspect-[4/3] bg-[#111111] border-r sm:border-r-0 sm:border-b border-[#2C2923] overflow-hidden cursor-pointer"
                            >
                              <SafeMenuImage
                                src={product.image_url}
                                alt={product.name}
                                categoryLabel={categoryMap.get(product.category_id)?.name}
                                className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                              />

                              {!product.is_available && (
                                <div className="absolute inset-0 bg-black/65 flex items-center justify-center p-2 text-center">
                                  <span className="px-2 py-1 rounded bg-[#111111] border border-[#2C2923] text-[10px] sm:text-xs font-semibold text-[#A7A7A7]">
                                    Unavailable
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Product Typography & Prices */}
                            <div className="p-3 sm:p-5 flex-1 min-w-0 flex flex-col justify-between gap-2.5 sm:gap-4">
                              <div className="space-y-1.5 sm:space-y-2.5">
                                <div className="flex items-start justify-between gap-2 sm:gap-3">
                                  <h4 className="font-sans text-sm sm:text-base font-semibold text-[#F7F4EC] leading-snug">
                                    {product.name}
                                  </h4>
                                  <span className="font-mono-num text-xs sm:text-sm font-semibold text-[#F0D98A] whitespace-nowrap shrink-0">
                                    {hasVariants && minPrice !== maxPrice
                                      ? `${formatPkr(minPrice)}–${maxPrice}`
                                      : formatPkr(minPrice)}
                                  </span>
                                </div>

                                {product.description && (
                                  <p className="text-[11px] sm:text-xs text-[#A7A7A7] line-clamp-2 leading-relaxed">
                                    {product.description}
                                  </p>
                                )}

                                {hasVariants && (
                                  <div className="grid grid-cols-2 gap-x-2.5 sm:gap-x-3 gap-y-0.5 sm:gap-y-1 pt-1 border-t border-[#2C2923]/70 text-[10px] sm:text-[11px]">
                                    {product.variants.map((v) => (
                                      <div key={v.id} className="flex items-center justify-between text-[#A7A7A7]">
                                        <span className="truncate">{v.name}</span>
                                        <span className="font-mono-num text-[#F7F4EC] font-medium">
                                          {v.price}/-
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {!hasVariants && !product.description && (
                                  <p className="text-[11px] text-[#A7A7A7]/70">
                                    Freshly prepared · Tap to customize
                                  </p>
                                )}

                                {product.needs_clarification && (
                                  <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-[#F0D98A]/90 pt-0.5">
                                    <AlertCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-[#D4AF37]" />
                                    <span>Price confirmation pending with Owner</span>
                                  </div>
                                )}
                              </div>

                              <button
                                type="button"
                                disabled={!product.is_available}
                                onClick={() => onSelectProduct(product)}
                                className="w-full min-h-[38px] sm:min-h-[44px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg border border-[#D4AF37]/45 border-b-2 border-b-[#D4AF37] bg-[#111111] text-[#F0D98A] text-xs font-semibold hover:bg-[#D4AF37] hover:text-[#111111] active:translate-y-[1px] disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-150 cursor-pointer inline-flex items-center justify-center gap-1.5"
                              >
                                <FoodActionIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>
                                  {product.is_available
                                    ? hasVariants
                                      ? 'Pick Size & Order'
                                      : 'Add Bite'
                                    : 'Unavailable'}
                                </span>
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </motion.div>
          )}
        </div>
      </section>

      {/* ==================== 4. CLOSING HOSPITALITY & CONTACT SECTION ==================== */}
      <section id="contact" className="border-t border-[#D4AF37]/15 bg-[#151412]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Closing Image Frame */}
            <div className="lg:col-span-6">
              <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-[#D4AF37]/25 bg-[#111111]">
                <img
                  src="/src/assets/images/craft_cafe_oven_1796134146987.jpg"
                  alt="Stone-baked pizza craft and dining hospitality at BITE HUB"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  className="gs-closing-image w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent pointer-events-none" />
                <div className="absolute bottom-5 left-5 right-5">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-[#D4AF37] font-medium">
                    Visit Us Today
                  </p>
                  <p className="font-display text-2xl font-semibold text-[#F7F4EC]">
                    Adda Parmat, BWP Road, Lodhran
                  </p>
                </div>
              </div>
            </div>

            {/* Contact & Hours Copy */}
            <div className="gs-reveal-section lg:col-span-6 space-y-7">
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-[0.22em] text-[#D4AF37] font-medium">
                  Location &amp; Contact
                </p>
                <h2 className="gs-mask-reveal font-display text-3xl sm:text-4xl font-semibold text-balance text-[#F7F4EC]">
                  Dine-In Hospitality in Lodhran
                </h2>
                <p className="text-sm sm:text-base text-[#A7A7A7] leading-relaxed">
                  Stop by our café near PSO Pump on BWP Road for fresh stone-baked pizzas and hot sides, or reach us directly on WhatsApp.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-xl bg-[#111111] border border-[#2C2923] space-y-1.5">
                  <div className="flex items-center gap-2 text-[#D4AF37] font-semibold text-xs uppercase tracking-wider">
                    <MapPin className="w-4 h-4" />
                    <span>Address</span>
                  </div>
                  <p className="text-[#F7F4EC] font-medium">
                    {settings?.full_address || 'Adda Parmat, BWP Road, near PSO Pump, Lodhran'}
                  </p>
                  <p className="text-xs text-[#A7A7A7]">Dine-in only · 3 Tables available</p>
                </div>

                <div className="p-4 rounded-xl bg-[#111111] border border-[#2C2923] space-y-1.5">
                  <div className="flex items-center gap-2 text-[#D4AF37] font-semibold text-xs uppercase tracking-wider">
                    <Clock className="w-4 h-4" />
                    <span>Opening Hours (PKT)</span>
                  </div>
                  <p className="text-[#F7F4EC] font-medium">{openHoursLabel}</p>
                  <p className="text-xs text-[#A7A7A7]">
                    Weekly Off: {settings?.weekly_off || 'None'} · {cafeStatus?.note}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4">
                <a
                  href={`tel:${settings?.contact_number || '03205500511'}`}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-lg bg-[#1B1B1B] border border-[#D4AF37]/35 border-b-2 border-b-[#D4AF37]/60 text-sm font-medium text-[#F7F4EC] hover:border-[#D4AF37] active:translate-y-[1px] transition-all duration-150"
                >
                  <Phone className="w-4 h-4 text-[#D4AF37]" />
                  <span className="font-mono-num">{settings?.contact_number || '03205500511'}</span>
                </a>

                <a
                  href={formatWhatsAppUrl(settings?.whatsapp_number || '03205500511')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-lg bg-[#D4AF37] border-b-[3px] border-[#9A7818] text-[#111111] text-sm font-semibold hover:bg-[#F0D98A] active:translate-y-[1px] transition-all duration-150"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Message Kitchen on WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer
        settings={settings}
        cafeStatus={cafeStatus}
        onNavigateSection={scrollWithGlobalLenis}
        onOpenTracker={onOpenTracker}
      />
    </div>
  );
}
