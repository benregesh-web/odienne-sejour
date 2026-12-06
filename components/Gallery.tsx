'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Props = {
  images: string[];
  alt: string;
  heightClass?: string; // hauteur de la bande de photos (ex : "h-48")
  badgeClass?: string; // position du compteur « glissez »
};

// Bande de photos à faire glisser. Un appui ouvre la photo en plein écran :
// on y défile de droite à gauche (ou avec les flèches), puis on ferme avec ✕.
export default function Gallery({ images, alt, heightClass = 'h-48', badgeClass = 'bottom-2 right-2' }: Props) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const viewer = useRef<HTMLDivElement>(null);

  const openAt = (i: number) => {
    setIndex(i);
    setOpen(true);
  };
  const close = useCallback(() => setOpen(false), []);

  const goTo = useCallback((i: number) => {
    const el = viewer.current;
    if (!el) return;
    const next = Math.max(0, Math.min(images.length - 1, i));
    el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' });
  }, [images.length]);

  // À l'ouverture : se placer sur la photo touchée, bloquer le défilement de la page
  useEffect(() => {
    if (!open) return;
    const el = viewer.current;
    if (el) el.scrollTo({ left: index * el.clientWidth, behavior: 'auto' });
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Clavier : Échap pour fermer, flèches pour changer de photo
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') goTo(index + 1);
      if (e.key === 'ArrowLeft') goTo(index - 1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, index, close, goTo]);

  function onScroll() {
    const el = viewer.current;
    if (!el || el.clientWidth === 0) return;
    setIndex(Math.round(el.scrollLeft / el.clientWidth));
  }

  if (images.length === 0) return null;

  return (
    <>
      <div className="relative">
        <div className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => openAt(i)}
              aria-label={`Agrandir la photo ${i + 1}`}
              className="block w-full shrink-0 snap-center"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={`${alt} - photo ${i + 1}`}
                loading={i === 0 ? 'eager' : 'lazy'}
                decoding="async"
                className={`${heightClass} w-full object-cover`}
              />
            </button>
          ))}
        </div>
        <span className={`pointer-events-none absolute rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white ${badgeClass}`}>
          🔍 {images.length > 1 ? `${images.length} photos · touchez pour agrandir` : 'Touchez pour agrandir'}
        </span>
      </div>

      {open && (
        <div className="fixed inset-0 z-[100] flex flex-col bg-black" role="dialog" aria-modal="true" aria-label={alt}>
          <div className="flex items-center justify-between px-4 py-3 text-white">
            <span className="text-sm font-semibold">
              {index + 1} / {images.length}
            </span>
            <button
              type="button"
              onClick={close}
              aria-label="Fermer"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-xl font-bold"
            >
              ✕
            </button>
          </div>

          <div className="relative min-h-0 flex-1">
            <div
              ref={viewer}
              onScroll={onScroll}
              className="flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {images.map((src, i) => (
                <div key={src} className="flex h-full w-full shrink-0 snap-center items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={`${alt} - photo ${i + 1}`}
                    decoding="async"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
              ))}
            </div>

            {images.length > 1 && index > 0 && (
              <button
                type="button"
                onClick={() => goTo(index - 1)}
                aria-label="Photo précédente"
                className="absolute left-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/20 text-2xl text-white"
              >
                ‹
              </button>
            )}
            {images.length > 1 && index < images.length - 1 && (
              <button
                type="button"
                onClick={() => goTo(index + 1)}
                aria-label="Photo suivante"
                className="absolute right-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/20 text-2xl text-white"
              >
                ›
              </button>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex justify-center gap-2 py-4">
              {images.map((src, i) => (
                <span key={src} className={`h-2 w-2 rounded-full ${i === index ? 'bg-white' : 'bg-white/35'}`} />
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
