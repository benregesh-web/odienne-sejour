'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

type Promo = {
  id: string;
  title: string;
  message: string;
  image_url: string | null;
  link: string | null;
  property_id: string | null;
};

const K_POPUP = 'os_popup_day'; // dernier jour où le pop-up a été montré
const K_BANNER = 'os_banner_closed_day'; // dernier jour où la bannière a été fermée
const K_OFF = 'os_promos_off'; // "Ne plus afficher les promos"

// Jour en cours (Côte d'Ivoire = UTC) : sert à limiter à 1 fois par jour
function today(): string {
  return new Date().toISOString().slice(0, 10);
}

// localStorage peut être bloqué (navigation privée...) : on ne plante jamais.
function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* ignoré */
  }
}

function cleanMessage(message: string, max: number): string {
  const text = message.replace(/\s*\[lien\]\.?/g, '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function hrefOf(p: Promo): string {
  return p.link || (p.property_id ? `/property/${p.property_id}` : '/');
}

function OfferLink({
  promo,
  className,
  onClick,
  children,
}: {
  promo: Promo;
  className: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  const href = hrefOf(promo);
  if (/^https?:\/\//i.test(href)) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" onClick={onClick} className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} onClick={onClick} className={className}>
      {children}
    </Link>
  );
}

export default function PromoLayer() {
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  const [promo, setPromo] = useState<Promo | null>(null);
  const [showPopup, setShowPopup] = useState(false);
  const [showBanner, setShowBanner] = useState(false);

  // On ne dérange jamais pendant une réservation
  const inBooking = pathname.startsWith('/booking');
  const onProperty = pathname.startsWith('/property/');

  useEffect(() => {
    if (!isSupabaseConfigured || read(K_OFF) === '1') return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    (async () => {
      // La base ne renvoie que les promos actives et dans leurs dates
      const { data } = await supabase
        .from('promotions')
        .select('id, title, message, image_url, link, property_id')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1);

      const latest = ((data as Promo[] | null) ?? [])[0];
      if (cancelled || !latest) return;
      setPromo(latest);

      // Bannière : visible sauf si fermée aujourd'hui
      if (read(K_BANNER) !== today()) setShowBanner(true);

      // Pop-up : 5 secondes après l'arrivée, 1 fois par jour maximum
      if (read(K_POPUP) !== today()) {
        timer = setTimeout(() => {
          if (cancelled || pathRef.current.startsWith('/booking')) return;
          write(K_POPUP, today());
          setShowPopup(true);
        }, 5000);
      }
    })();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  function closePopup() {
    setShowPopup(false);
  }

  function closeBanner() {
    write(K_BANNER, today());
    setShowBanner(false);
  }

  function disableAll() {
    write(K_OFF, '1');
    setShowPopup(false);
    setShowBanner(false);
  }

  if (!promo) return null;

  const bannerVisible = showBanner && !inBooking;
  const popupVisible = showPopup && !inBooking;

  return (
    <>
      {/* Espace en bas de page pour que la bannière ne cache pas la fin du contenu */}
      {bannerVisible && <div className="h-20 w-full shrink-0" aria-hidden="true" />}

      {/* Bannière fixe en bas (au-dessus du bouton Réserver sur les fiches) */}
      {bannerVisible && (
        <aside
          aria-label="Promotion"
          className={`fixed inset-x-0 z-40 w-full px-2 ${onProperty ? 'bottom-[78px]' : 'bottom-2'}`}
        >
          <div className="mx-auto flex w-full min-w-0 max-w-xl items-center gap-3 rounded-2xl bg-white p-2 pr-1 shadow-xl ring-1 ring-gray-200">
            {promo.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={promo.image_url} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
            ) : (
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-2xl">
                🔥
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{promo.title}</p>
              <p className="truncate text-xs text-gray-500">{cleanMessage(promo.message, 70)}</p>
            </div>
            <OfferLink
              promo={promo}
              onClick={closeBanner}
              className="flex h-10 shrink-0 items-center rounded-xl bg-accent-500 px-4 text-sm font-bold text-white active:bg-accent-600"
            >
              Voir
            </OfferLink>
            <button
              type="button"
              onClick={closeBanner}
              aria-label="Fermer la bannière"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl text-gray-500 active:bg-gray-100"
            >
              ✕
            </button>
          </div>
        </aside>
      )}

      {/* Pop-up au milieu */}
      {popupVisible && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={promo.title}
          className="fixed inset-0 z-50 flex w-full items-center justify-center bg-black/60 p-4"
          onClick={closePopup}
        >
          <div
            className="relative w-full min-w-0 max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closePopup}
              aria-label="Fermer"
              className="absolute right-2 top-2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-xl text-white"
            >
              ✕
            </button>

            {promo.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={promo.image_url} alt="" className="h-44 w-full object-cover" />
            ) : (
              <div className="flex h-32 w-full items-center justify-center bg-gradient-to-br from-orange-100 to-brand-100 text-6xl">
                🔥
              </div>
            )}

            <div className="w-full min-w-0 space-y-3 p-5">
              <h2 className="text-xl font-extrabold leading-tight">{promo.title}</h2>
              <p className="text-gray-700">{cleanMessage(promo.message, 220)}</p>

              <div className="grid w-full min-w-0 grid-cols-2 gap-2 pt-1">
                <OfferLink
                  promo={promo}
                  onClick={closePopup}
                  className="flex h-12 items-center justify-center rounded-xl bg-accent-500 font-bold text-white active:bg-accent-600"
                >
                  Voir l&apos;offre
                </OfferLink>
                <button
                  type="button"
                  onClick={closePopup}
                  className="h-12 rounded-xl border-2 border-gray-300 font-bold text-gray-700 active:bg-gray-100"
                >
                  Fermer ✕
                </button>
              </div>

              <button
                type="button"
                onClick={disableAll}
                className="block w-full py-1 text-center text-xs text-gray-500 underline"
              >
                Ne plus afficher les promos
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
