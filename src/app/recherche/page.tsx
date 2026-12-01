import Link from "next/link";
import { ListingCard } from "@/components/ListingCard";
import { NEIGHBORHOODS } from "@/lib/constants";
import { LISTING_CARD_FIELDS, type ListingCardData } from "@/lib/listings";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata = { title: "Rechercher un logement · Baobed" };

type Params = {
  quartier?: string;
  type?: string;
  prix_max?: string;
  chambres?: string;
  tri?: string;
};

function positiveInt(v?: string) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

export default async function RecherchePage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const mode = params.type === "mois" ? "mois" : "nuit";
  const priceCol = mode === "mois" ? "price_per_month" : "price_per_night";
  const maxPrice = positiveInt(params.prix_max);
  const minBedrooms = positiveInt(params.chambres);
  const quartier = NEIGHBORHOODS.includes(params.quartier as (typeof NEIGHBORHOODS)[number])
    ? params.quartier
    : "";
  const tri = params.tri === "prix" ? "prix" : "recent";

  let listings: ListingCardData[] = [];
  if (isSupabaseConfigured) {
    const supabase = await createClient();
    let query = supabase
      .from("listings")
      .select(LISTING_CARD_FIELDS)
      .eq("status", "publiee")
      .not(priceCol, "is", null);
    if (quartier) query = query.eq("neighborhood", quartier);
    if (maxPrice) query = query.lte(priceCol, maxPrice);
    if (minBedrooms) query = query.gte("bedrooms", minBedrooms);
    query =
      tri === "prix"
        ? query.order(priceCol, { ascending: true })
        : query.order("created_at", { ascending: false });
    const { data } = await query.limit(60);
    listings = (data as ListingCardData[] | null) ?? [];
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <form className="grid grid-cols-2 gap-3 rounded-2xl bg-white p-4 shadow-sm sm:grid-cols-6">
        <label className="col-span-2">
          <span className="text-xs font-medium text-black/60">Quartier</span>
          <select name="quartier" defaultValue={quartier} className="input mt-1">
            <option value="">Tous les quartiers</option>
            {NEIGHBORHOODS.filter((n) => n !== "Autre").map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="text-xs font-medium text-black/60">Type</span>
          <select name="type" defaultValue={mode} className="input mt-1">
            <option value="nuit">À la nuit</option>
            <option value="mois">Au mois</option>
          </select>
        </label>
        <label>
          <span className="text-xs font-medium text-black/60">Prix max (FCFA)</span>
          <input
            name="prix_max"
            type="number"
            min={0}
            step={1000}
            defaultValue={maxPrice ?? ""}
            placeholder="Aucun"
            className="input mt-1"
          />
        </label>
        <label>
          <span className="text-xs font-medium text-black/60">Chambres min.</span>
          <select name="chambres" defaultValue={minBedrooms ?? ""} className="input mt-1">
            <option value="">Peu importe</option>
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n}+
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="text-xs font-medium text-black/60">Trier par</span>
          <select name="tri" defaultValue={tri} className="input mt-1">
            <option value="recent">Plus récents</option>
            <option value="prix">Prix croissant</option>
          </select>
        </label>
        <button className="btn col-span-2 sm:col-span-6">Rechercher</button>
      </form>

      <p className="mt-6 text-sm text-black/60">
        {listings.length} logement{listings.length > 1 ? "s" : ""}{" "}
        {mode === "mois" ? "au mois" : "à la nuit"}
        {quartier ? ` à ${quartier}` : " à Ouagadougou"}
      </p>

      {listings.length === 0 ? (
        <div className="mt-10 text-center text-black/60">
          <p>Aucun logement ne correspond à ta recherche pour le moment.</p>
          <Link href="/recherche" className="mt-2 inline-block text-brand underline">
            Voir tous les logements
          </Link>
        </div>
      ) : (
        <ul className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((l) => (
            <li key={l.id}>
              <ListingCard listing={l} mode={mode} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
