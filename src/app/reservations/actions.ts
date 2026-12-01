"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { addMonthsIso, nightsBetween, todayIso } from "@/lib/bookings";

export type BookingFormState = { error?: string };

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export async function createBooking(_: BookingFormState, formData: FormData): Promise<BookingFormState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const listingId = String(formData.get("listing_id") ?? "");
  if (!user) redirect(`/connexion?suite=${encodeURIComponent(`/annonces/${listingId}`)}`);

  const type = formData.get("type") === "mois" ? "mois" : "nuit";
  const start = String(formData.get("start_date") ?? "");
  if (!ISO.test(start) || start < todayIso()) return { error: "Choisis une date d'arrivée à venir." };

  let end: string;
  if (type === "nuit") {
    end = String(formData.get("end_date") ?? "");
    if (!ISO.test(end) || nightsBetween(start, end) < 1) {
      return { error: "La date de départ doit être après la date d'arrivée." };
    }
  } else {
    const months = Number(formData.get("months"));
    if (!Number.isInteger(months) || months < 1) return { error: "Indique une durée en mois." };
    end = addMonthsIso(start, months);
  }

  const guests = Math.max(1, Number(formData.get("guests")) || 1);
  const message = String(formData.get("message") ?? "").trim().slice(0, 1000);

  const { error } = await supabase.from("bookings").insert({
    listing_id: listingId,
    guest_id: user.id,
    type,
    start_date: start,
    end_date: end,
    guests,
    message: message || null,
    total_amount: 0, // recalculé par la base
    status: "demandee",
  });

  if (error) {
    // Les messages des règles SQL sont déjà en français
    return { error: error.code === "P0001" ? error.message : "La demande n'a pas pu être envoyée. Réessaie." };
  }

  revalidatePath("/reservations");
  redirect("/reservations?nouvelle=1");
}

export async function cancelBooking(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("bookings").update({ status: "annulee" }).eq("id", String(formData.get("id")));
  revalidatePath("/reservations");
}
