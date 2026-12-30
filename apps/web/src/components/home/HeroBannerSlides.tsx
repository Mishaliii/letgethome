'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { HERO_SLIDES } from '../../config/home-placeholders';
import { DemoImage } from '../shared/DemoImage';

export function HeroBannerSlides() {
  const [slideIdx, setSlideIdx] = useState(0);
  const [loadedSlides, setLoadedSlides] = useState<Record<number, boolean>>({});
  const [isHovered, setIsHovered] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const bannerRef = useRef<HTMLDivElement | null>(null);
  const queuedSlideRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const commitSlide = useCallback((targetIdx: number) => {
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    queuedSlideRef.current = null;
    setSlideIdx(targetIdx);
  }, []);

  const goToSlide = useCallback(
    (targetIdx: number) => {
      const imgs = bannerRef.current?.querySelectorAll('img');
      const targetImg = imgs?.[targetIdx];
      const alreadyDecoded = Boolean(
        loadedSlides[targetIdx] || (targetImg && targetImg.complete && targetImg.naturalWidth > 0),
      );
      if (alreadyDecoded) {
        commitSlide(targetIdx);
        return;
      }
      queuedSlideRef.current = targetIdx;
      if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = setTimeout(() => commitSlide(targetIdx), 150);
    },
    [commitSlide, loadedSlides],
  );

  const handleSlideImageLoaded = useCallback(
    (idx: number) => {
      setLoadedSlides((prev) => (prev[idx] ? prev : { ...prev, [idx]: true }));
      if (queuedSlideRef.current === idx) {
        commitSlide(idx);
      }
    },
    [commitSlide],
  );

  useEffect(() => {
    const prefersReduced =
      reducedMotion ||
      (typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches));
    if (isHovered || hasFocus || prefersReduced) return;
    const timer = setInterval(() => {
      if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        return;
      }
      const next = (slideIdx + 1) % HERO_SLIDES.length;
      goToSlide(next);
    }, 6000);
    return () => clearInterval(timer);
  }, [goToSlide, hasFocus, isHovered, reducedMotion, slideIdx]);

  useEffect(() => {
    return () => {
      if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
    };
  }, []);

  return (
    <div
      ref={bannerRef}
      data-testid="hero-banner"
      data-active-slide={slideIdx}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setHasFocus(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setHasFocus(false);
        }
      }}
      className="relative flex min-h-[320px] items-center overflow-hidden rounded-2xl bg-[var(--color-ink)] text-white md:min-h-[380px]"
    >
      {HERO_SLIDES.map((s, idx) => {
        const isActive = idx === slideIdx;
        return (
          <div
            key={s.id}
            data-testid={`hero-slide-${idx}`}
            data-active={isActive ? 'true' : 'false'}
            aria-hidden={!isActive}
            className={`absolute inset-0 flex items-center bg-gradient-to-br ${s.bgClass} px-6 py-12 transition-opacity duration-300 ease-out md:px-14 ${
              isActive ? 'z-[2] opacity-100' : 'pointer-events-none z-[1] opacity-0'
            }`}
          >
            <div className="pointer-events-none absolute inset-0">
              <DemoImage
                src={s.imageUrl}
                alt={s.subtitle}
                priority={idx === 0}
                loading={idx === 0 ? undefined : 'eager'}
                sizes="(max-width: 768px) 100vw, 1200px"
                className="h-full w-full object-cover opacity-55"
                onLoad={() => handleSlideImageLoaded(idx)}
              />
            </div>
            <div className="relative z-10 max-w-xl">
              <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
                {s.title}
                <span className="block font-medium">{s.subtitle}</span>
              </h1>
              <p className="mt-3 text-sm text-white/90 sm:text-base">{s.caption}</p>
            </div>
          </div>
        );
      })}

      <button
        type="button"
        onClick={() => goToSlide(slideIdx === 0 ? HERO_SLIDES.length - 1 : slideIdx - 1)}
        className="absolute left-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white hover:bg-black/55"
        aria-label="Previous hero slide"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={() => goToSlide((slideIdx + 1) % HERO_SLIDES.length)}
        className="absolute right-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white hover:bg-black/55"
        aria-label="Next hero slide"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}
