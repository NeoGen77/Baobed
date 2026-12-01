"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export type FormState = { error?: string; message?: string };

const NOT_CONFIGURED: FormState = {
  error:
    "Supabase n'est pas configuré : vérifie le fichier .env.local à la racine du projet, puis relance npm run dev.",
};

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

function safeNext(value: FormDataEntryValue | null) {
  const v = typeof value === "string" ? value : "";
  return v.startsWith("/") && !v.startsWith("//") ? v : "/profil";
}

export async function signIn(_: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (error) return { error: "E-mail ou mot de passe incorrect." };

  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("suite")));
}

export async function signUp(_: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) {
    return { error: "Le mot de passe doit faire au moins 8 caractères." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: String(formData.get("email") ?? ""),
    password,
    options: {
      emailRedirectTo: `${siteUrl}/auth/confirm`,
      data: {
        full_name: String(formData.get("full_name") ?? ""),
        phone: String(formData.get("phone") ?? ""),
      },
    },
  });
  if (error) {
    if (/rate limit/i.test(error.message)) {
      return { error: "Trop d'inscriptions en peu de temps. Réessaie dans une heure." };
    }
    return { error: error.message };
  }

  // Supabase ne renvoie pas d'erreur pour un e-mail déjà inscrit : il renvoie
  // un utilisateur sans identité.
  if (data.user && data.user.identities?.length === 0) {
    return { error: "Un compte existe déjà avec cet e-mail. Connecte-toi plutôt." };
  }

  if (data.session) {
    revalidatePath("/", "layout");
    redirect("/profil");
  }
  return {
    message: "Compte créé. Ouvre l'e-mail de confirmation que nous venons d'envoyer.",
  };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
