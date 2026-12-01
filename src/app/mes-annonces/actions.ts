"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function ownerOnly(listingId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Non connecté");
  return { supabase, user, listingId };
}

export async function toggleHidden(formData: FormData) {
  const { supabase, user, listingId } = await ownerOnly(String(formData.get("id")));
  const { data: listing } = await supabase
    .from("listings")
    .select("status, approved")
    .eq("id", listingId)
    .eq("owner_id", user.id)
    .single();
  if (!listing || !listing.approved) return;

  await supabase
    .from("listings")
    .update({ status: listing.status === "masquee" ? "publiee" : "masquee", updated_at: new Date().toISOString() })
    .eq("id", listingId)
    .eq("owner_id", user.id);
  revalidatePath("/mes-annonces");
}

export async function deleteListing(formData: FormData) {
  const { supabase, user, listingId } = await ownerOnly(String(formData.get("id")));

  const { data: files } = await supabase.storage
    .from("listing-photos")
    .list(`${user.id}/${listingId}`);
  if (files?.length) {
    await supabase.storage
      .from("listing-photos")
      .remove(files.map((f) => `${user.id}/${listingId}/${f.name}`));
  }
  await supabase.from("listings").delete().eq("id", listingId).eq("owner_id", user.id);
  revalidatePath("/mes-annonces");
}
