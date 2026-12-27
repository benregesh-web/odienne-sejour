'use client';

import { useEffect, useRef, useState } from 'react';

export type NewsItem = {
  id: string;
  title: string;
  body: string | null;
  kind: string;
  emoji: string | null;
  link: string | null;
};

const KINDS: Record<string, { label: string; cls: string; emoji: string }> = {
  event: { label: 'Événement', cls: 'from-orange-500 to-red-500', emoji: '🎉' },
  info: { label: 'Info', cls: 'from-brand-600 to-brand-700', emoji: '📢' },
  culture: { label: 'Culture', cls: 'from-purple-600 to-pink-500', emoji: '🎭' },
  alerte: { label: 'Important', cls: 'from-red-600 to-rose-500', emoji: '🚨' },
  vip: { label: 'À la une', cls: 'from-yellow-500 to-orange-500', emoji: '⭐' },
};

// Bandeau « À la une » : défile tout seul, on peut aussi glisser avec le doigt.
export default function NewsTicker({ items }: { items: NewsItem[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const paused = useRef(false);
  const [open, setOpen] = useState<NewsItem | null>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length < 2) return;
    const timer = setInterval(() => {
      const el = ref.current;
      if (!el || paused.current) return;
      const next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % items.length;
      el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' });
    }, 4500);
    return () => clearInterval(timer);
  }, [items.length]);

  if (items.length === 0) return null;

  function onScroll() {
    const el = ref.current;
    if (el && el.clientWidth > 0) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  }

  return (
    <section className="mx-auto max-w-5xl px-4 pt-4">
      <div
        ref={ref}
        onScroll={onScroll}
        onTouchStart={() => {
          paused.current = true;
        }}
        onTouchEnd={() => {
          setTimeout(() => {
            paused.current = false;
          }, 6000);
        }}
        className="flex snap-x snap-mandatory overflow-x-auto rounded-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((n) => {
          const k = KINDS[n.kind] ?? KINDS.info;
          return (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                if (n.link) window.location.href = n.link;
                else if (n.body) setOpen(n);
              }}
              className={`w-full shrink-0 snap-center bg-gradient-to-r ${k.cls} p-4 text-left text-white`}
            >
              <span className="inline-block rounded-full bg-white/25 px-2 py-0.5 text-xs font-bold">
                {n.emoji || k.emoji} {k.label}
              </span>
              <b className="mt-2 block text-lg leading-tight">{n.title}</b>
              {n.body && <span className="mt-1 line-clamp-2 block text-sm text-white/90">{n.body}</span>}
              <span className="mt-2 block text-xs font-semibold text-white/80">
                {n.link ? 'Voir →' : n.body ? 'Lire la suite →' : ''}
              </span>
            </button>
          );
        })}
      </div>
      {items.length > 1 && (
        <div className="mt-2 flex justify-center gap-1.5">
          {items.map((n, i) => (
            <span
              key={n.id}
              className={`h-1.5 rounded-full transition-all ${i === index ? 'w-5 bg-brand-600' : 'w-1.5 bg-gray-300'}`}
            />
          ))}
        </div>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
          onClick={() => setOpen(null)}
        >
          <div
            className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <b className="block text-xl">
              {open.emoji} {open.title}
            </b>
            <p className="mt-3 whitespace-pre-line text-gray-700">{open.body}</p>
            <button
              type="button"
              onClick={() => setOpen(null)}
              className="mt-5 h-12 w-full rounded-xl bg-brand-600 font-bold text-white"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
