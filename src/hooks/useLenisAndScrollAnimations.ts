import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { useCallback, useEffect } from 'react';
import type { RefObject } from 'react';

gsap.registerPlugin(ScrollTrigger);

let globalLenisInstance: Lenis | null = null;
let activeConsumers = 0;
let tickerCallback: ((time: number) => void) | null = null;

export function getGlobalLenis(): Lenis | null {
  return globalLenisInstance;
}

export function scrollWithGlobalLenis(sectionId: string): void {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const target = sectionId === 'top' ? 0 : document.getElementById(sectionId);
  if (target === null) return;

  if (globalLenisInstance && !prefersReducedMotion) {
    globalLenisInstance.scrollTo(target, {
      offset: sectionId === 'top' ? 0 : -72,
      duration: 1.05,
    });
  } else if (typeof target === 'number') {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  } else {
    target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  }
}

/**
 * Initializes and maintains the global Lenis smooth scrolling instance
 * synchronized with GSAP's ticker and ScrollTrigger.
 */
export function useGlobalLenis(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    activeConsumers += 1;

    if (!globalLenisInstance) {
      const isDesktop = window.matchMedia('(min-width: 768px)').matches;
      const lenis = new Lenis({
        duration: isDesktop ? 1.05 : 0.8,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      });

      lenis.on('scroll', ScrollTrigger.update);

      const onTick = (time: number) => {
        lenis.raf(time * 1000);
      };
      gsap.ticker.add(onTick);
      gsap.ticker.lagSmoothing(0);

      globalLenisInstance = lenis;
      tickerCallback = onTick;
    }

    return () => {
      activeConsumers = Math.max(0, activeConsumers - 1);
      if (activeConsumers === 0 && globalLenisInstance) {
        if (tickerCallback) {
          gsap.ticker.remove(tickerCallback);
          tickerCallback = null;
        }
        globalLenisInstance.destroy();
        globalLenisInstance = null;
      }
    };
  }, [enabled]);

  const scrollToSection = useCallback((sectionId: string) => {
    scrollWithGlobalLenis(sectionId);
  }, []);

  return { scrollToSection };
}

interface UseCustomerScrollAnimationsOptions {
  rootRef: RefObject<HTMLDivElement | null>;
  menuGridRef: RefObject<HTMLDivElement | null>;
  filterKey: string;
}

/**
 * GSAP ScrollTrigger hook animating section reveals, masked headlines,
 * storytelling plates, closing visual, parallax layers, and filtered menu cards.
 */
export function useCustomerScrollAnimations({
  rootRef,
  menuGridRef,
  filterKey,
}: UseCustomerScrollAnimationsOptions) {
  // Static hero, parallax, storytelling, and section reveals
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || !rootRef.current) return;

    const isDesktop = window.matchMedia('(min-width: 768px)').matches;

    const ctx = gsap.context(() => {
      // 1. Scroll progress gold hairline
      gsap.to('.gs-scroll-progress', {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: rootRef.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.15,
        },
      });

      // 2. Hero masked headline + staggered elements on entrance
      gsap.from('.gs-hero-mask', {
        clipPath: 'inset(0 0 100% 0)',
        y: 28,
        opacity: 0,
        duration: 0.9,
        stagger: 0.1,
        ease: 'power4.out',
        clearProps: 'clipPath,transform,opacity',
      });

      gsap.from('.gs-hero-stagger', {
        y: 18,
        opacity: 0,
        duration: 0.75,
        stagger: 0.08,
        delay: 0.15,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      // 3. Multi-layer scroll parallax in Hero (desktop)
      if (isDesktop) {
        gsap.to('.gs-hero-parallax-main', {
          yPercent: -8,
          ease: 'none',
          scrollTrigger: {
            trigger: '.gs-hero-section',
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });

        gsap.to('.gs-hero-parallax-float', {
          yPercent: -18,
          ease: 'none',
          scrollTrigger: {
            trigger: '.gs-hero-section',
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });

        gsap.to('.gs-hero-copy-drift', {
          yPercent: 7,
          ease: 'none',
          scrollTrigger: {
            trigger: '.gs-hero-section',
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      // 4. Scroll-linked decorative gold rules
      gsap.utils.toArray<HTMLElement>('.gs-scroll-line').forEach((line) => {
        gsap.from(line, {
          scaleX: 0,
          transformOrigin: 'left center',
          duration: 0.85,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: line,
            start: 'top 92%',
            once: true,
          },
        });
      });

      // 5. Text masking & editorial section reveals
      gsap.utils.toArray<HTMLElement>('.gs-mask-reveal').forEach((el) => {
        gsap.from(el, {
          clipPath: 'inset(0 0 100% 0)',
          y: 24,
          opacity: 0,
          duration: 0.8,
          ease: 'power3.out',
          clearProps: 'clipPath,transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 90%',
            once: true,
          },
        });
      });

      gsap.utils.toArray<HTMLElement>('.gs-reveal-section').forEach((el) => {
        gsap.from(el, {
          y: 26,
          opacity: 0,
          duration: 0.7,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 92%',
            once: true,
          },
        });
      });

      // 6. Storytelling large food plates: reveal + slow image scale settle
      gsap.utils.toArray<HTMLElement>('.gs-story-plate').forEach((plate) => {
        const img = plate.querySelector('.gs-story-img');
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: plate,
            start: 'top 88%',
            once: true,
          },
        });

        tl.from(plate, {
          y: 36,
          opacity: 0,
          duration: 0.75,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });

        if (img && isDesktop) {
          tl.from(
            img,
            {
              scale: 1.1,
              duration: 1.1,
              ease: 'power2.out',
              clearProps: 'transform',
            },
            0
          );
        }
      });

      // 7. Closing section image slow scale into position + map card reveal
      gsap.from('.gs-closing-image', {
        scale: 1.07,
        opacity: 0,
        duration: 0.9,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '#contact',
          start: 'top 86%',
          once: true,
        },
      });

      gsap.from('.gs-map-card', {
        y: 28,
        opacity: 0,
        duration: 0.75,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.gs-map-card',
          start: 'top 90%',
          once: true,
        },
      });
    }, rootRef);

    return () => ctx.revert();
  }, [rootRef]);

  // Dynamic menu category & card animations when category filters or search change
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || !menuGridRef.current) return;

    const isDesktop = window.matchMedia('(min-width: 768px)').matches;

    const ctx = gsap.context(() => {
      const sections = gsap.utils.toArray<HTMLElement>('.gs-menu-section');

      sections.forEach((section) => {
        const headerEl = section.querySelector<HTMLElement>('.gs-menu-group-header');
        const headingParallaxEl = section.querySelector<HTMLElement>('.gs-menu-heading-parallax');
        const countParallaxEl = section.querySelector<HTMLElement>('.gs-menu-count-parallax');
        const lineEl = section.querySelector<HTMLElement>('.gs-menu-divider');
        const sectionCards = Array.from(section.querySelectorAll<HTMLElement>('.gs-menu-card'));

        if (headerEl) {
          gsap.from(headerEl, {
            clipPath: 'inset(0 0 100% 0)',
            opacity: 0,
            duration: 0.7,
            ease: 'power3.out',
            clearProps: 'clipPath,opacity',
            scrollTrigger: {
              trigger: headerEl,
              start: 'top 93%',
              once: true,
            },
          });
        }

        // Subtle scroll-scrubbed parallax on food category headings
        if (headingParallaxEl) {
          gsap.fromTo(
            headingParallaxEl,
            { y: isDesktop ? 14 : 6 },
            {
              y: isDesktop ? -14 : -6,
              ease: 'none',
              scrollTrigger: {
                trigger: section,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.55,
              },
            }
          );
        }

        if (countParallaxEl) {
          gsap.fromTo(
            countParallaxEl,
            { y: isDesktop ? 8 : 3 },
            {
              y: isDesktop ? -8 : -3,
              ease: 'none',
              scrollTrigger: {
                trigger: section,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.55,
              },
            }
          );
        }

        if (lineEl) {
          gsap.from(lineEl, {
            scaleX: 0,
            transformOrigin: 'left center',
            duration: 0.75,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: lineEl,
              start: 'top 94%',
              once: true,
            },
          });
        }

        // Staggered entrance animations for individual food cards in this category
        const thresholdY = window.innerHeight * 0.94;
        const immediateCards: HTMLElement[] = [];
        const scrollCards: HTMLElement[] = [];

        sectionCards.forEach((card) => {
          if (card.getBoundingClientRect().top <= thresholdY) {
            immediateCards.push(card);
          } else {
            scrollCards.push(card);
          }
        });

        if (immediateCards.length > 0) {
          gsap.fromTo(
            immediateCards,
            { y: 18, opacity: 0, scale: 0.985 },
            {
              y: 0,
              opacity: 1,
              scale: 1,
              duration: 0.48,
              stagger: { each: 0.045, from: 'start' },
              ease: 'power3.out',
              clearProps: 'transform,opacity',
            }
          );
        }

        if (scrollCards.length > 0) {
          gsap.set(scrollCards, { y: 28, opacity: 0, scale: 0.975 });
          ScrollTrigger.batch(scrollCards, {
            start: 'top 92%',
            once: true,
            onEnter: (batch) => {
              gsap.to(batch, {
                y: 0,
                opacity: 1,
                scale: 1,
                duration: 0.58,
                stagger: { each: 0.065, from: 'start' },
                ease: 'power3.out',
                clearProps: 'transform,opacity',
              });
            },
          });
        }
      });
    }, menuGridRef);

    const rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
      globalLenisInstance?.resize();
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.revert();
    };
  }, [menuGridRef, filterKey]);
}
