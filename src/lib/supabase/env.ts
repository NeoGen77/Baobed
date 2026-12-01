export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

// Supabase nomme cette clé « anon » ou « publishable » selon l'âge du projet :
// on accepte les deux noms de variable.
export const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??
  "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
