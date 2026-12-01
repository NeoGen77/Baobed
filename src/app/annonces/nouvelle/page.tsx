import { requireUser } from "@/lib/auth";
import { ListingForm } from "./ListingForm";

export const metadata = { title: "Publier mon logement · Baobed" };

export default async function NouvelleAnnoncePage() {
  const { supabase, user } = await requireUser("/annonces/nouvelle");
  const { data: amenities } = await supabase.from("amenities").select("id, name").order("id");

  return (
    <div className="mx-auto max-w-xl px-4 py-10">
      <h1 className="text-2xl font-bold">Publier mon logement</h1>
      <p className="mt-1 text-sm text-black/60">
        Gratuit. Ton annonce est vérifiée par l&apos;équipe avant d&apos;être visible.
      </p>
      <ListingForm userId={user.id} amenities={amenities ?? []} />
    </div>
  );
}
