import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { apiBase } from "@/lib/auth";
import { isSafeRelativePath, sanitizeUrl } from "@/lib/utils";
import hero1 from "@/assets/hero-saree-1.jpg";
import hero2 from "@/assets/hero-saree-2.jpg";
import hero3 from "@/assets/hero-saree-3.jpg";

const defaultSlides = [
  { image: hero1, title: "Timeless Elegance", subtitle: "Discover our exquisite collection of handcrafted silk sarees" },
  { image: hero2, title: "Premium Craftsmanship", subtitle: "Intricate designs with traditional artistry" },
  { image: hero3, title: "Festive Heritage", subtitle: "Celebrate every occasion in timeless Indian weaves" },
];

const SWIPE_THRESHOLD = 50;

const HeroCarousel = () => {
  const navigate = useNavigate();
  const [current, setCurrent] = useState(0);
  const [slides, setSlides] = useState<typeof defaultSlides>([]);
  const [heroSettings, setHeroSettings] = useState<any | null>(null);
  const [isBackendReady, setIsBackendReady] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const isDragging = useRef(false);

  useEffect(() => {
    if (slides.length === 0) return;
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [slides.length]);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${apiBase}/api/carousel`);
        let images: string[] = [];
        if (res.ok) images = await res.json();
        if (!Array.isArray(images) || images.length === 0) {
          const b = await fetch(`${apiBase}/api/banners`);
          if (b.ok) images = await b.json();
        }
        if (Array.isArray(images) && images.length) {
          const next = images.slice(0, 5).map((img, i) => ({ image: img, title: defaultSlides[i % defaultSlides.length].title, subtitle: defaultSlides[i % defaultSlides.length].subtitle }));
          setSlides(next);
        }
      } catch {
        // Backend not connected - keep slides empty, show loading placeholder
      } finally {
        setIsBackendReady(true);
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${apiBase}/api/settings`);
        if (!res.ok) return;
        const data = await res.json();
        setHeroSettings(data || {});
      } catch {
        // ignore, fall back to defaults
      }
    })();
  }, []);

  const goNext = useCallback(() => {
    setCurrent((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setCurrent((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  const handleSwipeEnd = useCallback(
    (endX: number) => {
      const start = touchStart.current;
      touchStart.current = null;
      isDragging.current = false;
      if (!start) return;
      const delta = start.x - endX;
      if (Math.abs(delta) < SWIPE_THRESHOLD) return;
      if (delta > 0) goNext();
      else goPrev();
    },
    [goNext, goPrev]
  );

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && target.closest("a,button")) return;
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    isDragging.current = true;
  }, []);

  const onTouchMove = useCallback(() => {
    // Touch move: swipe direction is determined on touch end
  }, []);

  const onTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const target = e.changedTouches[0] ? document.elementFromPoint(e.changedTouches[0].clientX, e.changedTouches[0].clientY) as HTMLElement | null : null;
      if (target && target.closest("a,button")) return;
      if (e.changedTouches[0]) handleSwipeEnd(e.changedTouches[0].clientX);
    },
    [handleSwipeEnd]
  );

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest("a,button")) return;
    touchStart.current = { x: e.clientX, y: e.clientY };
    isDragging.current = true;
  }, []);

  const onPointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest("a,button")) {
        touchStart.current = null;
        isDragging.current = false;
        return;
      }
      if (touchStart.current) handleSwipeEnd(e.clientX);
    },
    [handleSwipeEnd]
  );

  if (!isBackendReady) {
    return (
      <div
        className="relative w-full h-[50vh] min-h-[280px] max-h-[480px] md:h-[85vh] md:min-h-[500px] md:max-h-[90vh] overflow-hidden bg-background animate-pulse"
        aria-hidden="true"
      />
    );
  }

  if (slides.length === 0) {
    return (
      <div
        className="relative w-full h-[50vh] min-h-[280px] max-h-[480px] md:h-[85vh] md:min-h-[500px] md:max-h-[90vh] overflow-hidden bg-background"
        aria-hidden="true"
      />
    );
  }

  return (
    <div className="px-3 pt-3 md:p-0">
    <div
      className="relative w-full h-[46vh] min-h-[270px] max-h-[420px] md:h-[calc(100vh-4rem)] md:min-h-[500px] md:max-h-[calc(100vh-4rem)] rounded-2xl md:rounded-none shadow-md md:shadow-none overflow-hidden touch-pan-y select-none"
      style={{ touchAction: "pan-y" }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerLeave={(e) => {
        if (touchStart.current && e.buttons === 0) handleSwipeEnd(e.clientX);
      }}
      onPointerCancel={(e) => {
        if (touchStart.current) handleSwipeEnd(e.clientX);
      }}
    >
      {slides.map((slide, index) => {
        const settingsLoaded = heroSettings !== null;
        const hasPerSlide =
          settingsLoaded &&
          (Array.isArray(heroSettings?.heroTitles) ||
            Array.isArray(heroSettings?.heroSubtitles) ||
            Array.isArray(heroSettings?.heroButtonLabels) ||
            Array.isArray(heroSettings?.heroButtonLinks) ||
            Array.isArray(heroSettings?.heroHeadingEnableds) ||
            Array.isArray(heroSettings?.heroSubtitleEnableds) ||
            Array.isArray(heroSettings?.heroButtonEnableds));

        const titles = Array.isArray(heroSettings?.heroTitles) ? heroSettings.heroTitles : [];
        const subtitles = Array.isArray(heroSettings?.heroSubtitles) ? heroSettings.heroSubtitles : [];
        const buttonLabels = Array.isArray(heroSettings?.heroButtonLabels) ? heroSettings.heroButtonLabels : [];
        const buttonLinks = Array.isArray(heroSettings?.heroButtonLinks) ? heroSettings.heroButtonLinks : [];
        const headingEnabledArr = Array.isArray(heroSettings?.heroHeadingEnableds) ? heroSettings.heroHeadingEnableds : [];
        const subtitleEnabledArr = Array.isArray(heroSettings?.heroSubtitleEnableds) ? heroSettings.heroSubtitleEnableds : [];
        const buttonEnabledArr = Array.isArray(heroSettings?.heroButtonEnableds) ? heroSettings.heroButtonEnableds : [];

        const headingEnabled = hasPerSlide ? headingEnabledArr[index] !== false : true;
        const subtitleEnabled = hasPerSlide ? subtitleEnabledArr[index] !== false : true;
        const buttonEnabled = hasPerSlide ? buttonEnabledArr[index] !== false : true;

        const title = hasPerSlide
          ? (titles[index]?.trim() || slide.title)
          : (settingsLoaded ? (heroSettings?.heroTitle?.trim() || slide.title) : "");
        const subtitle = hasPerSlide
          ? (subtitles[index]?.trim() || slide.subtitle)
          : (settingsLoaded ? (heroSettings?.heroSubtitle?.trim() || slide.subtitle) : "");
        const buttonLabel = hasPerSlide
          ? (buttonLabels[index]?.trim() || buttonLabels[0]?.trim() || heroSettings?.heroButtonLabel?.trim() || "Shop Now")
          : (settingsLoaded ? (heroSettings?.heroButtonLabel?.trim() || "Shop Now") : "");
        const rawButtonLink = hasPerSlide
          ? (buttonLinks[index]?.trim() || buttonLinks[0]?.trim() || heroSettings?.heroButtonLink?.trim() || "/products")
          : (settingsLoaded ? (heroSettings?.heroButtonLink?.trim() || "/products") : "/products");

        const buttonLink = rawButtonLink && !/^https?:\/\//.test(rawButtonLink)
          ? (rawButtonLink.startsWith("/") ? rawButtonLink : `/${rawButtonLink}`)
          : rawButtonLink || "/products";

        return (
          <div
            key={index}
            className={`absolute inset-0 transition-opacity duration-700 ${
              index === current ? "opacity-100" : "opacity-0"
            }`}
          >
            <img
              src={slide.image}
              alt={title}
              className="w-full h-full object-cover object-top md:object-right-top"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent md:bg-gradient-to-r md:from-black/60 md:to-transparent pointer-events-none" />
            {(headingEnabled && title) || (subtitleEnabled && subtitle) || (buttonEnabled && buttonLabel) ? (
              <div className="absolute inset-0 flex items-end pb-10 md:items-end md:pb-20 md:pt-0 pointer-events-none z-10">
                <div className="container px-4 pointer-events-none">
                  <div className="max-w-xl space-y-2 md:space-y-3 text-white pointer-events-none">
                    {headingEnabled && title && (
                      <h1 className="font-serif text-2xl sm:text-3xl md:text-4xl font-bold leading-tight pointer-events-none">
                        {title}
                      </h1>
                    )}
                    {subtitleEnabled && subtitle && (
                      <p className="text-sm sm:text-base md:text-lg text-white/90 line-clamp-2 pointer-events-none">
                        {subtitle}
                      </p>
                    )}
                    {buttonEnabled && buttonLabel && (
                      <div className="pointer-events-auto relative z-20 pt-1">
                        <Button 
                          size="lg" 
                          className="h-9 px-5 text-xs sm:text-sm md:h-11 md:px-8 md:text-base rounded-full md:rounded-md bg-primary hover:bg-primary/90 shadow-md relative z-30"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (/^https?:\/\//.test(buttonLink)) {
                              const safeUrl = sanitizeUrl(buttonLink);
                              if (safeUrl !== "#") window.location.href = safeUrl;
                            } else if (isSafeRelativePath(buttonLink)) {
                              navigate(buttonLink);
                            } else {
                              navigate("/products");
                            }
                          }}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            touchStart.current = null;
                            isDragging.current = false;
                          }}
                          onTouchStart={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            touchStart.current = null;
                            isDragging.current = false;
                          }}
                          style={{ pointerEvents: 'auto' }}
                        >
                          {buttonLabel}
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}

      <div className="absolute bottom-3 md:bottom-6 left-1/2 -translate-x-1/2 flex gap-2 z-20">
        {slides.map((_, index) => (
          <button
            key={index}
            className={`h-1.5 md:h-2 rounded-full transition-all ${
              index === current ? "w-6 md:w-8 bg-white" : "w-1.5 md:w-2 bg-white/50"
            }`}
            onClick={() => setCurrent(index)}
          />
        ))}
      </div>
    </div>
    </div>
  );
};

export default HeroCarousel;
