import { requireAdmin } from "@/lib/auth";
import { formatFcfa } from "@/lib/constants";
import { setListingStatus } from "./actions";

export const metadata = { title: "Console admin · Baobed" };

export default async function AdminPage() {
  const { supabase } = await requireAdmin();
  const { data: pending } = await supabase
    .from("listings")
    .select(
      "id, owner_id, title, description, neighborhood, property_type, bedrooms, capacity, price_per_night, price_per_month, deposit, created_at, profiles(full_name), listing_photos(url, position)",
    )
    .eq("status", "en_attente")
    .order("created_at", { ascending: true });

  const ownerIds = [...new Set((pending ?? []).map((l) => l.owner_id))];
  const phones = Object.fromEntries(
    await Promise.all(
      ownerIds.map(async (id) => {
        const { data } = await supabase.rpc("profile_phone", { profile_id: id });
        return [id, (data as string | null) ?? null] as const;
      }),
    ),
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-bold">Console admin</h1>
      <p className="mt-1 text-sm text-black/60">
        {pending?.length ?? 0} annonce(s) en attente de validation
      </p>

      <ul className="mt-6 space-y-6">
        {pending?.map((l) => {
          const photos = [...(l.listing_photos ?? [])].sort((a, b) => a.position - b.position);
          const owner = Array.isArray(l.profiles) ? l.profiles[0] : l.profiles;
          return (
            <li key={l.id} className="rounded-2xl bg-white p-4 shadow-sm">
              <div className="flex gap-2 overflow-x-auto pb-2">
                {photos.map((p) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={p.url} src={p.url} alt="" className="h-32 w-44 shrink-0 rounded-lg object-cover" />
                ))}
              </div>
              <h2 className="mt-2 text-lg font-semibold">{l.title}</h2>
              <p className="text-sm text-black/60">
                {l.property_type} · {l.neighborhood} · {l.bedrooms} ch. · {l.capacity} pers.
              </p>
              <p className="mt-1 text-sm">
                {[
                  l.price_per_night && `${formatFcfa(l.price_per_night)} / nuit`,
                  l.price_per_month && `${formatFcfa(l.price_per_month)} / mois`,
                  l.deposit ? `caution ${formatFcfa(l.deposit)}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {l.description && <p className="mt-2 whitespace-pre-line text-sm">{l.description}</p>}
              <p className="mt-2 text-xs text-black/50">
                Propriétaire : {owner?.full_name ?? "?"} · {phones[l.owner_id] ?? "pas de téléphone"}
              </p>
              <div className="mt-4 flex gap-3">
                <form action={setListingStatus} className="flex-1">
                  <input type="hidden" name="id" value={l.id} />
                  <input type="hidden" name="status" value="publiee" />
                  <button className="btn">Publier</button>
                </form>
                <form action={setListingStatus} className="flex-1">
                  <input type="hidden" name="id" value={l.id} />
                  <input type="hidden" name="status" value="masquee" />
                  <button className="w-full rounded-lg border border-black/20 px-4 py-3 font-medium">
                    Refuser
                  </button>
                </form>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
