import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { LISTING_STATUS_LABEL, formatFcfa } from "@/lib/constants";
import { deleteListing, toggleHidden } from "./actions";

export const metadata = { title: "Mes annonces · Baobed" };

const STATUS_STYLE: Record<string, string> = {
  en_attente: "bg-amber-100 text-amber-900",
  publiee: "bg-green-100 text-green-900",
  masquee: "bg-black/10 text-black/70",
};

export default async function MesAnnoncesPage({
  searchParams,
}: {
  searchParams: Promise<{ nouvelle?: string }>;
}) {
  const { nouvelle } = await searchParams;
  const { supabase, user } = await requireUser("/mes-annonces");
  const { data: listings } = await supabase
    .from("listings")
    .select("id, title, neighborhood, property_type, price_per_night, price_per_month, status, approved, listing_photos(url, position)")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Mes annonces</h1>
          <Link href="/demandes" className="text-sm text-brand underline">
            Voir les demandes reçues
          </Link>
        </div>
        <Link
          href="/annonces/nouvelle"
          className="rounded-full bg-brand px-4 py-2 text-sm font-medium text-white"
        >
          + Publier
        </Link>
      </div>

      {nouvelle && (
        <p className="mt-4 rounded-lg bg-green-100 p-3 text-sm text-green-900">
          Annonce envoyée ! Elle sera visible dès qu&apos;un admin l&apos;aura validée.
        </p>
      )}

      {!listings?.length ? (
        <p className="mt-10 text-center text-black/60">
          Tu n&apos;as pas encore d&apos;annonce.{" "}
          <Link href="/annonces/nouvelle" className="text-brand underline">
            Publie ton premier logement
          </Link>
          .
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {listings.map((l) => {
            const cover = [...(l.listing_photos ?? [])].sort((a, b) => a.position - b.position)[0];
            return (
              <li key={l.id} className="flex gap-3 rounded-2xl bg-white p-3 shadow-sm">
                {cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={cover.url} alt="" className="h-24 w-24 shrink-0 rounded-lg object-cover" />
                ) : (
                  <div className="h-24 w-24 shrink-0 rounded-lg bg-brand-light" />
                )}
                <div className="min-w-0 flex-1">
                  <span className={`inline-block rounded-full px-2 py-0.5 text-xs ${STATUS_STYLE[l.status]}`}>
                    {l.status === "masquee" && !l.approved ? "Refusée" : LISTING_STATUS_LABEL[l.status]}
                  </span>
                  <h2 className="mt-1 truncate font-semibold">{l.title}</h2>
                  <p className="text-sm text-black/60">
                    {l.property_type} · {l.neighborhood}
                  </p>
                  <p className="text-sm">
                    {[
                      l.price_per_night && `${formatFcfa(l.price_per_night)} / nuit`,
                      l.price_per_month && `${formatFcfa(l.price_per_month)} / mois`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <div className="mt-2 flex gap-4 text-xs">
                    {l.approved && (
                      <form action={toggleHidden}>
                        <input type="hidden" name="id" value={l.id} />
                        <button className="underline">
                          {l.status === "masquee" ? "Republier" : "Masquer"}
                        </button>
                      </form>
                    )}
                    <form action={deleteListing}>
                      <input type="hidden" name="id" value={l.id} />
                      <button className="text-red-700 underline">Supprimer</button>
                    </form>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
