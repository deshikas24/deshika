import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import useEmblaCarousel from "embla-carousel-react";
import type { Category } from "@/lib/catalog";
import { categoryIcon } from "@/lib/category-icon";

const AUTO_MS = 3200;
const RESUME_MS = 5000;
const BADGE_TONES = [
  "bg-cat-1 text-cat-1-fg",
  "bg-cat-2 text-cat-2-fg",
  "bg-cat-3 text-cat-3-fg",
  "bg-cat-4 text-cat-4-fg",
  "bg-cat-5 text-cat-5-fg",
  "bg-cat-6 text-cat-6-fg",
] as const;

/** Compact circular colorful category badges that auto-slide and can be swiped/dragged on any device. */
export function CategoryCarousel({ categories }: { categories: Category[] }) {
  const [viewportRef, embla] = useEmblaCarousel({ align: "start", loop: categories.length > 5, dragFree: true, containScroll: "trimSnaps" });
  const [paused, setPaused] = useState(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pauseFor = useCallback((ms: number) => {
    setPaused(true);
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => setPaused(false), ms);
  }, []);

  useEffect(() => {
    if (!embla) return;
    const onDrag = () => pauseFor(RESUME_MS);
    embla.on("pointerDown", onDrag);
    return () => { embla.off("pointerDown", onDrag); };
  }, [embla, pauseFor]);

  useEffect(() => {
    if (!embla || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      if (document.hidden) return;
      if (embla.canScrollNext()) embla.scrollNext(); else embla.scrollTo(0);
    }, AUTO_MS);
    return () => clearInterval(t);
  }, [embla, paused]);

  useEffect(() => () => { if (resumeTimer.current) clearTimeout(resumeTimer.current); }, []);

  return (
    <div className="relative" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)} onBlurCapture={() => setPaused(false)}>
      <div ref={viewportRef} className="cursor-grab overflow-hidden active:cursor-grabbing" aria-roledescription="carousel" aria-label="Categories">
        <ul className="flex touch-pan-y py-1">
          {categories.map((c, idx) => {
            const tone = BADGE_TONES[idx % BADGE_TONES.length]!;
            return (
            <li key={c.id} className="w-[78px] shrink-0 pr-2.5 sm:w-[96px] sm:pr-4">
              <Link to="/category/$slug" params={{ slug: c.slug }} draggable={false} className="group flex select-none flex-col items-center gap-2 rounded-xl text-center outline-none">
                <span className={`flex size-14 items-center justify-center overflow-hidden rounded-full shadow-sm ring-2 ring-card transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:shadow-card group-focus-visible:ring-royal sm:size-16 ${tone}`}>
                  {c.image_url ? <img src={c.image_url} alt="" loading="lazy" draggable={false} className="h-3/5 w-3/5 object-contain transition-transform duration-200 motion-safe:group-hover:scale-105" /> : <CategoryGlyph name={c.name} slug={c.slug} />}
                </span>
                <span className="line-clamp-2 w-full text-[11px] font-bold leading-tight text-foreground transition-colors group-hover:text-royal sm:text-xs">{c.name}</span>
              </Link>
            </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function CategoryGlyph({ name, slug }: { name: string; slug: string }) {
  const Icon = categoryIcon(name, slug);
  return <Icon className="size-6 transition-transform duration-200 group-hover:scale-110 sm:size-7" strokeWidth={1.85} aria-hidden />;
}
