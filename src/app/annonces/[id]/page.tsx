import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { LISTING_STATUS_LABEL, formatFcfa } from "@/lib/constants";
import { sortedPhotos } from "@/lib/listings";
import { createClient } from "@/lib/supabase/server";
import { BookingForm } from "./BookingForm";

type Props = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function getListing(id: string) {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("listings")
    .select(
      "id, owner_id, title, description, neighborhood, property_type, bedrooms, capacity, price_per_night, price_per_month, deposit, min_months, cancellation_policy, status, created_at, listing_photos(url, position), listing_amenities(amenities(name)), profiles(full_name, id_verified, created_at)",
    )
    .eq("id", id)
    .maybeSingle();
  return data;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const listing = await getListing((await params).id);
  if (!listing) return { title: "Annonce introuvable · Baobed" };
  return {
    title: `${listing.title} · ${listing.neighborhood} · Baobed`,
    description: listing.description?.slice(0, 150) ?? undefined,
  };
}

function firstName(fullName?: string | null) {
  const first = fullName?.trim().split(/\s+/)[0];
  if (!first) return "le propriétaire";
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}

export default async function AnnoncePage({ params }: Props) {
  const { id } = await params;
  const listing = await getListing(id);
  if (!listing) notFound();

  const supabase = await createClient();
  const [{ data: reviews }, { data: auth }, { data: busy }] = await Promise.all([
    supabase
      .from("reviews")
      .select("id, rating, comment, published_at, profiles(full_name), bookings!inner(listing_id)")
      .eq("bookings.listing_id", id)
      .eq("target", "logement")
      .not("published_at", "is", null)
      .order("published_at", { ascending: false })
      .limit(20),
    supabase.auth.getUser(),
    supabase.rpc("listing_busy_periods", { p_listing: id }),
  ]);

  const photos = sortedPhotos(listing.listing_photos);
  // Sans types générés, Supabase ne sait pas si la relation est un objet ou une liste.
  const amenities = (listing.listing_amenities ?? [])
    .flatMap((la: { amenities: unknown }) =>
      ([] as { name?: string }[]).concat(la.amenities as { name?: string } | { name?: string }[]),
    )
    .map((a) => a?.name)
    .filter((n): n is string => Boolean(n));
  const owner = Array.isArray(listing.profiles) ? listing.profiles[0] : listing.profiles;
  const isOwner = auth.user?.id === listing.owner_id;
  const bookingForm = (
    <BookingForm
      listing={{
        id: listing.id,
        price_per_night: listing.price_per_night,
        price_per_month: listing.price_per_month,
        deposit: listing.deposit,
        min_months: listing.min_months,
        capacity: listing.capacity,
      }}
      loggedIn={Boolean(auth.user)}
      busy={(busy as { start_date: string; end_date: string }[] | null) ?? []}
    />
  );
  const avg =
    reviews && reviews.length
      ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  return (
    <div className="mx-auto max-w-5xl pb-28 sm:px-4 sm:py-6">
      {listing.status !== "publiee" && (
        <p className="bg-amber-100 px-4 py-2 text-sm text-amber-900 sm:rounded-lg">
          {isOwner ? "Aperçu propriétaire : " : ""}cette annonce n&apos;est pas visible du public (
          {LISTING_STATUS_LABEL[listing.status].toLowerCase()}).
        </p>
      )}

      {/* Galerie : défilement horizontal sur mobile, grille sur grand écran */}
      <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto sm:grid sm:grid-cols-4 sm:grid-rows-2 sm:overflow-visible sm:rounded-2xl">
        {photos.length === 0 && <div className="aspect-[4/3] w-full bg-brand-light" />}
        {photos.slice(0, 5).map((p, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={p.url}
            src={p.url}
            alt={`${listing.title}, photo ${i + 1}`}
            loading={i === 0 ? "eager" : "lazy"}
            className={`aspect-[4/3] w-[88%] shrink-0 snap-center object-cover sm:aspect-auto sm:h-full sm:w-full ${
              i === 0 ? "sm:col-span-2 sm:row-span-2" : ""
            }`}
          />
        ))}
      </div>
      {photos.length > 5 && (
        <p className="px-4 pt-1 text-xs text-black/50 sm:px-0">+ {photos.length - 5} autre{photos.length - 5 > 1 ? "s" : ""} photo{photos.length - 5 > 1 ? "s" : ""}</p>
      )}

      <div className="mt-6 grid gap-8 px-4 sm:px-0 lg:grid-cols-[1fr_320px]">
        <div>
          <p className="text-sm text-black/60">
            {listing.property_type} · {listing.neighborhood}, Ouagadougou
          </p>
          <h1 className="mt-1 text-2xl font-bold">{listing.title}</h1>
          <p className="mt-1 text-sm">
            {listing.bedrooms} chambre{listing.bedrooms > 1 ? "s" : ""} · {listing.capacity} personne
            {listing.capacity > 1 ? "s" : ""} max.
            {avg && (
              <>
                {" "}
                · ★ {avg} ({reviews!.length} avis)
              </>
            )}
          </p>

          <div className="mt-6 flex items-center gap-3 border-y border-black/10 py-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-white">
              {firstName(owner?.full_name).charAt(0).toUpperCase()}
            </div>
            <div className="text-sm">
              <p className="font-medium">Proposé par {firstName(owner?.full_name)}</p>
              <p className="text-black/60">
                {owner?.id_verified ? "Identité vérifiée" : "Identité non vérifiée"}
              </p>
            </div>
          </div>

          {listing.description && (
            <section className="mt-6">
              <h2 className="text-lg font-semibold">Le logement</h2>
              <p className="mt-2 whitespace-pre-line text-black/80">{listing.description}</p>
            </section>
          )}

          {amenities.length > 0 && (
            <section className="mt-6">
              <h2 className="text-lg font-semibold">Équipements</h2>
              <ul className="mt-2 grid grid-cols-2 gap-2 text-sm">
                {amenities.map((a) => (
                  <li key={a}>✓ {a}</li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-6">
            <h2 className="text-lg font-semibold">Conditions</h2>
            <ul className="mt-2 space-y-1 text-sm text-black/80">
              <li>
                Annulation{" "}
                {listing.cancellation_policy === "stricte"
                  ? "stricte : 50 % remboursé jusqu'à 7 jours avant l'arrivée."
                  : "souple : remboursement complet jusqu'à 48 h avant l'arrivée."}
              </li>
              {listing.price_per_month && (
                <li>
                  Location au mois : {listing.min_months} mois minimum
                  {listing.deposit ? `, caution de ${formatFcfa(listing.deposit)}` : ", sans caution"}.
                  Une visite est proposée avant de s&apos;engager.
                </li>
              )}
              <li>Paiement par Orange Money ou Moov Money, après acceptation de ta demande.</li>
            </ul>
          </section>

          {!isOwner && listing.status === "publiee" && (
            <section id="reserver" className="mt-6 scroll-mt-4 lg:hidden">
              <h2 className="text-lg font-semibold">Réserver</h2>
              <div className="mt-3">{bookingForm}</div>
            </section>
          )}

          <section className="mt-6">
            <h2 className="text-lg font-semibold">
              Avis {reviews?.length ? `(${reviews.length})` : ""}
            </h2>
            {!reviews?.length ? (
              <p className="mt-2 text-sm text-black/60">Pas encore d&apos;avis sur ce logement.</p>
            ) : (
              <ul className="mt-2 space-y-4">
                {reviews.map((r) => {
                  const author = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
                  return (
                    <li key={r.id} className="text-sm">
                      <p className="font-medium">
                        {firstName(author?.full_name)} · {"★".repeat(r.rating)}
                        <span className="text-black/20">{"★".repeat(5 - r.rating)}</span>
                      </p>
                      {r.comment && <p className="mt-1 text-black/80">{r.comment}</p>}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Encadré prix : barre fixe en bas sur mobile, colonne à droite sur grand écran */}
        <aside className="fixed inset-x-0 bottom-0 z-10 border-t border-black/10 bg-white p-4 lg:sticky lg:top-6 lg:self-start lg:rounded-2xl lg:border lg:shadow-sm">
          <div className="flex items-center justify-between gap-4 lg:block">
            <div className="text-sm">
              {listing.price_per_night && (
                <p>
                  <strong className="text-lg">{formatFcfa(listing.price_per_night)}</strong> / nuit
                </p>
              )}
              {listing.price_per_month && (
                <p>
                  <strong className="text-lg">{formatFcfa(listing.price_per_month)}</strong> / mois
                </p>
              )}
            </div>
            {isOwner ? (
              <Link
                href="/mes-annonces"
                className="rounded-lg border border-black/20 px-4 py-3 text-center text-sm font-medium lg:mt-4 lg:block"
              >
                Gérer mon annonce
              </Link>
            ) : listing.status === "publiee" ? (
              <a
                href="#reserver"
                className="rounded-lg bg-brand px-5 py-3 text-sm font-medium text-white lg:hidden"
              >
                Réserver
              </a>
            ) : null}
          </div>
          {!isOwner && listing.status === "publiee" && (
            <div className="mt-4 hidden lg:block">{bookingForm}</div>
          )}
        </aside>
      </div>
    </div>
  );
}
