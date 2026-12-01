"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";

export async function setListingStatus(formData: FormData) {
  const { supabase } = await requireAdmin();
  const status = String(formData.get("status"));
  if (!["publiee", "masquee"].includes(status)) return;

  await supabase
    .from("listings")
    .update({ status, approved: status === "publiee", updated_at: new Date().toISOString() })
    .eq("id", String(formData.get("id")));
  revalidatePath("/admin");
}
