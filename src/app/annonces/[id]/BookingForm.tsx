"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { formatFcfa } from "@/lib/constants";
import { addDaysIso, addMonthsIso, formatDate, nightsBetween, todayIso } from "@/lib/bookings";
import { createBooking } from "../../reservations/actions";

type Listing = {
  id: string;
  price_per_night: number | null;
  price_per_month: number | null;
  deposit: number;
  min_months: number;
  capacity: number;
};

type Period = { start_date: string; end_date: string };

export function BookingForm({
  listing,
  loggedIn,
  busy,
}: {
  listing: Listing;
  loggedIn: boolean;
  busy: Period[];
}) {
  const [state, action, pending] = useActionState(createBooking, {});
  const [type, setType] = useState<"nuit" | "mois">(listing.price_per_night ? "nuit" : "mois");
  const today = todayIso();
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [months, setMonths] = useState(listing.min_months);

  const nights = start && end ? nightsBetween(start, end) : 0;
  const overlaps =
    start &&
    busy.some((p) => {
      const until = type === "nuit" ? end || addDaysIso(start, 1) : addMonthsIso(start, months);
      return p.start_date < until && start < p.end_date;
    });

  if (!loggedIn) {
    return (
      <Link href={`/connexion?suite=/annonces/${listing.id}`} className="btn block text-center">
        Se connecter pour réserver
      </Link>
    );
  }

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="listing_id" value={listing.id} />
      <input type="hidden" name="type" value={type} />

      {listing.price_per_night && listing.price_per_month && (
        <div className="grid grid-cols-2 gap-2 text-sm">
          {(["nuit", "mois"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`rounded-lg border px-3 py-2 ${
                type === t ? "border-brand bg-brand-light font-medium" : "border-black/20"
              }`}
            >
              {t === "nuit" ? "À la nuit" : "Au mois"}
            </button>
          ))}
        </div>
      )}

      {type === "nuit" ? (
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-xs font-medium text-black/60">Arrivée</span>
            <input
              type="date"
              name="start_date"
              required
              min={today}
              value={start}
              onChange={(e) => {
                setStart(e.target.value);
                if (end && end <= e.target.value) setEnd("");
              }}
              className="input mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-black/60">Départ</span>
            <input
              type="date"
              name="end_date"
              required
              min={start ? addDaysIso(start, 1) : addDaysIso(today, 1)}
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className="input mt-1"
            />
          </label>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-xs font-medium text-black/60">Date d&apos;entrée</span>
            <input
              type="date"
              name="start_date"
              required
              min={today}
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="input mt-1"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-black/60">Durée (mois)</span>
            <input
              type="number"
              name="months"
              required
              min={listing.min_months}
              value={months}
              onChange={(e) => setMonths(Math.max(listing.min_months, Number(e.target.value) || 0))}
              className="input mt-1"
            />
          </label>
        </div>
      )}

      <label className="block">
        <span className="text-xs font-medium text-black/60">Personnes</span>
        <select name="guests" className="input mt-1" defaultValue={1}>
          {Array.from({ length: listing.capacity }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="text-xs font-medium text-black/60">
          {type === "mois" ? "Message et créneaux pour la visite" : "Message au propriétaire"}
        </span>
        <textarea
          name="message"
          rows={3}
          maxLength={1000}
          className="input mt-1"
          placeholder={
            type === "mois"
              ? "Bonjour, je peux visiter samedi matin ou en semaine après 17 h."
              : "Bonjour, nous arrivons vers 18 h pour une mission de travail."
          }
        />
      </label>

      {type === "nuit" && nights > 0 && listing.price_per_night && (
        <p className="flex justify-between text-sm">
          <span>
            {formatFcfa(listing.price_per_night)} × {nights} nuit{nights > 1 ? "s" : ""}
          </span>
          <strong>{formatFcfa(listing.price_per_night * nights)}</strong>
        </p>
      )}
      {type === "mois" && listing.price_per_month && (
        <div className="space-y-1 text-sm">
          <p className="flex justify-between">
            <span>Premier mois</span>
            <span>{formatFcfa(listing.price_per_month)}</span>
          </p>
          {listing.deposit > 0 && (
            <p className="flex justify-between">
              <span>Caution</span>
              <span>{formatFcfa(listing.deposit)}</span>
            </p>
          )}
          <p className="flex justify-between border-t border-black/10 pt-1">
            <span>À payer à l&apos;entrée</span>
            <strong>{formatFcfa(listing.price_per_month + listing.deposit)}</strong>
          </p>
          {start && (
            <p className="text-xs text-black/50">
              Du {formatDate(start)} au {formatDate(addMonthsIso(start, months))}
            </p>
          )}
        </div>
      )}

      {overlaps && <p className="text-sm text-red-700">Ces dates chevauchent un séjour déjà réservé.</p>}
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}

      <button className="btn" disabled={pending || Boolean(overlaps)}>
        {pending ? "Envoi…" : type === "mois" ? "Demander une visite" : "Demander à réserver"}
      </button>
      <p className="text-center text-xs text-black/50">
        Rien à payer maintenant. Le propriétaire répond sous {type === "mois" ? "3 jours" : "24 h"}.
      </p>
    </form>
  );
}
