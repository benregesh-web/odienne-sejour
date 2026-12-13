'use client';

import { useEffect, useRef, useState } from 'react';
import { getPosition, mapsLink, type GeoPoint } from '@/lib/delivery';

// Carte (OpenStreetMap + Leaflet, chargés depuis un CDN) : le client touche l'endroit exact,
// sans avoir à s'y trouver. Il peut aussi utiliser sa position actuelle.
type LatLng = { lat: number; lng: number };
type LMap = {
  setView(c: [number, number], z: number): LMap;
  on(ev: string, fn: (e: { latlng: LatLng }) => void): LMap;
  remove(): void;
  invalidateSize(): void;
};
type LMarker = { setLatLng(c: [number, number]): LMarker; addTo(m: LMap): LMarker };
type LLayer = { addTo(m: LMap): LLayer; remove(): LLayer };
type LNS = {
  map(el: HTMLElement, opts?: Record<string, unknown>): LMap;
  tileLayer(url: string, opts: Record<string, unknown>): LLayer;
  marker(c: [number, number]): LMarker;
};

const LEAFLET_JS = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
const LEAFLET_CSS = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
const ODIENNE: [number, number] = [9.5036, -7.5667];

function getL(): LNS | undefined {
  return (window as unknown as { L?: LNS }).L;
}

let loading: Promise<LNS> | null = null;
function loadLeaflet(): Promise<LNS> {
  const ready = getL();
  if (ready) return Promise.resolve(ready);
  if (loading) return loading;
  loading = new Promise<LNS>((resolve, reject) => {
    if (!document.querySelector(`link[href="${LEAFLET_CSS}"]`)) {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = LEAFLET_CSS;
      document.head.appendChild(css);
    }
    const script = document.createElement('script');
    script.src = LEAFLET_JS;
    script.onload = () => {
      const L = getL();
      if (L) resolve(L);
      else reject(new Error('Carte indisponible.'));
    };
    script.onerror = () => {
      loading = null;
      reject(new Error('La carte n’a pas pu se charger. Vérifiez votre connexion.'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export default function LocationPicker({
  value,
  onChange,
  label,
}: {
  value: GeoPoint | null;
  onChange: (p: GeoPoint) => void;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LMap | null>(null);
  const markerRef = useRef<LMarker | null>(null);
  const layersRef = useRef<{ plan: LLayer; sat: LLayer; labels: LLayer } | null>(null);
  const [satellite, setSatellite] = useState(false);
  const valueRef = useRef<GeoPoint | null>(value);
  const onChangeRef = useRef<(p: GeoPoint) => void>(onChange);
  valueRef.current = value;
  onChangeRef.current = onChange;

  // Création de la carte quand on l'ouvre
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setError('');
    loadLeaflet()
      .then((L) => {
        if (cancelled || !box.current) return;
        const start: [number, number] = valueRef.current ? [valueRef.current.lat, valueRef.current.lng] : ODIENNE;
        const map = L.map(box.current, { zoomControl: true }).setView(start, valueRef.current ? 17 : 14);
        const plan = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '© OpenStreetMap',
        });
        // Vue satellite (maisons, routes, arbres) + noms des lieux par-dessus
        const sat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
          maxZoom: 19,
          maxNativeZoom: 18,
          attribution: 'Imagerie © Esri',
        });
        const labels = L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
          { maxZoom: 19, maxNativeZoom: 17 }
        );
        layersRef.current = { plan, sat, labels };
        const marker = L.marker(start);
        if (valueRef.current) marker.addTo(map);
        map.on('click', (e) => {
          onChangeRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng });
        });
        mapRef.current = map;
        markerRef.current = marker;
        plan.addTo(map);
        setTimeout(() => map.invalidateSize(), 100);
        setReady(true);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Carte indisponible.'));
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
      layersRef.current = null;
      setSatellite(false);
      setReady(false);
    };
  }, [open]);

  // Plan ou satellite
  useEffect(() => {
    const map = mapRef.current;
    const layers = layersRef.current;
    if (!ready || !map || !layers) return;
    layers.plan.remove();
    layers.sat.remove();
    layers.labels.remove();
    if (satellite) {
      layers.sat.addTo(map);
      layers.labels.addTo(map);
    } else {
      layers.plan.addTo(map);
    }
  }, [satellite, ready]);

  // Le repère suit l'endroit choisi
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!ready || !map || !marker || !value) return;
    marker.setLatLng([value.lat, value.lng]).addTo(map);
  }, [value, ready]);

  async function useMyPosition() {
    setBusy(true);
    setError('');
    try {
      const p = await getPosition();
      onChange(p);
      mapRef.current?.setView([p.lat, p.lng], 17);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Position introuvable.');
    }
    setBusy(false);
  }

  const link = value ? mapsLink(value.lat, value.lng) : null;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-12 items-center justify-center rounded-xl border-2 border-brand-600 px-2 text-center text-sm font-bold text-brand-700 active:bg-brand-50"
        >
          {open ? 'Fermer la carte' : value ? '✅ Endroit choisi · modifier' : label}
        </button>
        <button
          type="button"
          onClick={useMyPosition}
          disabled={busy}
          className="flex min-h-12 items-center justify-center rounded-xl border-2 border-gray-300 px-2 text-center text-sm font-bold text-gray-700 active:bg-gray-50 disabled:opacity-60"
        >
          {busy ? 'Recherche…' : '📍 Ma position'}
        </button>
      </div>

      {open && (
        <div className="space-y-1">
          <p className="text-xs text-gray-600">
            Déplacez la carte, zoomez, puis <b>touchez l’endroit exact</b>. Le bouton 🛰️ montre les maisons et les routes.
          </p>
          <div className="relative">
            <div ref={box} className="h-72 w-full overflow-hidden rounded-xl border border-gray-300 bg-gray-100" />
            <button
              type="button"
              onClick={() => setSatellite((s) => !s)}
              className="absolute bottom-2 left-2 z-[1000] rounded-lg bg-white px-3 py-2 text-xs font-bold text-gray-800 shadow-md ring-1 ring-gray-300 active:bg-gray-100"
            >
              {satellite ? '🗺️ Plan' : '🛰️ Satellite (maisons, routes)'}
            </button>
          </div>
          {value && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-11 w-full rounded-xl bg-brand-600 text-sm font-bold text-white active:bg-brand-700"
            >
              ✅ Valider cet endroit
            </button>
          )}
        </div>
      )}

      {!open && value && link && (
        <a href={link} target="_blank" rel="noopener noreferrer" className="block text-xs font-semibold text-brand-700 underline">
          Voir cet endroit sur la carte
        </a>
      )}
      {error && <p className="text-xs font-medium text-red-700">⚠️ {error}</p>}
    </div>
  );
}
