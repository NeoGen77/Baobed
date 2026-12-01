import Link from "next/link";
import { ListingCard } from "@/components/ListingCard";
import { NEIGHBORHOODS } from "@/lib/constants";
import { LISTING_CARD_FIELDS, type ListingCardData } from "@/lib/listings";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

async function getLatestListings(): Promise<ListingCardData[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("listings")
    .select(LISTING_CARD_FIELDS)
    .eq("status", "publiee")
    .order("created_at", { ascending: false })
    .limit(6);
  return (data as ListingCardData[] | null) ?? [];
}

export default async function Home() {
  const latest = await getLatestListings();

  return (
    <div className="mx-auto max-w-5xl px-4">
      <section className="py-12 sm:py-20">
        <h1 className="text-3xl sm:text-5xl font-bold leading-tight">
          Ton chez-toi à Ouaga,
          <br />
          <span className="text-brand">à la nuit ou au mois.</span>
        </h1>
        <p className="mt-4 max-w-xl text-black/70">
          Maisons, appartements et chambres vérifiés, réservés directement auprès
          du propriétaire. Paiement par Orange Money ou Moov Money.
        </p>

        <form
          action="/recherche"
          className="mt-8 grid gap-3 rounded-2xl bg-white p-4 shadow-sm sm:grid-cols-4"
        >
          <label className="sm:col-span-2">
            <span className="text-xs font-medium text-black/60">Quartier</span>
            <select name="quartier" className="input mt-1" defaultValue="">
              <option value="">Tous les quartiers</option>
              {NEIGHBORHOODS.filter((n) => n !== "Autre").map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="text-xs font-medium text-black/60">Type</span>
            <select name="type" className="input mt-1" defaultValue="nuit">
              <option value="nuit">À la nuit</option>
              <option value="mois">Au mois</option>
            </select>
          </label>
          <div className="flex items-end">
            <button type="submit" className="btn">
              Rechercher
            </button>
          </div>
        </form>
      </section>

      {latest.length > 0 && (
        <section className="pb-12">
          <div className="flex items-baseline justify-between">
            <h2 className="text-xl font-bold">Derniers logements</h2>
            <Link href="/recherche" className="text-sm text-brand underline">
              Tout voir
            </Link>
          </div>
          <ul className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {latest.map((l) => (
              <li key={l.id}>
                <ListingCard listing={l} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid gap-4 pb-16 sm:grid-cols-3">
        {[
          ["Court séjour", "Pour un voyage, une mission ou une visite à la famille."],
          ["Location au mois", "Visite d'abord, caution affichée, entrée quand tu veux."],
          ["Propriétaire ?", "Publie ton logement gratuitement et reçois des demandes."],
        ].map(([title, text]) => (
          <div key={title} className="rounded-2xl bg-brand-light p-5">
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-black/70">{text}</p>
          </div>
        ))}
        <p className="sm:col-span-3 text-sm text-black/60">
          Pas encore de compte ?{" "}
          <Link href="/inscription" className="text-brand underline">
            Inscris-toi en une minute
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
