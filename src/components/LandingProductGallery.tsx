import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
import { ProductImage } from "./ProductImage";

/** Clean product image gallery with thumbnails and keyboard-accessible lightbox zoom. Never overlays text on images. */
export function LandingProductGallery({ images, alt }: { images: string[]; alt: string }) {
  const [index, setIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const safeIdx = index < images.length ? index : 0;
  const current = images[safeIdx] ?? "";

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomOpen(false);
      if (e.key === "ArrowRight" && images.length > 1) setIndex((i) => (i + 1) % images.length);
      if (e.key === "ArrowLeft" && images.length > 1) setIndex((i) => (i - 1 + images.length) % images.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomOpen, images.length]);

  if (!images.length) {
    return (
      <div className="grid aspect-square w-full place-items-center rounded-2xl border bg-muted/40 p-6 text-center text-sm text-muted-foreground">
        Select a product or upload photos in Admin
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="group relative aspect-square w-full overflow-hidden rounded-2xl border bg-muted/30">
        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          aria-label="Zoom product photo"
          className="block h-full w-full cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ProductImage src={current} alt={alt} className="h-full w-full object-contain p-4 sm:p-6" />
        </button>
        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          aria-label="Open full-size image"
          className="absolute right-3 bottom-3 inline-flex h-9 w-9 items-center justify-center rounded-full border bg-background/90 text-foreground shadow-sm transition hover:bg-background"
        >
          <ZoomIn className="size-4" />
        </button>
      </div>

      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Product photos">
          {images.map((src, i) => (
            <button
              key={`${src}-${i}`}
              type="button"
              role="tab"
              aria-selected={i === safeIdx}
              aria-label={`View photo ${i + 1}`}
              onClick={() => setIndex(i)}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border bg-muted/30 p-1 transition sm:h-20 sm:w-20 ${
                i === safeIdx ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/50"
              }`}
            >
              <img src={src} alt="" className="h-full w-full object-contain" loading="lazy" />
            </button>
          ))}
        </div>
      )}

      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Product image zoom"
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/85 p-4 backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Close zoom"
            className="absolute top-4 right-4 grid h-11 w-11 place-items-center rounded-full bg-background text-foreground shadow-lg"
          >
            <X className="size-5" />
          </button>
          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setIndex((i) => (i - 1 + images.length) % images.length); }}
                aria-label="Previous photo"
                className="absolute left-3 grid h-11 w-11 place-items-center rounded-full bg-background/90 text-foreground shadow-lg sm:left-6"
              >
                <ChevronLeft className="size-5" />
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setIndex((i) => (i + 1) % images.length); }}
                aria-label="Next photo"
                className="absolute right-3 grid h-11 w-11 place-items-center rounded-full bg-background/90 text-foreground shadow-lg sm:right-6"
              >
                <ChevronRight className="size-5" />
              </button>
            </>
          )}
          <div onClick={(e) => e.stopPropagation()} className="max-h-[86vh] max-w-4xl overflow-hidden rounded-2xl bg-background p-3 shadow-2xl">
            <img src={current} alt={alt} className="max-h-[80vh] w-auto object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}