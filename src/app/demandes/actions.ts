"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const ALLOWED = ["visite_prevue", "acceptee", "refusee", "payee", "terminee", "annulee"];

export async function updateBookingStatus(formData: FormData) {
  const status = String(formData.get("status"));
  if (!ALLOWED.includes(status)) return;

  const update: { status: string; visit_at?: string } = { status };
  if (status === "visite_prevue") {
    const raw = String(formData.get("visit_at") ?? "");
    if (!raw) return;
    // L'heure saisie est celle de Ouagadougou (UTC+0)
    update.visit_at = new Date(`${raw}:00Z`).toISOString();
  }

  const supabase = await createClient();
  // Les règles SQL refusent toute transition non autorisée
  await supabase.from("bookings").update(update).eq("id", String(formData.get("id")));
  revalidatePath("/demandes");
}
