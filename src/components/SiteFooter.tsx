import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, ArrowUp, Clock, ExternalLink, MapPin, MessageCircle, Phone } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import type { BusinessSettings, CafeStatus } from '../types';
import { format24To12, formatWhatsAppUrl } from '../utils/format';
import { BiteHubWordmark } from './BiteHubWordmark';

gsap.registerPlugin(ScrollTrigger);

interface SiteFooterProps {
  settings: BusinessSettings | null;
  cafeStatus: CafeStatus | null;
  onNavigateSection: (sectionId: string) => void;
  onOpenTracker: () => void;
}

const FOOTER_GALLERY = [
  {
    src: '/src/assets/images/hero_bitehub_feast_1796134145682.jpg',
    alt: 'Signature stone-baked pizza and zinger feast at BITE HUB',
    title: 'Signature Pizzas',
    subtitle: 'Hand-stretched & stone-baked',
    targetSection: 'menu',
  },
  {
    src: '/src/assets/images/cafe_stone_oven_flame_1796136127814.jpg',
    alt: 'Fresh pizza baking over warm stone oven flame',
    title: 'Stone Oven Craft',
    subtitle: 'Baked fresh to order',
    targetSection: 'about',
  },
  {
    src: '/src/assets/images/cafe_shawarma_fries_platter_1796136127539.jpg',
    alt: 'Grilled chicken shawarma and loaded fries platter',
    title: 'Sides & Shawarma',
    subtitle: 'Crispy rolls, wings & fries',
    targetSection: 'menu',
  },
  {
    src: '/src/assets/images/cafe_evening_interior_1796136129365.jpg',
    alt: 'Warm evening dine-in seating inside BITE HUB',
    title: 'Evening Seating',
    subtitle: '3 intimate dine-in tables',
    targetSection: 'contact',
  },
];

export function SiteFooter({
  settings,
  cafeStatus,
  onNavigateSection,
  onOpenTracker,
}: SiteFooterProps) {
  const footerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || !footerRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from('.gs-footer-hairline', {
        scaleX: 0,
        transformOrigin: 'left center',
        duration: 0.9,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: footerRef.current,
          start: 'top 95%',
          once: true,
        },
      });

      gsap.from('.gs-footer-photo', {
        y: 26,
        opacity: 0,
        scale: 0.96,
        duration: 0.65,
        stagger: 0.09,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.gs-footer-gallery-wrap',
          start: 'top 94%',
          once: true,
        },
      });

      gsap.from('.gs-footer-col', {
        y: 24,
        opacity: 0,
        duration: 0.65,
        stagger: 0.1,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.gs-footer-grid',
          start: 'top 94%',
          once: true,
        },
      });

      gsap.from('.gs-footer-bottom', {
        y: 14,
        opacity: 0,
        duration: 0.55,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.gs-footer-bottom',
          start: 'top 98%',
          once: true,
        },
      });
    }, footerRef);

    return () => ctx.revert();
  }, []);

  const openHoursLabel = settings
    ? `${format24To12(settings.opening_time)} – ${format24To12(settings.closing_time)}${
        settings.closing_time_provisional ? ' (Provisional)' : ''
      }`
    : '1:00 PM – 1:30 AM';

  const contactNumber = settings?.contact_number || '03205500511';
  const whatsappNumber = settings?.whatsapp_number || '03205500511';
  const fullAddress = settings?.full_address || 'Adda Parmat, BWP Road, near PSO Pump, Lodhran';

  return (
    <footer
      ref={footerRef}
      className="relative bg-[#0B0B0B] text-[#F7F4EC] overflow-hidden no-print"
    >
      {/* Animated gold top hairline with slow ambient sheen */}
      <div className="relative h-[1px] w-full bg-[#2C2923] overflow-hidden">
        <div
          className="gs-footer-hairline absolute inset-0 bg-gradient-to-r from-[#D4AF37]/20 via-[#D4AF37] to-[#D4AF37]/20"
          aria-hidden="true"
        />
        <div
          className="animate-bh-sheen absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#F0D98A] to-transparent opacity-80"
          aria-hidden="true"
        />
      </div>

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-12 pb-8 space-y-12">
        {/* Clean Editorial Mini-Gallery Strip */}
        <div className="gs-footer-gallery-wrap space-y-4">
          <div className="flex items-center justify-between gap-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#D4AF37] font-medium">
              From Our Kitchen &amp; Tables
            </p>
            <button
              type="button"
              onClick={() => onNavigateSection('menu')}
              className="group inline-flex items-center gap-1.5 text-xs text-[#A7A7A7] hover:text-[#F0D98A] transition-colors cursor-pointer"
            >
              <span>View Full Menu</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {FOOTER_GALLERY.map((item) => (
              <motion.button
                key={item.title}
                type="button"
                onClick={() => onNavigateSection(item.targetSection)}
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.985 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="gs-footer-photo group relative aspect-[16/10] rounded-xl overflow-hidden border border-[#2C2923] hover:border-[#D4AF37]/60 bg-[#141414] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
              >
                <img
                  src={item.src}
                  alt={item.alt}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.07]"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent opacity-85 group-hover:opacity-95 transition-opacity duration-300"
                  aria-hidden="true"
                />
                {/* Subtle animated gold corner accent on hover */}
                <span
                  className="absolute top-2.5 right-2.5 w-3 h-3 border-t border-r border-[#F0D98A] opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100 transition-all duration-200"
                  aria-hidden="true"
                />
                <div className="absolute inset-x-3 bottom-2.5 transition-transform duration-200 group-hover:-translate-y-0.5">
                  <p className="font-display text-base sm:text-lg font-semibold text-[#F7F4EC] leading-tight">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-[#F0D98A]/90 truncate">{item.subtitle}</p>
                </div>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Clean 3-Column Footer Grid */}
        <div className="gs-footer-grid grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 pt-4 border-t border-[#2C2923]/70">
          {/* Column 1: Brand & Quick Contact */}
          <div className="gs-footer-col md:col-span-5 space-y-4">
            <div className="space-y-2">
              <BiteHubWordmark size="md" />
              <p className="text-xs uppercase tracking-[0.2em] text-[#D4AF37]/90 font-medium pt-1">
                {settings?.tagline || 'Grab. Bite. Repeat.'}
              </p>
            </div>
            <p className="text-sm text-[#A7A7A7] leading-relaxed max-w-sm">
              Freshly baked signature pizzas, crispy zinger burgers, shawarma, and hot sides served across our 3 dine-in tables in Lodhran.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <motion.a
                href={`tel:${contactNumber}`}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#161616] border border-[#2C2923] hover:border-[#D4AF37]/50 text-xs font-medium text-[#F7F4EC] transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span className="font-mono-num">{contactNumber}</span>
              </motion.a>
              <motion.a
                href={formatWhatsAppUrl(whatsappNumber, 'Salam BITE HUB! I have a question about dining in.')}
                target="_blank"
                rel="noopener noreferrer"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#D4AF37]/12 border border-[#D4AF37]/40 hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-semibold text-[#F0D98A] transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp Café</span>
              </motion.a>
            </div>
          </div>

          {/* Column 2: Simple Navigation */}
          <div className="gs-footer-col md:col-span-3 space-y-3.5">
            <h3 className="text-xs uppercase tracking-[0.18em] text-[#D4AF37] font-semibold">
              Explore
            </h3>
            <ul className="space-y-2.5 text-sm">
              {[
                { label: 'Home', action: () => onNavigateSection('top') },
                { label: 'Full Menu', action: () => onNavigateSection('menu') },
                { label: 'About Our Kitchen', action: () => onNavigateSection('about') },
                { label: 'Visit & Contact', action: () => onNavigateSection('contact') },
                { label: 'Track Live Order', action: onOpenTracker },
              ].map((link) => (
                <li key={link.label}>
                  <button
                    type="button"
                    onClick={link.action}
                    className="group inline-flex items-center gap-2 text-[#A7A7A7] hover:text-[#F0D98A] transition-colors cursor-pointer"
                  >
                    <span className="relative py-0.5">
                      {link.label}
                      <span
                        className="absolute inset-x-0 bottom-0 h-[1px] bg-[#D4AF37] scale-x-0 origin-left transition-transform duration-200 group-hover:scale-x-100"
                        aria-hidden="true"
                      />
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 opacity-0 -translate-x-1.5 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0 text-[#D4AF37]" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Visit & Hours */}
          <div className="gs-footer-col md:col-span-4 space-y-3.5">
            <h3 className="text-xs uppercase tracking-[0.18em] text-[#D4AF37] font-semibold">
              Visit &amp; Hours
            </h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5 text-[#A7A7A7]">
                <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-[#F7F4EC] leading-snug">{fullAddress}</p>
                  <p className="text-xs text-[#A7A7A7]/80">Dine-in only · 3 Tables</p>
                  <a
                    href="https://share.google/cdMe6atx1c1Axglsn"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[#F0D98A] hover:text-[#D4AF37] hover:underline transition-colors"
                  >
                    <span>View on Google Maps</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-[#A7A7A7]">
                <Clock className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <div>
                  <p className="text-[#F7F4EC] leading-snug">{openHoursLabel} PKT</p>
                  <p className="text-xs text-[#A7A7A7]/80 mt-0.5">
                    Weekly Off: {settings?.weekly_off || 'None'}
                    {cafeStatus?.note ? ` · ${cafeStatus.note}` : ''}
                  </p>
                </div>
              </div>

              <p className="text-xs text-[#A7A7A7]/80 pt-1 border-t border-[#2C2923]/60">
                Payment Preferences: Easypaisa · JazzCash · Cash at Counter
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Animated Back to Top */}
        <div className="gs-footer-bottom pt-6 border-t border-[#2C2923]/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#A7A7A7]">
          <p>
            © {new Date().getFullYear()} <span className="text-[#F7F4EC] font-medium">BITE HUB</span> ·{' '}
            {settings?.location_short || 'Adda Parmat, Lodhran, Punjab, Pakistan'}
          </p>

          <motion.button
            type="button"
            onClick={() => onNavigateSection('top')}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            className="group inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#161616] border border-[#2C2923] hover:border-[#D4AF37]/60 text-xs font-medium text-[#F0D98A] transition-colors cursor-pointer"
          >
            <span>Back to Top</span>
            <ArrowUp className="w-3.5 h-3.5 transition-transform duration-200 group-hover:-translate-y-0.5" />
          </motion.button>
        </div>
      </div>
    </footer>
  );
}
