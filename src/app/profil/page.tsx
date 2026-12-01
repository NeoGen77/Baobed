import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../auth/actions";
import { ProfileForm } from "./ProfileForm";

export default async function ProfilPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?suite=/profil");

  const [{ data: profile }, { data: phone }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, phone_verified, id_verified")
      .eq("id", user.id)
      .single(),
    supabase.rpc("profile_phone", { profile_id: user.id }),
  ]);

  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <h1 className="text-2xl font-bold">Mon profil</h1>
      <p className="mt-1 text-sm text-black/60">{user.email}</p>

      <ul className="mt-4 flex flex-wrap gap-2 text-xs">
        <li className="rounded-full bg-brand-light px-3 py-1">
          Téléphone {profile?.phone_verified ? "vérifié" : "non vérifié"}
        </li>
        <li className="rounded-full bg-brand-light px-3 py-1">
          Identité {profile?.id_verified ? "vérifiée" : "non vérifiée"}
        </li>
      </ul>

      <ProfileForm fullName={profile?.full_name ?? ""} phone={(phone as string | null) ?? ""} />

      <form action={signOut} className="mt-8">
        <button className="text-sm text-black/60 underline">Se déconnecter</button>
      </form>
    </div>
  );
}
