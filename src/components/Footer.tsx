import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowUp,
  Clock,
  ExternalLink,
  Flame,
  Instagram,
  MapPin,
  MessageCircle,
  Music2,
  Phone,
  Pizza,
  UtensilsCrossed,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { BusinessSettings, CafeStatus } from '../types';
import { format24To12, formatWhatsAppUrl } from '../utils/format';
import { BiteHubWordmark } from './BiteHubWordmark';

gsap.registerPlugin(ScrollTrigger);

interface FooterProps {
  settings: BusinessSettings | null;
  cafeStatus: CafeStatus | null;
  onNavigateSection: (sectionId: string) => void;
  onOpenTracker: () => void;
}

const GOOGLE_MAPS_SHARE_URL = 'https://share.google/cdMe6atx1c1Axglsn';
const GOOGLE_MAPS_EMBED_URL =
  'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d4020.020329823781!2d71.61204117246757!3d29.59088850785656!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x393b75d0176e92af%3A0xcadaee689c8a4b5d!2sBite%20Hub!5e0!3m2!1sen!2s!4v1796144276709!5m2!1sen!2s';
const INSTAGRAM_URL = 'https://www.instagram.com/your_ali_shair?dmpr=MWw0NXhzZGIxNjlrcA%3D%3D';
const TIKTOK_URL = 'https://www.tiktok.com/@bitehub4?_r=1&_t=ZS-9BrzRNwrxJq';

export function Footer({
  settings,
  cafeStatus,
  onNavigateSection,
  onOpenTracker,
}: FooterProps) {
  const footerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || !footerRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from('.gs-footer-hairline', {
        scaleX: 0,
        transformOrigin: 'left center',
        duration: 0.85,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: footerRef.current,
          start: 'top 95%',
          once: true,
        },
      });

      gsap.from('.gs-footer-block', {
        y: 22,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: footerRef.current,
          start: 'top 92%',
          once: true,
        },
      });

      gsap.from('.gs-footer-bottom', {
        y: 12,
        opacity: 0,
        duration: 0.5,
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

  const contactNumber = settings?.contact_number || '03205500511';
  const whatsappNumber = settings?.whatsapp_number || '03205500511';
  const fullAddress = settings?.full_address || 'Adda Parmat, BWP Road, near PSO Pump, Lodhran';
  const openHoursLabel = settings
    ? `${format24To12(settings.opening_time)} – ${format24To12(settings.closing_time)}${
        settings.closing_time_provisional ? ' (Provisional)' : ''
      }`
    : '1:00 PM – 1:30 AM (Provisional)';

  return (
    <footer
      ref={footerRef}
      className="relative bg-[#0B0B0B] text-[#F7F4EC] overflow-hidden no-print"
    >
      {/* Animated gold top hairline */}
      <div className="relative h-[1px] w-full bg-[#2C2923] overflow-hidden">
        <div
          className="gs-footer-hairline absolute inset-0 bg-gradient-to-r from-[#D4AF37]/20 via-[#D4AF37] to-[#D4AF37]/20"
          aria-hidden="true"
        />
        <div
          className="animate-bh-sheen absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#F0D98A] to-transparent opacity-75"
          aria-hidden="true"
        />
      </div>

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-10 pb-8 sm:pt-12 sm:pb-9 space-y-8">
        {/* Clean Top Brand Row */}
        <div className="gs-footer-block flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#2C2923]/70">
          <div className="space-y-1.5">
            <BiteHubWordmark size="md" />
            <p className="text-xs uppercase tracking-[0.2em] text-[#D4AF37]/90 font-medium">
              {settings?.tagline || 'Grab. Bite. Repeat.'} · Host: Chef Ali Shair
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs sm:text-sm text-[#A7A7A7]">
            <button
              type="button"
              onClick={() => onNavigateSection('top')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg bg-[#161513] border border-[#2C2923] hover:border-[#D4AF37]/50 hover:text-[#F0D98A] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Flame className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
              <span>Home</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('menu')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg bg-[#161513] border border-[#2C2923] hover:border-[#D4AF37]/50 hover:text-[#F0D98A] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Pizza className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
              <span>Menu</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('about')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg bg-[#161513] border border-[#2C2923] hover:border-[#D4AF37]/50 hover:text-[#F0D98A] transition-colors cursor-pointer whitespace-nowrap"
            >
              <UtensilsCrossed className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
              <span>Kitchen</span>
            </button>
            <button
              type="button"
              onClick={onOpenTracker}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[38px] rounded-lg bg-[#D4AF37] border-b-2 border-[#9A7818] text-[#111111] font-semibold hover:bg-[#F0D98A] active:translate-y-[1px] transition-all cursor-pointer whitespace-nowrap"
            >
              <span>Track Order</span>
            </button>
          </div>
        </div>

        {/* Clean 4-Section Grid: Contact, Opening Hours, Social Links, Location + Medium Map */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-7 lg:gap-8">
          {/* 1. Contact */}
          <div className="gs-footer-block lg:col-span-3 space-y-3.5">
            <h3 className="text-xs uppercase tracking-[0.18em] text-[#D4AF37] font-semibold">
              Contact
            </h3>
            <p className="text-sm text-[#A7A7A7] leading-relaxed">
              Call us or message on WhatsApp for table questions or feedback.
            </p>
            <div className="flex flex-col gap-2.5">
              <a
                href={`tel:${contactNumber}`}
                className="inline-flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#161513] border border-[#2C2923] border-b-2 border-b-[#D4AF37]/40 hover:border-[#D4AF37]/60 text-sm text-[#F7F4EC] active:translate-y-[1px] transition-all"
              >
                <Phone className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
                <span className="font-mono-num">{contactNumber}</span>
              </a>
              <a
                href={formatWhatsAppUrl(whatsappNumber, 'Salam BITE HUB! I have a question about dining in.')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#D4AF37] border-b-[3px] border-[#9A7818] hover:bg-[#F0D98A] text-sm font-semibold text-[#111111] active:translate-y-[1px] transition-all"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>WhatsApp Café</span>
              </a>
            </div>
          </div>

          {/* 2. Opening Hours */}
          <div className="gs-footer-block lg:col-span-3 space-y-3.5">
            <h3 className="text-xs uppercase tracking-[0.18em] text-[#D4AF37] font-semibold">
              Opening Hours
            </h3>
            <div className="space-y-2.5 text-sm">
              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-mono-num text-[#F7F4EC] font-medium leading-snug">
                    {openHoursLabel}
                  </p>
                  <p className="text-xs text-[#A7A7A7]">Pakistan Standard Time (PKT)</p>
                </div>
              </div>
              <div className="pt-2 border-t border-[#2C2923]/60 space-y-1 text-xs text-[#A7A7A7]">
                <p>Weekly Off: {settings?.weekly_off || 'None'}</p>
                <p className="text-[#F0D98A]/90">
                  {cafeStatus?.note || 'Dine-in · 3 Tables'}
                </p>
                <p>Easypaisa · JazzCash · Cash at Counter</p>
              </div>
            </div>
          </div>

          {/* 3. Social Links */}
          <div className="gs-footer-block lg:col-span-2 space-y-3.5">
            <h3 className="text-xs uppercase tracking-[0.18em] text-[#D4AF37] font-semibold">
              Social Links
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-2 min-h-[40px] w-full rounded-lg bg-[#161513] border border-[#2C2923] hover:border-[#D4AF37]/60 text-[#F7F4EC] hover:text-[#F0D98A] transition-colors"
                >
                  <Instagram className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
                  <span>Instagram</span>
                </a>
              </li>
              <li>
                <a
                  href={TIKTOK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-2 min-h-[40px] w-full rounded-lg bg-[#161513] border border-[#2C2923] hover:border-[#D4AF37]/60 text-[#F7F4EC] hover:text-[#F0D98A] transition-colors"
                >
                  <Music2 className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
                  <span>TikTok</span>
                </a>
              </li>
              <li>
                <a
                  href={formatWhatsAppUrl(whatsappNumber, 'Salam BITE HUB!')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-2 min-h-[40px] w-full rounded-lg bg-[#161513] border border-[#2C2923] hover:border-[#D4AF37]/60 text-[#F7F4EC] hover:text-[#F0D98A] transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
              </li>
              <li>
                <a
                  href={GOOGLE_MAPS_SHARE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-2 min-h-[40px] w-full rounded-lg bg-[#161513] border border-[#2C2923] hover:border-[#D4AF37]/60 text-[#F7F4EC] hover:text-[#F0D98A] transition-colors"
                >
                  <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
                  <span>Google Maps</span>
                </a>
              </li>
            </ul>
          </div>

          {/* 4. Location + Compact/Medium Embedded Google Map inside Footer */}
          <div className="gs-footer-block sm:col-span-2 lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs uppercase tracking-[0.18em] text-[#D4AF37] font-semibold">
                Location
              </h3>
              <a
                href={GOOGLE_MAPS_SHARE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#161513] border border-[#D4AF37]/35 text-xs font-medium text-[#F0D98A] hover:bg-[#D4AF37] hover:text-[#111111] transition-colors whitespace-nowrap"
              >
                <span>Open Map</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </div>

            <p className="text-xs sm:text-sm text-[#F7F4EC] leading-snug">{fullAddress}</p>

            {/* Compact on mobile, medium on laptop — directly inside Footer */}
            <div className="w-full h-[155px] sm:h-[170px] lg:h-[185px] rounded-xl overflow-hidden border border-[#2C2923] bg-[#141414]">
              <iframe
                title="Bite Hub Location on Google Maps"
                src={GOOGLE_MAPS_EMBED_URL}
                className="w-full h-full border-0"
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Back to Top */}
        <div className="gs-footer-bottom pt-5 border-t border-[#2C2923]/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#A7A7A7]">
          <p>
            © {new Date().getFullYear()} <span className="text-[#F7F4EC] font-medium">BITE HUB</span> ·{' '}
            {settings?.location_short || 'Adda Parmat, Lodhran, Punjab, Pakistan'}
          </p>

          <button
            type="button"
            onClick={() => onNavigateSection('top')}
            className="group inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-lg bg-[#161513] border border-[#D4AF37]/40 border-b-2 border-b-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-semibold text-[#F0D98A] active:translate-y-[1px] transition-all cursor-pointer"
          >
            <span>Back to Kitchen Top</span>
            <ArrowUp
              className="w-3.5 h-3.5 transition-transform duration-200 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </footer>
  );
}
