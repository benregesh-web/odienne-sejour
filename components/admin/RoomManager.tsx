'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { adminDb, BUCKET, removeFromStorage } from '@/lib/supabase-browser';
import { compressImage, imageExtension } from '@/lib/image';
import { formatPrice } from '@/lib/format';
import { btn, cardCls, inputCls, labelCls } from '@/lib/ui';
import type { Room, RoomImage } from '@/lib/types';

type Img = RoomImage & { id: string };
type RoomRow = Room & { room_images: Img[] };

function randomId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// Gestion des chambres d'un hôtel / d'une résidence : chacune a son prix, sa capacité et ses photos.
export default function RoomManager({ propertyId }: { propertyId: string }) {
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<string | null>(null); // id de la chambre ou 'new'
  const [form, setForm] = useState({ name: '', description: '', price: '', guests: '2', quantity: '1', active: true });
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploadFor, setUploadFor] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await adminDb
      .from('rooms')
      .select('*, room_images(id, image_url, is_main)')
      .eq('property_id', propertyId)
      .order('price_per_night', { ascending: true });
    if (err) setError(err.message);
    setRooms((data as unknown as RoomRow[] | null) ?? []);
    setLoading(false);
  }, [propertyId]);

  useEffect(() => {
    load();
  }, [load]);

  // Garde la fiche de l'hôtel cohérente : prix « à partir de » et capacité maximale
  async function syncProperty() {
    const { data } = await adminDb
      .from('rooms')
      .select('price_per_night, max_guests')
      .eq('property_id', propertyId)
      .eq('is_active', true);
    const list = (data as { price_per_night: number; max_guests: number }[] | null) ?? [];
    if (list.length === 0) return;
    const prices = list.map((r) => r.price_per_night);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    await adminDb
      .from('properties')
      .update({
        price_per_night: min,
        max_guests: Math.max(...list.map((r) => r.max_guests)),
        price_unit: min === max ? 'nuit' : 'a_partir',
      })
      .eq('id', propertyId);
  }

  function startNew() {
    setError('');
    setForm({ name: '', description: '', price: '', guests: '2', quantity: '1', active: true });
    setEditing('new');
  }

  function startEdit(r: RoomRow) {
    setError('');
    setForm({
      name: r.name,
      description: r.description ?? '',
      price: String(r.price_per_night),
      guests: String(r.max_guests),
      quantity: String(r.quantity),
      active: r.is_active,
    });
    setEditing(r.id);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const price = Number.parseInt(form.price, 10);
    const guests = Number.parseInt(form.guests, 10);
    const quantity = Number.parseInt(form.quantity, 10);
    if (form.name.trim().length < 2) return setError('Donnez un nom à la chambre (ex : Chambre standard).');
    if (!Number.isInteger(price) || price < 100) return setError('Indiquez un prix par nuit (minimum 100 F).');
    if (!Number.isInteger(guests) || guests < 1) return setError('Indiquez le nombre de personnes.');
    if (!Number.isInteger(quantity) || quantity < 1) return setError('Indiquez combien de chambres identiques (au moins 1).');

    setBusy('Enregistrement…');
    const row = {
      property_id: propertyId,
      name: form.name.trim(),
      description: form.description.trim() || null,
      price_per_night: price,
      max_guests: guests,
      quantity,
      is_active: form.active,
    };
    const res =
      editing === 'new'
        ? await adminDb.from('rooms').insert(row)
        : await adminDb.from('rooms').update(row).eq('id', editing as string);
    if (res.error) {
      setBusy('');
      return setError(res.error.message);
    }
    await syncProperty();
    setBusy('');
    setEditing(null);
    await load();
  }

  async function removeRoom(r: RoomRow) {
    if (!window.confirm(`Supprimer « ${r.name} » avec ses photos ? Les réservations déjà faites sont conservées.`)) return;
    setError('');
    const urls = r.room_images.map((i) => i.image_url);
    const { error: err } = await adminDb.from('rooms').delete().eq('id', r.id);
    if (err) return setError(err.message);
    await removeFromStorage(urls);
    await syncProperty();
    await load();
  }

  async function uploadPhotos(files: FileList | null) {
    const roomId = uploadFor;
    if (!files || files.length === 0 || !roomId) return;
    setError('');
    const room = rooms.find((x) => x.id === roomId);
    let hasMain = Boolean(room?.room_images.some((x) => x.is_main));
    const list = Array.from(files);

    for (let n = 0; n < list.length; n++) {
      setBusy(`Envoi de la photo ${n + 1} sur ${list.length}…`);
      try {
        const blob = await compressImage(list[n]);
        const ext = imageExtension(blob);
        if (!ext) throw new Error('Format de photo non accepté (utilisez JPG, PNG ou WebP).');
        const path = `${propertyId}/room-${randomId()}.${ext}`;
        const { error: upError } = await adminDb.storage
          .from(BUCKET)
          .upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
        if (upError) throw new Error(upError.message);
        const url = adminDb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
        const { error: dbError } = await adminDb
          .from('room_images')
          .insert({ room_id: roomId, image_url: url, is_main: !hasMain });
        if (dbError) throw new Error(dbError.message);
        hasMain = true;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Une photo n'a pas pu être envoyée.");
      }
    }
    setBusy('');
    setUploadFor(null);
    if (fileInput.current) fileInput.current.value = '';
    await load();
  }

  async function setMain(roomId: string, img: Img) {
    await adminDb.from('room_images').update({ is_main: false }).eq('room_id', roomId);
    const { error: err } = await adminDb.from('room_images').update({ is_main: true }).eq('id', img.id);
    if (err) setError(err.message);
    await load();
  }

  async function removeImage(r: RoomRow, img: Img) {
    if (!window.confirm('Supprimer cette photo ?')) return;
    const { error: err } = await adminDb.from('room_images').delete().eq('id', img.id);
    if (err) return setError(err.message);
    await removeFromStorage([img.image_url]);
    if (img.is_main) {
      const next = r.room_images.find((x) => x.id !== img.id);
      if (next) await adminDb.from('room_images').update({ is_main: true }).eq('id', next.id);
    }
    await load();
  }

  return (
    <section className={`${cardCls} space-y-4`}>
      <div>
        <h2 className="text-lg font-bold">🛏️ Chambres et prix ({rooms.length})</h2>
        <p className="text-sm text-gray-500">
          Ajoutez chaque type de chambre avec son prix et ses photos. Le client voit toutes les chambres sur la fiche et
          choisit celle qu&apos;il réserve. Le prix « à partir de » de l&apos;accueil se met à jour tout seul.
        </p>
      </div>

      {loading && <p className="text-sm text-gray-500">Chargement…</p>}
      {!loading && rooms.length === 0 && editing === null && (
        <p className="rounded-xl bg-orange-50 p-3 text-sm text-orange-800">
          Aucune chambre pour l&apos;instant : le client réserve au prix unique de la fiche. Ajoutez vos chambres pour
          afficher plusieurs prix.
        </p>
      )}

      <ul className="space-y-4">
        {rooms.map((r) => {
          const imgs = [...r.room_images].sort((a, b) => Number(b.is_main) - Number(a.is_main));
          return (
            <li key={r.id} className="space-y-3 rounded-2xl p-3 ring-1 ring-gray-200">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold leading-tight">{r.name}</p>
                  <p className="text-sm text-gray-600">
                    {formatPrice(r.price_per_night)} / nuit · 👥 {r.max_guests} · {r.quantity} chambre
                    {r.quantity > 1 ? 's' : ''}
                  </p>
                  <p className={`text-xs font-bold ${r.is_active ? 'text-green-700' : 'text-gray-500'}`}>
                    {r.is_active ? '● Visible' : '○ Cachée'}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button type="button" onClick={() => startEdit(r)} className={btn('light', 'sm')}>
                    ✏️
                  </button>
                  <button type="button" onClick={() => removeRoom(r)} className={btn('danger', 'sm')}>
                    🗑
                  </button>
                </div>
              </div>

              {imgs.length > 0 && (
                <ul className="grid grid-cols-3 gap-2">
                  {imgs.map((img) => (
                    <li key={img.id} className="overflow-hidden rounded-lg ring-1 ring-gray-200">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.image_url} alt="" loading="lazy" className="h-20 w-full object-cover" />
                      <div className="grid grid-cols-2">
                        <button
                          type="button"
                          disabled={img.is_main}
                          onClick={() => setMain(r.id, img)}
                          className="h-9 bg-brand-50 text-sm font-bold text-brand-700 disabled:bg-orange-100"
                          title="Photo principale"
                        >
                          ⭐
                        </button>
                        <button
                          type="button"
                          onClick={() => removeImage(r, img)}
                          className="h-9 bg-red-50 text-sm font-bold text-red-700"
                          title="Retirer"
                        >
                          🗑
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <label
                htmlFor="room-photo-input"
                onClick={() => setUploadFor(r.id)}
                className={`${btn('light', 'sm')} w-full cursor-pointer ${busy ? 'pointer-events-none opacity-60' : ''}`}
              >
                📷 Ajouter des photos de cette chambre
              </label>
            </li>
          );
        })}
      </ul>

      <input
        ref={fileInput}
        id="room-photo-input"
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        onChange={(e) => uploadPhotos(e.target.files)}
      />

      {editing !== null ? (
        <form onSubmit={save} className="space-y-3 rounded-2xl bg-brand-50 p-3">
          <h3 className="font-bold">{editing === 'new' ? 'Nouvelle chambre' : 'Modifier la chambre'}</h3>
          <label className="block">
            <span className={labelCls}>Nom de la chambre</span>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ex : Chambre standard, Suite VIP, Studio 2 pièces"
              className={inputCls}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className={labelCls}>Prix par nuit (F)</span>
              <input
                inputMode="numeric"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value.replace(/\D/g, '') })}
                placeholder="15000"
                className={inputCls}
              />
            </label>
            <label className="block">
              <span className={labelCls}>Personnes max.</span>
              <input
                inputMode="numeric"
                value={form.guests}
                onChange={(e) => setForm({ ...form, guests: e.target.value.replace(/\D/g, '') })}
                className={inputCls}
              />
            </label>
          </div>
          <label className="block">
            <span className={labelCls}>Combien de chambres de ce type ?</span>
            <input
              inputMode="numeric"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value.replace(/\D/g, '') })}
              className={inputCls}
            />
            <span className="mt-1 block text-xs text-gray-500">
              Ex : 10 chambres standard. Le site les déclare « complètes » seulement quand les 10 sont prises.
            </span>
          </label>
          <label className="block">
            <span className={labelCls}>Description (facultatif)</span>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Climatisée, lit double, douche chaude…"
              className="w-full rounded-xl border-2 border-gray-200 bg-white p-3 focus:border-brand-600 focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="h-6 w-6 accent-green-600"
            />
            <span className="text-sm font-semibold">Visible sur le site</span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setEditing(null)} className={btn('light')}>
              Annuler
            </button>
            <button type="submit" disabled={Boolean(busy)} className={btn('green')}>
              Enregistrer
            </button>
          </div>
          {editing === 'new' && (
            <p className="text-xs text-gray-500">Après l&apos;enregistrement, vous pourrez ajouter les photos de la chambre.</p>
          )}
        </form>
      ) : (
        <button type="button" onClick={startNew} className={`${btn('green')} w-full`}>
          ➕ Ajouter une chambre
        </button>
      )}

      {busy && <p className="rounded-xl bg-orange-50 p-3 text-sm font-semibold text-orange-800">⏳ {busy}</p>}
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">⚠️ {error}</p>}
    </section>
  );
}
