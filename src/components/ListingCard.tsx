import Link from "next/link";
import { formatFcfa } from "@/lib/constants";
import { type ListingCardData, sortedPhotos } from "@/lib/listings";

export function ListingCard({ listing, mode }: { listing: ListingCardData; mode?: "nuit" | "mois" }) {
  const cover = sortedPhotos(listing.listing_photos)[0];
  const showNight = mode !== "mois" && listing.price_per_night;
  const showMonth = mode !== "nuit" && listing.price_per_month;

  return (
    <Link href={`/annonces/${listing.id}`} className="group block">
      <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-brand-light">
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover.url}
            alt={listing.title}
            loading="lazy"
            className="h-full w-full object-cover transition group-hover:scale-105"
          />
        )}
      </div>
      <div className="mt-2">
        <p className="text-sm text-black/60">
          {listing.property_type} · {listing.neighborhood}
        </p>
        <h3 className="truncate font-semibold">{listing.title}</h3>
        <p className="text-sm">
          {showNight && (
            <span>
              <strong>{formatFcfa(listing.price_per_night)}</strong> / nuit
            </span>
          )}
          {showNight && showMonth && <span className="text-black/40"> · </span>}
          {showMonth && (
            <span>
              <strong>{formatFcfa(listing.price_per_month)}</strong> / mois
            </span>
          )}
        </p>
      </div>
    </Link>
  );
}
