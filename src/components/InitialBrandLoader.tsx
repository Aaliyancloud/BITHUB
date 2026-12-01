import gsap from 'gsap';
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
      duration: 0.62,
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
      // Continuous orbiting gold seal ring
      gsap.to('.gs-loader-ring', {
        rotation: 360,
        transformOrigin: '50% 50%',
        duration: 14,
        repeat: -1,
        ease: 'none',
      });

      // Gentle chef waving spatula & hat bob
      gsap.to('.gs-chef-arm', {
        rotation: 18,
        transformOrigin: '10% 85%',
        duration: 0.38,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });

      gsap.to('.gs-chef-hat', {
        y: -3,
        rotation: -2,
        transformOrigin: '50% 100%',
        duration: 0.55,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });

      // Subtle eye blink on Chef Ali Shair
      gsap.to('.gs-chef-eye', {
        scaleY: 0.12,
        transformOrigin: '50% 50%',
        duration: 0.1,
        repeat: -1,
        repeatDelay: 1.5,
        yoyo: true,
      });

      const tl = gsap.timeline({
        onComplete: () => {
          timelineDoneRef.current = true;
          if (readyRef.current) {
            triggerExit();
          }
        },
      });

      // 1. Emblem & spotlight backdrop entrance
      tl.from('.gs-loader-emblem', {
        scale: 0.72,
        opacity: 0,
        duration: 0.4,
        ease: 'back.out(1.6)',
      })
        .from(
          '.gs-loader-plate',
          {
            scaleX: 0.15,
            opacity: 0,
            transformOrigin: '50% 50%',
            duration: 0.34,
            ease: 'power2.out',
          },
          0.08
        )
        // 2. Chef Ali Shair mascot pops up center-back with joyous bounce
        .from(
          '.gs-chef-mascot',
          {
            y: 44,
            scale: 0.65,
            opacity: 0,
            transformOrigin: '50% 100%',
            duration: 0.48,
            ease: 'back.out(1.9)',
          },
          0.14
        )
        // 3. Burger drops layer by layer on the left
        .from(
          '.gs-burger-bottom',
          {
            y: -38,
            opacity: 0,
            scale: 0.85,
            duration: 0.24,
            ease: 'back.out(2)',
          },
          0.26
        )
        .from(
          '.gs-burger-patty',
          {
            y: -44,
            opacity: 0,
            scaleX: 1.08,
            duration: 0.24,
            ease: 'back.out(2.2)',
          },
          0.36
        )
        .from(
          '.gs-burger-cheese',
          {
            y: -42,
            opacity: 0,
            rotation: -7,
            transformOrigin: '50% 50%',
            duration: 0.22,
            ease: 'back.out(2)',
          },
          0.45
        )
        .from(
          '.gs-burger-lettuce',
          {
            y: -40,
            opacity: 0,
            duration: 0.22,
            ease: 'back.out(2.1)',
          },
          0.54
        )
        .from(
          '.gs-burger-top',
          {
            y: -52,
            opacity: 0,
            scale: 0.88,
            duration: 0.28,
            ease: 'back.out(2.2)',
          },
          0.62
        )
        // Squash-and-stretch settle bounce on burger
        .to(
          '.gs-burger-stack',
          {
            scaleY: 0.9,
            scaleX: 1.06,
            transformOrigin: '50% 100%',
            duration: 0.1,
            ease: 'power2.in',
          },
          0.88
        )
        .to(
          '.gs-burger-stack',
          {
            scaleY: 1,
            scaleX: 1,
            duration: 0.24,
            ease: 'elastic.out(1.2, 0.48)',
          },
          0.98
        )
        // 4. Pizza slice & crispy golden fries fly in on the right
        .from(
          '.gs-pizza-slice',
          {
            x: 42,
            y: -28,
            rotation: 28,
            scale: 0.45,
            opacity: 0,
            transformOrigin: '50% 60%',
            duration: 0.45,
            ease: 'back.out(1.9)',
          },
          0.52
        )
        .from(
          '.gs-fries-cup',
          {
            x: -34,
            y: 26,
            rotation: -18,
            scale: 0.5,
            opacity: 0,
            transformOrigin: '50% 80%',
            duration: 0.44,
            ease: 'back.out(1.9)',
          },
          0.66
        )
        // 5. Steam wisps & golden burst stars
        .from(
          '.gs-loader-steam',
          {
            y: 14,
            opacity: 0,
            scaleY: 0.35,
            transformOrigin: '50% 100%',
            duration: 0.38,
            stagger: 0.08,
            ease: 'power2.out',
          },
          0.74
        )
        .from(
          '.gs-loader-spark',
          {
            scale: 0,
            opacity: 0,
            rotation: -45,
            transformOrigin: '50% 50%',
            duration: 0.35,
            stagger: 0.07,
            ease: 'back.out(2.5)',
          },
          0.8
        )
        // 6. Chef Ali Shair nameplate + BITE HUB wordmark + progress bar
        .from(
          '.gs-chef-badge',
          {
            scale: 0.8,
            y: 12,
            opacity: 0,
            duration: 0.38,
            ease: 'back.out(1.8)',
          },
          0.72
        )
        .from(
          '.gs-loader-brand',
          {
            y: 20,
            opacity: 0,
            duration: 0.45,
            ease: 'power3.out',
          },
          0.78
        )
        .fromTo(
          '.gs-loader-bar',
          { scaleX: 0 },
          {
            scaleX: 1,
            transformOrigin: 'left center',
            duration: 1.35,
            ease: 'power2.inOut',
          },
          0.6
        )
        .to({}, { duration: 0.38 });
    }, containerRef);

    // Safety ceiling so the loader always transitions to the homepage cleanly
    const fallbackTimer = window.setTimeout(() => {
      triggerExit();
    }, 3400);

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
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(212,175,55,0.16)_0%,rgba(17,17,17,0.92)_52%,#0B0B0B_100%)]"
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col items-center text-center max-w-sm w-full space-y-5">
        {/* Animated Fast-Food & Chef Ali Shair Mascot Scene */}
        <div className="gs-loader-emblem relative w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center">
          <svg
            viewBox="0 0 260 260"
            className="w-full h-full overflow-visible"
            aria-hidden="true"
          >
            {/* Outer Rotating Gold Orbit Ring */}
            <g className="gs-loader-ring">
              <circle
                cx="130"
                cy="130"
                r="116"
                fill="none"
                stroke="#D4AF37"
                strokeOpacity="0.34"
                strokeWidth="1.6"
                strokeDasharray="10 10"
              />
              <circle
                cx="130"
                cy="130"
                r="104"
                fill="none"
                stroke="#F0D98A"
                strokeOpacity="0.18"
                strokeWidth="1"
              />
            </g>

            {/* Inner Kitchen Stage Backdrop */}
            <circle
              cx="130"
              cy="132"
              r="94"
              fill="#171613"
              stroke="#2C2923"
              strokeWidth="1.6"
            />
            <ellipse
              className="gs-loader-plate"
              cx="130"
              cy="196"
              rx="74"
              ry="10"
              fill="#D4AF37"
              fillOpacity="0.24"
            />

            {/* Rising Hot Kitchen Steam Wisps */}
            <path
              className="gs-loader-steam"
              d="M52 104 C48 94, 56 87, 51 77"
              fill="none"
              stroke="#F0D98A"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeOpacity="0.85"
            />
            <path
              className="gs-loader-steam"
              d="M196 86 C192 76, 200 69, 195 59"
              fill="none"
              stroke="#D4AF37"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeOpacity="0.9"
            />
            <path
              className="gs-loader-steam"
              d="M210 106 C206 98, 213 91, 209 82"
              fill="none"
              stroke="#F0D98A"
              strokeWidth="2"
              strokeLinecap="round"
              strokeOpacity="0.75"
            />

            {/* CHEF ALI SHAIR MASCOT (Center Hero) */}
            <g className="gs-chef-mascot">
              {/* Pleated Tall Chef Toque Hat with Mini Gold Crown */}
              <g className="gs-chef-hat">
                <path
                  d="M96 82 C88 64, 98 46, 114 48 C122 39, 138 39, 146 48 C162 46, 172 64, 164 82 Z"
                  fill="#F7F4EC"
                  stroke="#D4AF37"
                  strokeWidth="1.8"
                />
                <rect
                  x="98"
                  y="78"
                  width="64"
                  height="11"
                  rx="3"
                  fill="#111111"
                  stroke="#D4AF37"
                  strokeWidth="1.4"
                />
                {/* Gold Crown Crest on Hat */}
                <path
                  d="M122 71 L125 63 L130 68 L135 63 L138 71 Z"
                  fill="#D4AF37"
                />
              </g>

              {/* Chef Head & Ears */}
              <circle cx="98" cy="111" r="6" fill="#E3AC7C" />
              <circle cx="162" cy="111" r="6" fill="#E3AC7C" />
              <rect
                x="101"
                y="88"
                width="58"
                height="48"
                rx="24"
                fill="#F0BC8E"
                stroke="#C58B59"
                strokeWidth="1.3"
              />

              {/* Expressive Eyes & Eyebrows */}
              <path d="M112 103 Q118 99 124 103" fill="none" stroke="#1E1814" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M136 103 Q142 99 148 103" fill="none" stroke="#1E1814" strokeWidth="2.2" strokeLinecap="round" />
              <ellipse className="gs-chef-eye" cx="118" cy="109" rx="3.2" ry="3.8" fill="#181412" />
              <ellipse className="gs-chef-eye" cx="142" cy="109" rx="3.2" ry="3.8" fill="#181412" />
              <circle cx="119" cy="107.6" r="1.1" fill="#FFFFFF" />
              <circle cx="143" cy="107.6" r="1.1" fill="#FFFFFF" />

              {/* Warm Nose & Stylish Mustache + Happy Smile */}
              <ellipse cx="130" cy="115" rx="4" ry="3" fill="#DE9D6B" />
              <path
                d="M130 120 Q120 116 112 123 Q121 126 130 122 Q139 126 148 123 Q140 116 130 120 Z"
                fill="#211A16"
              />
              <path
                d="M121 125 Q130 132 139 125"
                fill="none"
                stroke="#7D291C"
                strokeWidth="2.2"
                strokeLinecap="round"
              />

              {/* Black & Gold Signature Chef Coat */}
              <path
                d="M93 176 L102 138 Q130 144 158 138 L167 176 Z"
                fill="#141311"
                stroke="#D4AF37"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              {/* Gold Scarf / Collar */}
              <path
                d="M113 137 L130 148 L147 137"
                fill="none"
                stroke="#F0D98A"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Double-breasted gold chef buttons */}
              <circle cx="123" cy="155" r="2.2" fill="#D4AF37" />
              <circle cx="137" cy="155" r="2.2" fill="#D4AF37" />
              <circle cx="123" cy="166" r="2.2" fill="#D4AF37" />
              <circle cx="137" cy="166" r="2.2" fill="#D4AF37" />

              {/* Waving Spatula Arm */}
              <g className="gs-chef-arm">
                <path
                  d="M158 144 L178 124"
                  stroke="#141311"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                <path
                  d="M158 144 L178 124"
                  stroke="#D4AF37"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
                <circle cx="179" cy="122" r="5" fill="#F0BC8E" />
                {/* Golden Kitchen Spatula */}
                <line x1="179" y1="120" x2="188" y2="103" stroke="#D4AF37" strokeWidth="2.4" strokeLinecap="round" />
                <rect
                  x="183"
                  y="90"
                  width="12"
                  height="14"
                  rx="2.5"
                  transform="rotate(24 189 97)"
                  fill="#F0D98A"
                  stroke="#9A7818"
                  strokeWidth="1.2"
                />
              </g>
            </g>

            {/* BURGER STACK (Left Foreground) */}
            <g className="gs-burger-stack">
              {/* Bottom Bun */}
              <path
                className="gs-burger-bottom"
                d="M36 178 H98 C98 187, 92 192, 67 192 C42 192, 36 187, 36 178 Z"
                fill="#C88D32"
                stroke="#F0D98A"
                strokeWidth="1.4"
              />
              {/* Crispy Zinger Patty */}
              <rect
                className="gs-burger-patty"
                x="33"
                y="163"
                width="68"
                height="13"
                rx="6.5"
                fill="#7C3419"
                stroke="#D4AF37"
                strokeWidth="1.3"
              />
              {/* Melted Gold Cheddar */}
              <path
                className="gs-burger-cheese"
                d="M35 158 H99 L92 168 L79 162 L67 170 L54 162 L42 167 Z"
                fill="#F0D98A"
                stroke="#D4AF37"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Crisp Lettuce Wave */}
              <path
                className="gs-burger-lettuce"
                d="M34 155 Q42 149 50 155 T66 155 T82 155 T98 155"
                fill="none"
                stroke="#6FA85B"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              {/* Sesame Top Bun */}
              <g className="gs-burger-top">
                <path
                  d="M36 150 C36 126, 98 126, 98 150 Z"
                  fill="#D99B38"
                  stroke="#F0D98A"
                  strokeWidth="1.4"
                />
                <ellipse cx="54" cy="138" rx="2.6" ry="1.4" fill="#F7F4EC" transform="rotate(-16 54 138)" />
                <ellipse cx="67" cy="134" rx="2.8" ry="1.5" fill="#F7F4EC" />
                <ellipse cx="81" cy="139" rx="2.6" ry="1.4" fill="#F7F4EC" transform="rotate(16 81 139)" />
              </g>
            </g>

            {/* GOLDEN CRISPY FRIES CUP (Bottom Center-Left Accent) */}
            <g className="gs-fries-cup">
              <rect x="103" y="160" width="5" height="20" rx="2" fill="#F0D98A" transform="rotate(-10 105 170)" />
              <rect x="110" y="156" width="5" height="23" rx="2" fill="#D4AF37" />
              <rect x="117" y="159" width="5" height="21" rx="2" fill="#F0D98A" transform="rotate(9 119 170)" />
              <path
                d="M100 171 H125 L121 193 H104 Z"
                fill="#8C2318"
                stroke="#D4AF37"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              <circle cx="112.5" cy="182" r="2.8" fill="#F0D98A" />
            </g>

            {/* STONE-BAKED PIZZA SLICE (Right Foreground) */}
            <g className="gs-pizza-slice">
              <path
                d="M156 186 L176 122 L218 164 Z"
                fill="#F0D98A"
                stroke="#D4AF37"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path
                d="M174 120 Q199 136 220 163"
                fill="none"
                stroke="#C87E28"
                strokeWidth="8.5"
                strokeLinecap="round"
              />
              <circle cx="182" cy="150" r="4.8" fill="#B63A24" />
              <circle cx="195" cy="162" r="4.4" fill="#B63A24" />
              <circle cx="173" cy="167" r="4" fill="#B63A24" />
              <circle cx="187" cy="138" r="2.5" fill="#5D9C49" />
            </g>

            {/* Energetic Gold Spark Accents */}
            <path
              className="gs-loader-spark"
              d="M44 68 L47 75 L54 78 L47 81 L44 88 L41 81 L34 78 L41 75 Z"
              fill="#F0D98A"
            />
            <path
              className="gs-loader-spark"
              d="M214 64 L216 70 L222 72 L216 74 L214 80 L212 74 L206 72 L212 70 Z"
              fill="#D4AF37"
            />
            <circle className="gs-loader-spark" cx="220" cy="176" r="3" fill="#F0D98A" />
            <circle className="gs-loader-spark" cx="34" cy="116" r="2.6" fill="#D4AF37" />
          </svg>
        </div>

        {/* Chef Owner Nameplate */}
        <div className="gs-chef-badge inline-flex items-center gap-2 px-4 py-1.5 rounded-lg bg-[#181612] border border-[#D4AF37]/45 text-xs font-semibold text-[#F0D98A]">
          <span>Chef Ali Shair</span>
          <span aria-hidden="true" className="text-[#D4AF37]">·</span>
          <span className="text-[#F7F4EC]/90 font-normal">Owner &amp; Host</span>
        </div>

        {/* Wordmark + Tagline */}
        <div className="gs-loader-brand space-y-2">
          <div className="flex justify-center">
            <BiteHubWordmark size="lg" />
          </div>
          <p className="text-xs uppercase tracking-[0.26em] text-[#D4AF37] font-medium">
            Grab · Bite · Repeat
          </p>
          <p className="text-xs text-[#A7A7A7]">
            Firing up stone-baked pizzas &amp; zingers in Adda Parmat...
          </p>
        </div>

        {/* Sleek Gold Progress Hairline */}
        <div className="w-52 sm:w-60 h-[2.5px] bg-[#24211C] rounded-full overflow-hidden">
          <div className="gs-loader-bar h-full w-full bg-gradient-to-r from-[#D4AF37] via-[#F0D98A] to-[#D4AF37] origin-left scale-x-0" />
        </div>
      </div>
    </div>
  );
}
