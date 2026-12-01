import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { formatFcfa } from "@/lib/constants";
import {
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_STYLE,
  formatDate,
  formatDateTime,
  todayIso,
  whatsappLink,
} from "@/lib/bookings";
import { updateBookingStatus } from "./actions";

export const metadata = { title: "Demandes reçues · Baobed" };

type Row = {
  id: string;
  type: "nuit" | "mois";
  start_date: string;
  end_date: string;
  guests: number;
  total_amount: number;
  status: string;
  message: string | null;
  visit_at: string | null;
  guest_id: string;
  created_at: string;
  listings: { id: string; title: string; owner_id: string } | null;
  profiles: { full_name: string | null } | null;
};

const ACTIVE = ["demandee", "visite_prevue", "acceptee", "payee"];

function ActionButton({ id, status, label, tone = "primary" }: { id: string; status: string; label: string; tone?: "primary" | "plain" | "danger" }) {
  const cls =
    tone === "primary"
      ? "rounded-lg bg-brand px-4 py-2 text-white"
      : tone === "danger"
        ? "rounded-lg border border-red-300 px-4 py-2 text-red-700"
        : "rounded-lg border border-black/20 px-4 py-2";
  return (
    <form action={updateBookingStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button className={`text-sm font-medium ${cls}`}>{label}</button>
    </form>
  );
}

export default async function DemandesPage() {
  const { supabase, user } = await requireUser("/demandes");
  await supabase.rpc("expire_stale_bookings");

  const { data } = await supabase
    .from("bookings")
    .select(
      "id, type, start_date, end_date, guests, total_amount, status, message, visit_at, guest_id, created_at, listings!inner(id, title, owner_id), profiles(full_name)",
    )
    .eq("listings.owner_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = (data as unknown as Row[] | null) ?? [];
  const active = rows.filter((r) => ACTIVE.includes(r.status));
  const past = rows.filter((r) => !ACTIVE.includes(r.status));

  const guestPhones: Record<string, string | null> = Object.fromEntries(
    await Promise.all(
      [...new Set(active.map((r) => r.guest_id))].map(async (id) => {
        const { data: phone } = await supabase.rpc("profile_phone", { profile_id: id });
        return [id, phone as string | null] as const;
      }),
    ),
  );
  const today = todayIso();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Demandes reçues</h1>
        <Link href="/mes-annonces" className="text-sm text-brand underline">
          Mes annonces
        </Link>
      </div>

      {active.length === 0 ? (
        <p className="mt-10 text-center text-black/60">Aucune demande en cours.</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {active.map((r) => {
            const guestName = r.profiles?.full_name?.trim() || "Un voyageur";
            const wa = whatsappLink(
              guestPhones[r.guest_id],
              `Bonjour ${guestName.split(/\s+/)[0]}, c'est au sujet de votre demande Baobed pour « ${r.listings?.title} ».`,
            );
            return (
              <li key={r.id} className="rounded-2xl bg-white p-4 shadow-sm">
                <span className={`inline-block rounded-full px-2 py-0.5 text-xs ${BOOKING_STATUS_STYLE[r.status]}`}>
                  {r.status === "acceptee" ? "Acceptée, paiement attendu" : BOOKING_STATUS_LABEL[r.status]}
                </span>
                <p className="mt-1 font-semibold">{r.listings?.title}</p>
                <p className="text-sm">
                  <strong>{guestName}</strong> · {r.guests} pers. ·{" "}
                  {r.type === "mois" ? "au mois" : "à la nuit"}
                </p>
                <p className="text-sm text-black/60">
                  {formatDate(r.start_date)} → {formatDate(r.end_date)} · {formatFcfa(r.total_amount)}
                  {r.type === "mois" && " à l'entrée"}
                </p>
                {r.message && (
                  <p className="mt-2 whitespace-pre-line rounded-lg bg-black/5 p-3 text-sm">« {r.message} »</p>
                )}
                {r.status === "visite_prevue" && r.visit_at && (
                  <p className="mt-2 text-sm">
                    Visite prévue le <strong>{formatDateTime(r.visit_at)}</strong>
                  </p>
                )}
                {r.status === "acceptee" && (
                  <p className="mt-2 text-sm text-black/60">
                    Clique « Paiement reçu » quand l&apos;argent est arrivé sur ton Mobile Money.
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  {r.status === "demandee" && r.type === "mois" && (
                    <form action={updateBookingStatus} className="flex w-full flex-wrap items-end gap-2">
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value="visite_prevue" />
                      <label className="flex-1">
                        <span className="text-xs text-black/60">Date et heure de visite</span>
                        <input type="datetime-local" name="visit_at" required className="input mt-1" />
                      </label>
                      <button className="rounded-lg border border-black/20 px-4 py-2 text-sm font-medium">
                        Planifier la visite
                      </button>
                    </form>
                  )}
                  {["demandee", "visite_prevue"].includes(r.status) && (
                    <>
                      <ActionButton id={r.id} status="acceptee" label="Accepter" />
                      <ActionButton id={r.id} status="refusee" label="Refuser" tone="plain" />
                    </>
                  )}
                  {r.status === "acceptee" && (
                    <>
                      <ActionButton id={r.id} status="payee" label="Paiement reçu" />
                      <ActionButton id={r.id} status="annulee" label="Annuler" tone="danger" />
                    </>
                  )}
                  {r.status === "payee" && (
                    <>
                      {r.end_date <= today && (
                        <ActionButton id={r.id} status="terminee" label="Séjour terminé" />
                      )}
                      <ActionButton id={r.id} status="annulee" label="Annuler" tone="danger" />
                    </>
                  )}
                  {wa && (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noopener"
                      className="self-center px-2 text-sm font-medium text-green-700 underline"
                    >
                      WhatsApp
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {past.length > 0 && (
        <>
          <h2 className="mt-10 text-lg font-semibold">Historique</h2>
          <ul className="mt-3 divide-y divide-black/10 text-sm">
            {past.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 truncate">
                  {r.profiles?.full_name ?? "Voyageur"} · {r.listings?.title} ·{" "}
                  {formatDate(r.start_date)}
                </span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${BOOKING_STATUS_STYLE[r.status]}`}>
                  {BOOKING_STATUS_LABEL[r.status]}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
