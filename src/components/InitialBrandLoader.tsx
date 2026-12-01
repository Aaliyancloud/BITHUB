import gsap from 'gsap';
import { ArrowRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { BiteHubWordmark } from './BiteHubWordmark';

interface InitialBrandLoaderProps {
  ready?: boolean;
  onComplete: () => void;
}

export function InitialBrandLoader({ ready = true, onComplete }: InitialBrandLoaderProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const completedRef = useRef(false);
  const timelineDoneRef = useRef(false);
  const exitStartedRef = useRef(false);
  const readyRef = useRef(ready);

  readyRef.current = ready;

  const triggerExit = () => {
    if (exitStartedRef.current || completedRef.current) return;
    exitStartedRef.current = true;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || !containerRef.current) {
      completedRef.current = true;
      onComplete();
      return;
    }

    gsap.to(containerRef.current, {
      yPercent: -100,
      opacity: 0.96,
      duration: 0.58,
      ease: 'power4.inOut',
      onComplete: () => {
        if (!completedRef.current) {
          completedRef.current = true;
          onComplete();
        }
      },
    });
  };

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || !containerRef.current) {
      const timer = window.setTimeout(() => {
        if (!completedRef.current) {
          completedRef.current = true;
          onComplete();
        }
      }, 320);
      return () => window.clearTimeout(timer);
    }

    const ctx = gsap.context(() => {
      // Continuous subtle ambient orbit on outer gold ring
      gsap.to('.gs-loader-ring', {
        rotation: 360,
        transformOrigin: '50% 50%',
        duration: 14,
        repeat: -1,
        ease: 'none',
      });

      const tl = gsap.timeline({
        onComplete: () => {
          timelineDoneRef.current = true;
          if (readyRef.current) {
            triggerExit();
          }
        },
      });

      // 1. Gold emblem backdrop pulse + outer dashed ring draw
      tl.from('.gs-loader-emblem', {
        scale: 0.78,
        opacity: 0,
        duration: 0.36,
        ease: 'back.out(1.6)',
      })
        .from(
          '.gs-loader-plate',
          {
            scaleX: 0.2,
            opacity: 0,
            transformOrigin: '50% 50%',
            duration: 0.3,
            ease: 'power2.out',
          },
          0.08
        )
        // 2. Playful fast-food burger stack dropping layer-by-layer with spring bounce
        .from(
          '.gs-burger-bottom',
          {
            y: -36,
            opacity: 0,
            scale: 0.85,
            duration: 0.26,
            ease: 'back.out(2)',
          },
          0.16
        )
        .from(
          '.gs-burger-patty',
          {
            y: -44,
            opacity: 0,
            scaleX: 1.08,
            duration: 0.26,
            ease: 'back.out(2.2)',
          },
          0.26
        )
        .from(
          '.gs-burger-cheese',
          {
            y: -42,
            opacity: 0,
            rotation: -6,
            transformOrigin: '50% 50%',
            duration: 0.24,
            ease: 'back.out(2)',
          },
          0.36
        )
        .from(
          '.gs-burger-lettuce',
          {
            y: -40,
            opacity: 0,
            duration: 0.24,
            ease: 'back.out(2.1)',
          },
          0.44
        )
        .from(
          '.gs-burger-top',
          {
            y: -52,
            opacity: 0,
            scale: 0.88,
            duration: 0.3,
            ease: 'back.out(2.2)',
          },
          0.52
        )
        // Squash-and-stretch settle bounce on the assembled burger
        .to(
          '.gs-burger-stack',
          {
            scaleY: 0.92,
            scaleX: 1.05,
            transformOrigin: '50% 100%',
            duration: 0.1,
            ease: 'power2.in',
          },
          0.76
        )
        .to(
          '.gs-burger-stack',
          {
            scaleY: 1,
            scaleX: 1,
            duration: 0.22,
            ease: 'elastic.out(1.2, 0.5)',
          },
          0.86
        )
        // 3. Golden Pizza Slice swinging in right beside the burger
        .from(
          '.gs-pizza-slice',
          {
            x: 34,
            y: -26,
            rotation: 24,
            scale: 0.5,
            opacity: 0,
            transformOrigin: '50% 60%',
            duration: 0.42,
            ease: 'back.out(1.9)',
          },
          0.46
        )
        // 4. Steam wisps & energetic golden burst accents
        .from(
          '.gs-loader-steam',
          {
            y: 12,
            opacity: 0,
            scaleY: 0.4,
            transformOrigin: '50% 100%',
            duration: 0.35,
            stagger: 0.08,
            ease: 'power2.out',
          },
          0.62
        )
        .from(
          '.gs-loader-spark',
          {
            scale: 0,
            opacity: 0,
            transformOrigin: '50% 50%',
            duration: 0.32,
            stagger: 0.06,
            ease: 'back.out(2.4)',
          },
          0.68
        )
        // 5. BITE HUB wordmark + tagline + loading progress hairline
        .from(
          '.gs-loader-brand',
          {
            y: 18,
            opacity: 0,
            duration: 0.4,
            ease: 'power3.out',
          },
          0.58
        )
        .fromTo(
          '.gs-loader-bar',
          { scaleX: 0 },
          {
            scaleX: 1,
            transformOrigin: 'left center',
            duration: 0.95,
            ease: 'power2.inOut',
          },
          0.45
        )
        // Brief celebratory hold before curtain lift
        .to({}, { duration: 0.22 });
    }, containerRef);

    // Safety ceiling so the loader can never stall even if network is slow
    const fallbackTimer = window.setTimeout(() => {
      triggerExit();
    }, 2800);

    return () => {
      window.clearTimeout(fallbackTimer);
      ctx.revert();
    };
  }, []);

  useEffect(() => {
    if (ready && timelineDoneRef.current && !exitStartedRef.current) {
      triggerExit();
    }
  }, [ready]);

  return (
    <div
      ref={containerRef}
      role="status"
      aria-live="polite"
      aria-label="Loading BITE HUB"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0C0C0B] text-[#F7F4EC] px-6 overflow-hidden select-none no-print"
    >
      {/* Subtle radial warm gold glow behind emblem */}
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(212,175,55,0.14)_0%,rgba(17,17,17,0.92)_52%,#0B0B0B_100%)]"
        aria-hidden="true"
      />

      {/* Skip control (accessible >=44px touch target) */}
      <button
        type="button"
        onClick={triggerExit}
        className="absolute top-4 right-4 sm:top-6 sm:right-6 min-h-[44px] px-4 py-2 rounded-lg border border-[#D4AF37]/30 bg-[#161513]/90 text-xs font-medium text-[#F0D98A] hover:bg-[#D4AF37] hover:text-[#111111] transition-colors inline-flex items-center gap-1.5 cursor-pointer z-10"
      >
        <span>Skip</span>
        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      <div className="relative z-10 flex flex-col items-center text-center max-w-sm w-full space-y-6">
        {/* Animated Classy Fast-Food Emblem */}
        <div className="gs-loader-emblem relative w-44 h-44 sm:w-48 sm:h-48 flex items-center justify-center">
          <svg
            viewBox="0 0 220 220"
            className="w-full h-full overflow-visible"
            aria-hidden="true"
          >
            {/* Outer Rotating Gold Orbit Ring */}
            <g className="gs-loader-ring">
              <circle
                cx="110"
                cy="110"
                r="96"
                fill="none"
                stroke="#D4AF37"
                strokeOpacity="0.32"
                strokeWidth="1.5"
                strokeDasharray="8 10"
              />
              <circle
                cx="110"
                cy="110"
                r="86"
                fill="none"
                stroke="#F0D98A"
                strokeOpacity="0.16"
                strokeWidth="1"
              />
            </g>

            {/* Inner Plate Backdrop */}
            <circle
              cx="110"
              cy="114"
              r="74"
              fill="#171613"
              stroke="#2C2923"
              strokeWidth="1.5"
            />
            <ellipse
              className="gs-loader-plate"
              cx="108"
              cy="155"
              rx="54"
              ry="8"
              fill="#D4AF37"
              fillOpacity="0.22"
            />

            {/* Rising Hot Kitchen Steam Wisps */}
            <path
              className="gs-loader-steam"
              d="M72 64 C68 55, 76 48, 71 39"
              fill="none"
              stroke="#F0D98A"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeOpacity="0.85"
            />
            <path
              className="gs-loader-steam"
              d="M93 58 C89 48, 97 41, 92 31"
              fill="none"
              stroke="#D4AF37"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeOpacity="0.9"
            />
            <path
              className="gs-loader-steam"
              d="M144 63 C140 54, 148 47, 143 38"
              fill="none"
              stroke="#F0D98A"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeOpacity="0.8"
            />

            {/* Burger Stack (Left-Center Hero Fast-Food Character) */}
            <g className="gs-burger-stack">
              {/* Bottom Bun */}
              <path
                className="gs-burger-bottom"
                d="M46 138 H118 C118 148, 111 153, 82 153 C53 153, 46 148, 46 138 Z"
                fill="#C88D32"
                stroke="#F0D98A"
                strokeWidth="1.4"
              />
              {/* Crispy Zinger / Grilled Patty */}
              <rect
                className="gs-burger-patty"
                x="43"
                y="122"
                width="78"
                height="15"
                rx="7.5"
                fill="#7C3419"
                stroke="#D4AF37"
                strokeWidth="1.3"
              />
              {/* Melted Gold Cheddar Cheese */}
              <path
                className="gs-burger-cheese"
                d="M45 117 H119 L111 128 L97 121 L82 130 L67 121 L53 127 Z"
                fill="#F0D98A"
                stroke="#D4AF37"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Crisp Lettuce Wave */}
              <path
                className="gs-burger-lettuce"
                d="M44 114 Q53 107 62 114 T80 114 T98 114 T118 114"
                fill="none"
                stroke="#6FA85B"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              {/* Sesame Top Bun */}
              <g className="gs-burger-top">
                <path
                  d="M46 109 C46 82, 118 82, 118 109 Z"
                  fill="#D99B38"
                  stroke="#F0D98A"
                  strokeWidth="1.5"
                />
                <ellipse cx="67" cy="95" rx="3" ry="1.6" fill="#F7F4EC" transform="rotate(-18 67 95)" />
                <ellipse cx="83" cy="90" rx="3" ry="1.6" fill="#F7F4EC" />
                <ellipse cx="99" cy="96" rx="3" ry="1.6" fill="#F7F4EC" transform="rotate(18 99 96)" />
                <ellipse cx="75" cy="101" rx="2.6" ry="1.4" fill="#F7F4EC" transform="rotate(8 75 101)" />
                <ellipse cx="92" cy="102" rx="2.6" ry="1.4" fill="#F7F4EC" transform="rotate(-10 92 102)" />
              </g>
            </g>

            {/* Stone-Baked Pizza Slice (Right-Center Co-Star) */}
            <g className="gs-pizza-slice" transform="translate(8, 2)">
              {/* Slice Base */}
              <path
                d="M116 146 L132 78 L174 118 Z"
                fill="#F0D98A"
                stroke="#D4AF37"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              {/* Golden Crust Rim */}
              <path
                d="M130 76 Q156 92 176 117"
                fill="none"
                stroke="#C87E28"
                strokeWidth="8.5"
                strokeLinecap="round"
              />
              {/* Savory Topping Dots */}
              <circle cx="139" cy="108" r="5" fill="#B63A24" />
              <circle cx="151" cy="120" r="4.5" fill="#B63A24" />
              <circle cx="131" cy="125" r="4" fill="#B63A24" />
              <circle cx="144" cy="97" r="2.6" fill="#5D9C49" />
            </g>

            {/* Energetic Gold Spark Accents */}
            <path
              className="gs-loader-spark"
              d="M42 64 L45 71 L52 74 L45 77 L42 84 L39 77 L32 74 L39 71 Z"
              fill="#F0D98A"
            />
            <path
              className="gs-loader-spark"
              d="M174 66 L176 71 L181 73 L176 75 L174 80 L172 75 L167 73 L172 71 Z"
              fill="#D4AF37"
            />
            <circle className="gs-loader-spark" cx="176" cy="144" r="3" fill="#F0D98A" />
            <circle className="gs-loader-spark" cx="38" cy="138" r="2.5" fill="#D4AF37" />
          </svg>
        </div>

        {/* Wordmark + Tagline */}
        <div className="gs-loader-brand space-y-2.5">
          <div className="flex justify-center">
            <BiteHubWordmark size="lg" />
          </div>
          <p className="text-xs uppercase tracking-[0.26em] text-[#D4AF37] font-medium">
            Grab · Bite · Repeat
          </p>
          <p className="text-xs text-[#A7A7A7]">
            Freshly baked pizzas, zingers &amp; dine-in craft in Adda Parmat
          </p>
        </div>

        {/* Sleek Gold Progress Hairline */}
        <div className="w-48 sm:w-56 h-[2px] bg-[#24211C] rounded-full overflow-hidden">
          <div className="gs-loader-bar h-full w-full bg-gradient-to-r from-[#D4AF37] via-[#F0D98A] to-[#D4AF37] origin-left scale-x-0" />
        </div>
      </div>
    </div>
  );
}
