"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/images";
import { MAX_PHOTOS, NEIGHBORHOODS, PROPERTY_TYPES } from "@/lib/constants";

type Amenity = { id: number; name: string };
type Mode = "nuit" | "mois" | "les_deux";

function toInt(v: FormDataEntryValue | null) {
  const n = Number(String(v ?? "").replace(/\s/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

export function ListingForm({ userId, amenities }: { userId: string; amenities: Amenity[] }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("nuit");
  const [photos, setPhotos] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);

  const previews = useMemo(() => photos.map((f) => URL.createObjectURL(f)), [photos]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const byNight = mode !== "mois";
  const byMonth = mode !== "nuit";

  function addPhotos(files: FileList | null) {
    if (!files) return;
    const images = Array.from(files).filter((f) => f.type.startsWith("image/"));
    setPhotos((prev) => [...prev, ...images].slice(0, MAX_PHOTOS));
  }

  function removePhoto(index: number) {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  }

  function movePhotoFirst(index: number) {
    setPhotos((prev) => [prev[index], ...prev.filter((_, i) => i !== index)]);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);

    const pricePerNight = byNight ? toInt(form.get("price_per_night")) : null;
    const pricePerMonth = byMonth ? toInt(form.get("price_per_month")) : null;
    if (byNight && !pricePerNight) return setError("Indique le prix par nuit.");
    if (byMonth && !pricePerMonth) return setError("Indique le loyer mensuel.");
    if (photos.length === 0) return setError("Ajoute au moins une photo.");

    const supabase = createClient();
    setProgress("Création de l'annonce…");

    const { data: listing, error: insertError } = await supabase
      .from("listings")
      .insert({
        owner_id: userId,
        title: String(form.get("title") ?? "").trim(),
        description: String(form.get("description") ?? "").trim(),
        neighborhood: String(form.get("neighborhood") ?? ""),
        property_type: String(form.get("property_type") ?? ""),
        bedrooms: toInt(form.get("bedrooms")) ?? 0,
        capacity: toInt(form.get("capacity")) ?? 1,
        price_per_night: pricePerNight,
        price_per_month: pricePerMonth,
        deposit: byMonth ? (toInt(form.get("deposit")) ?? 0) : 0,
        min_months: byMonth ? (toInt(form.get("min_months")) ?? 1) : 1,
        cancellation_policy: String(form.get("cancellation_policy") ?? "souple"),
      })
      .select("id")
      .single();

    if (insertError || !listing) {
      setProgress(null);
      return setError("Impossible de créer l'annonce. Vérifie les champs et réessaie.");
    }

    try {
      const { error: paymentError } = await supabase.from("listing_payment_info").insert({
        listing_id: listing.id,
        mobile_money_number: String(form.get("mobile_money_number") ?? "").trim(),
      });
      if (paymentError) throw paymentError;

      for (let i = 0; i < photos.length; i++) {
        setProgress(`Envoi des photos (${i + 1}/${photos.length})…`);
        const blob = await compressImage(photos[i]);
        const path = `${userId}/${listing.id}/${i}-${Date.now()}.jpg`;
        const { error: uploadError } = await supabase.storage
          .from("listing-photos")
          .upload(path, blob, { contentType: "image/jpeg" });
        if (uploadError) throw uploadError;

        const {
          data: { publicUrl },
        } = supabase.storage.from("listing-photos").getPublicUrl(path);
        const { error: photoError } = await supabase
          .from("listing_photos")
          .insert({ listing_id: listing.id, url: publicUrl, position: i });
        if (photoError) throw photoError;
      }

      const selected = form.getAll("amenities").map((v) => Number(v));
      if (selected.length > 0) {
        setProgress("Enregistrement des équipements…");
        const { error: amenitiesError } = await supabase
          .from("listing_amenities")
          .insert(selected.map((amenity_id) => ({ listing_id: listing.id, amenity_id })));
        if (amenitiesError) throw amenitiesError;
      }
    } catch {
      // On ne laisse pas une annonce à moitié créée.
      await supabase.from("listings").delete().eq("id", listing.id);
      setProgress(null);
      return setError("L'envoi a échoué. Vérifie ta connexion et réessaie.");
    }

    router.push("/mes-annonces?nouvelle=1");
    router.refresh();
  }

  const busy = progress !== null;

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-8">
      <fieldset className="space-y-4">
        <legend className="text-lg font-semibold">Le logement</legend>
        <label className="block">
          <span className="text-sm font-medium">Titre de l&apos;annonce</span>
          <input
            name="title"
            required
            maxLength={80}
            className="input mt-1"
            placeholder="Villa 3 chambres climatisée avec cour"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-sm font-medium">Quartier</span>
            <select name="neighborhood" required className="input mt-1" defaultValue="">
              <option value="" disabled>
                Choisir
              </option>
              {NEIGHBORHOODS.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium">Type</span>
            <select name="property_type" required className="input mt-1" defaultValue="">
              <option value="" disabled>
                Choisir
              </option>
              {PROPERTY_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium">Chambres</span>
            <input name="bedrooms" type="number" min={0} defaultValue={1} className="input mt-1" />
          </label>
          <label className="block">
            <span className="text-sm font-medium">Personnes max.</span>
            <input name="capacity" type="number" min={1} defaultValue={2} className="input mt-1" />
          </label>
        </div>
        <label className="block">
          <span className="text-sm font-medium">Description</span>
          <textarea
            name="description"
            rows={4}
            className="input mt-1"
            placeholder="Accès, environnement, ce qui est inclus (eau, électricité, ménage)…"
          />
        </label>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-lg font-semibold">Photos</legend>
        <p className="text-sm text-black/60">
          Jusqu&apos;à {MAX_PHOTOS} photos. La première sera la photo principale. Elles sont
          réduites automatiquement avant l&apos;envoi.
        </p>
        {photos.length > 0 && (
          <ul className="grid grid-cols-3 gap-2">
            {photos.map((file, i) => (
              <li key={`${file.name}-${i}`} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previews[i]}
                  alt=""
                  className="aspect-square w-full rounded-lg object-cover"
                />
                {i === 0 ? (
                  <span className="absolute left-1 top-1 rounded bg-brand px-1.5 text-xs text-white">
                    Principale
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => movePhotoFirst(i)}
                    className="absolute left-1 top-1 rounded bg-white/90 px-1.5 text-xs"
                  >
                    Mettre en 1er
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => removePhoto(i)}
                  aria-label="Retirer la photo"
                  className="absolute right-1 top-1 rounded-full bg-white/90 px-2 text-sm"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        {photos.length < MAX_PHOTOS && (
          <label className="flex cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-black/20 p-6 text-sm text-black/60">
            + Ajouter des photos
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => {
                addPhotos(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        )}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-lg font-semibold">Prix</legend>
        <div className="grid grid-cols-3 gap-2 text-sm">
          {(
            [
              ["nuit", "À la nuit"],
              ["mois", "Au mois"],
              ["les_deux", "Les deux"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setMode(value)}
              className={`rounded-lg border px-3 py-2 ${
                mode === value ? "border-brand bg-brand-light font-medium" : "border-black/20"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {byNight && (
          <label className="block">
            <span className="text-sm font-medium">Prix par nuit (FCFA)</span>
            <input name="price_per_night" type="number" min={1} className="input mt-1" placeholder="25000" />
          </label>
        )}
        {byMonth && (
          <div className="grid grid-cols-2 gap-3">
            <label className="col-span-2 block">
              <span className="text-sm font-medium">Loyer mensuel (FCFA)</span>
              <input name="price_per_month" type="number" min={1} className="input mt-1" placeholder="150000" />
            </label>
            <label className="block">
              <span className="text-sm font-medium">Caution (FCFA)</span>
              <input name="deposit" type="number" min={0} className="input mt-1" placeholder="150000" />
            </label>
            <label className="block">
              <span className="text-sm font-medium">Durée min. (mois)</span>
              <input name="min_months" type="number" min={1} defaultValue={1} className="input mt-1" />
            </label>
          </div>
        )}
        <label className="block">
          <span className="text-sm font-medium">Annulation</span>
          <select name="cancellation_policy" className="input mt-1" defaultValue="souple">
            <option value="souple">Souple (remboursé jusqu&apos;à 48 h avant)</option>
            <option value="stricte">Stricte (50 % jusqu&apos;à 7 jours avant)</option>
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium">Numéro Orange Money / Moov Money</span>
          <input
            name="mobile_money_number"
            type="tel"
            required
            className="input mt-1"
            placeholder="+226 70 00 00 00"
          />
          <span className="mt-1 block text-xs text-black/50">
            Communiqué au voyageur seulement après acceptation de sa demande.
          </span>
        </label>
      </fieldset>

      {amenities.length > 0 && (
        <fieldset>
          <legend className="text-lg font-semibold">Équipements</legend>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {amenities.map((a) => (
              <label key={a.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="amenities" value={a.id} className="accent-brand" />
                {a.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {error && <p className="text-sm text-red-700">{error}</p>}
      <button className="btn" disabled={busy}>
        {progress ?? "Envoyer pour validation"}
      </button>
      <p className="text-center text-xs text-black/50">
        L&apos;annonce sera visible après validation par l&apos;équipe Baobed.
      </p>
    </form>
  );
}
