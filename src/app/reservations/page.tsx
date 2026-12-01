import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { formatFcfa } from "@/lib/constants";
import {
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_STYLE,
  formatDate,
  formatDateTime,
  whatsappLink,
} from "@/lib/bookings";
import { sortedPhotos } from "@/lib/listings";
import { cancelBooking } from "./actions";

export const metadata = { title: "Mes réservations · Baobed" };

type Row = {
  id: string;
  type: "nuit" | "mois";
  start_date: string;
  end_date: string;
  guests: number;
  total_amount: number;
  deposit: number;
  status: string;
  visit_at: string | null;
  listing_id: string;
  listings: {
    id: string;
    title: string;
    neighborhood: string;
    owner_id: string;
    listing_photos: { url: string; position: number }[] | null;
  } | null;
};

export default async function ReservationsPage({
  searchParams,
}: {
  searchParams: Promise<{ nouvelle?: string }>;
}) {
  const { nouvelle } = await searchParams;
  const { supabase, user } = await requireUser("/reservations");
  await supabase.rpc("expire_stale_bookings");

  const { data } = await supabase
    .from("bookings")
    .select(
      "id, type, start_date, end_date, guests, total_amount, deposit, status, visit_at, listing_id, listings(id, title, neighborhood, owner_id, listing_photos(url, position))",
    )
    .eq("guest_id", user.id)
    .order("created_at", { ascending: false });
  const bookings = (data as unknown as Row[] | null) ?? [];

  // Numéro Mobile Money et téléphone du propriétaire : visibles une fois la demande acceptée
  const accepted = bookings.filter((b) => ["acceptee", "payee"].includes(b.status));
  const listingIds = [...new Set(accepted.map((b) => b.listing_id))];
  const ownerIds = [...new Set(accepted.map((b) => b.listings?.owner_id).filter(Boolean))] as string[];
  const [{ data: payments }, ownerPhones] = await Promise.all([
    listingIds.length
      ? supabase.from("listing_payment_info").select("listing_id, mobile_money_number").in("listing_id", listingIds)
      : Promise.resolve({ data: [] as { listing_id: string; mobile_money_number: string }[] }),
    Promise.all(
      ownerIds.map(async (id) => {
        const { data: phone } = await supabase.rpc("profile_phone", { profile_id: id });
        return [id, phone as string | null] as const;
      }),
    ).then(Object.fromEntries),
  ]);
  const paymentByListing = Object.fromEntries(
    (payments ?? []).map((p) => [p.listing_id, p.mobile_money_number]),
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-bold">Mes réservations</h1>

      {nouvelle && (
        <p className="mt-4 rounded-lg bg-green-100 p-3 text-sm text-green-900">
          Demande envoyée ! Le propriétaire va te répondre. Tu verras ici les instructions de
          paiement dès qu&apos;il aura accepté.
        </p>
      )}

      {bookings.length === 0 ? (
        <p className="mt-10 text-center text-black/60">
          Aucune réservation pour l&apos;instant.{" "}
          <Link href="/recherche" className="text-brand underline">
            Trouver un logement
          </Link>
          .
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {bookings.map((b) => {
            const l = b.listings;
            const cover = sortedPhotos(l?.listing_photos)[0];
            const momo = paymentByListing[b.listing_id];
            const ownerPhone = l ? ownerPhones[l.owner_id] : null;
            const wa = whatsappLink(
              ownerPhone,
              `Bonjour, je vous contacte depuis Baobed pour « ${l?.title} » (du ${formatDate(b.start_date)} au ${formatDate(b.end_date)}).`,
            );
            const cancellable = ["demandee", "visite_prevue", "acceptee", "payee"].includes(b.status);
            return (
              <li key={b.id} className="rounded-2xl bg-white p-4 shadow-sm">
                <div className="flex gap-3">
                  {cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cover.url} alt="" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <div className="h-20 w-20 shrink-0 rounded-lg bg-brand-light" />
                  )}
                  <div className="min-w-0 flex-1">
                    <span className={`inline-block rounded-full px-2 py-0.5 text-xs ${BOOKING_STATUS_STYLE[b.status]}`}>
                      {BOOKING_STATUS_LABEL[b.status]}
                    </span>
                    <Link href={`/annonces/${b.listing_id}`} className="mt-1 block truncate font-semibold">
                      {l?.title ?? "Logement"}
                    </Link>
                    <p className="text-sm text-black/60">
                      {b.type === "mois" ? "Au mois" : "À la nuit"} · {formatDate(b.start_date)} →{" "}
                      {formatDate(b.end_date)} · {b.guests} pers.
                    </p>
                    <p className="text-sm">
                      {formatFcfa(b.total_amount)}
                      {b.type === "mois" && b.deposit > 0 && (
                        <span className="text-black/50"> (dont caution {formatFcfa(b.deposit)})</span>
                      )}
                    </p>
                  </div>
                </div>

                {b.status === "visite_prevue" && b.visit_at && (
                  <p className="mt-3 rounded-lg bg-sky-50 p-3 text-sm">
                    Visite prévue le <strong>{formatDateTime(b.visit_at)}</strong>.
                  </p>
                )}

                {b.status === "acceptee" && (
                  <div className="mt-3 rounded-lg bg-orange-50 p-3 text-sm">
                    <p className="font-medium">Paie maintenant pour confirmer (sous 24 h) :</p>
                    <p className="mt-1">
                      Envoie <strong>{formatFcfa(b.total_amount)}</strong> par Orange Money ou Moov
                      Money au <strong>{momo ?? "numéro communiqué par le propriétaire"}</strong>.
                    </p>
                    <p className="mt-1 text-black/60">
                      Le propriétaire confirmera la réception et ta réservation passera en «
                      Confirmée ».
                    </p>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
                  {wa && ["acceptee", "payee"].includes(b.status) && (
                    <a href={wa} target="_blank" rel="noopener" className="font-medium text-green-700 underline">
                      Écrire sur WhatsApp
                    </a>
                  )}
                  {cancellable && (
                    <form action={cancelBooking}>
                      <input type="hidden" name="id" value={b.id} />
                      <button className="text-red-700 underline">Annuler</button>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
