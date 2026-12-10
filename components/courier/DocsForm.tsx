'use client';

import { useState } from 'react';
import { courierDb, COURIER_BUCKET } from '@/lib/supabase-browser';
import { compressImage, imageExtension } from '@/lib/image';
import type { Courier, Vehicle } from '@/lib/types';
import { btn, cardCls, inputCls, labelCls } from '@/lib/ui';

type Slot = 'id_front' | 'id_back' | 'selfie' | 'vehicle_papers' | 'plate_photo';

const SLOTS: { key: Slot; label: string; hint: string; field: keyof Courier }[] = [
  { key: 'id_front', label: "Pièce d'identité : recto (face avant)", hint: 'CNI, passeport ou permis. Texte bien lisible.', field: 'id_front_path' },
  { key: 'id_back', label: "Pièce d'identité : verso (face arrière)", hint: 'Le dos de la même pièce.', field: 'id_back_path' },
  { key: 'selfie', label: 'Votre photo (visage)', hint: 'Une photo de vous, de face, en plein jour, sans lunettes de soleil.', field: 'selfie_path' },
  { key: 'vehicle_papers', label: "Papiers de l'engin (carte grise)", hint: 'Les papiers de votre moto, tricycle ou voiture.', field: 'vehicle_papers_path' },
  { key: 'plate_photo', label: "Photo de la plaque d'immatriculation", hint: "La plaque de l'engin, chiffres bien visibles.", field: 'plate_photo_path' },
];

function randomId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// Informations du livreur + 5 photos envoyées dans un espace privé.
// Utilisé à l'inscription et pour compléter ou refaire le dossier.
export default function DocsForm({ courier, onDone }: { courier: Courier; onDone: () => void }) {
  const [files, setFiles] = useState<Partial<Record<Slot, File>>>({});
  const [previews, setPreviews] = useState<Partial<Record<Slot, string>>>({});
  const [name, setName] = useState(courier.full_name);
  const [phone, setPhone] = useState(courier.phone);
  const [vehicle, setVehicle] = useState<Vehicle>(courier.vehicle);
  const [plate, setPlate] = useState(courier.plate ?? '');
  const [momoPhone, setMomoPhone] = useState(courier.momo_phone ?? '');
  const [momoOp, setMomoOp] = useState(courier.momo_operator ?? 'Orange');
  const [same, setSame] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  function pick(slot: Slot, file: File | undefined) {
    if (!file) return;
    setFiles((f) => ({ ...f, [slot]: file }));
    setPreviews((p) => ({ ...p, [slot]: URL.createObjectURL(file) }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    for (const s of SLOTS) {
      if (!files[s.key] && !courier[s.field]) return setError(`Ajoutez la photo : ${s.label}.`);
    }
    if (plate.trim().length < 3) return setError("Indiquez le numéro de la plaque d'immatriculation.");
    if (momoPhone.replace(/\D/g, '').length < 8) return setError('Indiquez votre numéro Mobile Money pour recevoir vos gains.');
    if (!same) return setError('Cochez la case : la personne sur la photo est bien la même que sur la pièce.');

    const { data: sess } = await courierDb.auth.getSession();
    const uid = sess.session?.user.id;
    if (!uid) return setError('Session expirée. Reconnectez-vous.');

    const paths: Partial<Record<Slot, string>> = {};
    try {
      let n = 0;
      const todo = SLOTS.filter((s) => files[s.key]);
      for (const s of todo) {
        n++;
        setBusy(`Envoi de la photo ${n} sur ${todo.length}…`);
        const blob = await compressImage(files[s.key] as File, 1800, 0.85);
        const ext = imageExtension(blob);
        if (!ext) throw new Error('Format de photo non accepté (utilisez JPG, PNG ou WebP).');
        const path = `${uid}/${s.key}-${randomId()}.${ext}`;
        const { error: up } = await courierDb.storage
          .from(COURIER_BUCKET)
          .upload(path, blob, { contentType: blob.type, cacheControl: '3600' });
        if (up) throw new Error(up.message);
        paths[s.key] = path;
      }

      setBusy('Enregistrement…');
      const { error: rpc } = await courierDb.rpc('courier_save_documents', {
        p_full_name: name,
        p_phone: phone,
        p_vehicle: vehicle,
        p_plate: plate,
        p_momo_phone: momoPhone,
        p_momo_operator: momoOp,
        p_id_front: paths.id_front ?? null,
        p_id_back: paths.id_back ?? null,
        p_selfie: paths.selfie ?? null,
        p_vehicle_papers: paths.vehicle_papers ?? null,
        p_plate_photo: paths.plate_photo ?? null,
      });
      if (rpc) throw new Error(rpc.message);
    } catch (err) {
      setBusy('');
      return setError(err instanceof Error ? err.message : "L'envoi a échoué. Réessayez.");
    }
    setBusy('');
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className={`${cardCls} space-y-3`}>
        <h2 className="text-lg font-bold">Vos informations</h2>
        <label className="block">
          <span className={labelCls}>Nom complet (comme sur la pièce)</span>
          <input required value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
        </label>
        <label className="block">
          <span className={labelCls}>Téléphone (WhatsApp)</span>
          <input required type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={labelCls}>Votre engin</span>
            <select value={vehicle} onChange={(e) => setVehicle(e.target.value as Vehicle)} className={inputCls}>
              <option value="moto">🏍️ Moto</option>
              <option value="tricycle">🛺 Tricycle</option>
              <option value="voiture">🚗 Voiture</option>
            </select>
          </label>
          <label className="block">
            <span className={labelCls}>Plaque</span>
            <input required value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="1234 AB 01" className={inputCls} />
          </label>
        </div>
      </div>

      <div className={`${cardCls} space-y-3`}>
        <h2 className="text-lg font-bold">Pour recevoir vos gains</h2>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={labelCls}>Opérateur</span>
            <select value={momoOp} onChange={(e) => setMomoOp(e.target.value)} className={inputCls}>
              {['Orange', 'MTN', 'Moov', 'Wave'].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={labelCls}>Numéro Mobile Money</span>
            <input required type="tel" inputMode="tel" value={momoPhone} onChange={(e) => setMomoPhone(e.target.value)} className={inputCls} />
          </label>
        </div>
      </div>

      <div className={`${cardCls} space-y-4`}>
        <div>
          <h2 className="text-lg font-bold">Vos papiers (5 photos)</h2>
          <p className="text-sm text-gray-500">
            Prenez des photos nettes. Elles sont stockées dans un espace privé : seule l&apos;équipe Odienné Séjour les voit,
            uniquement pour vérifier votre dossier.
          </p>
        </div>
        {SLOTS.map((s) => {
          const has = Boolean(files[s.key] || courier[s.field]);
          return (
            <div key={s.key} className="space-y-2">
              <p className="font-semibold">
                {has ? '✅' : '📷'} {s.label}
              </p>
              <p className="text-xs text-gray-500">{s.hint}</p>
              {previews[s.key] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previews[s.key]} alt="" className="h-40 w-full rounded-xl object-cover ring-1 ring-gray-200" />
              )}
              <input
                id={`doc-${s.key}`}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => pick(s.key, e.target.files?.[0])}
              />
              <label htmlFor={`doc-${s.key}`} className={`${btn('light', 'sm')} w-full cursor-pointer`}>
                {has ? 'Changer cette photo' : 'Prendre ou choisir la photo'}
              </label>
            </div>
          );
        })}
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-white p-4 shadow-sm">
        <input
          type="checkbox"
          checked={same}
          onChange={(e) => setSame(e.target.checked)}
          className="mt-0.5 h-6 w-6 shrink-0 accent-green-600"
        />
        <span className="text-sm">
          Je confirme que <b>la personne sur ma photo est la même que celle de la pièce d&apos;identité</b>, et que les papiers
          et la plaque sont ceux de mon engin.
        </span>
      </label>

      {busy && <p className="rounded-xl bg-orange-50 p-3 text-sm font-semibold text-orange-800">⏳ {busy}</p>}
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">⚠️ {error}</p>}

      <button disabled={Boolean(busy)} className={`${btn('orange')} w-full`}>
        {busy ? 'Patientez…' : '📨 Envoyer mon dossier'}
      </button>
    </form>
  );
}
