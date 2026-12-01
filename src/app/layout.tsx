import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Baobed · Location de logements à Ouagadougou",
  description:
    "Louez une maison, un appartement ou une chambre à Ouagadougou, à la nuit ou au mois.",
};

export const viewport: Viewport = {
  themeColor: "#7a4a1d",
};

async function getUser() {
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getUser();

  return (
    <html lang="fr">
      <body className="antialiased min-h-screen flex flex-col">
        <header className="border-b border-black/10">
          <nav className="mx-auto max-w-5xl flex items-center justify-between px-4 py-3">
            <Link href="/" className="text-xl font-bold text-brand">
              Baobed
            </Link>
            <div className="flex items-center gap-4 text-sm">
              {user ? (
                <>
                  <Link href="/annonces/nouvelle" className="hidden sm:inline">
                    Publier mon logement
                  </Link>
                  <Link href="/mes-annonces">Mes annonces</Link>
                  <Link href="/profil" className="font-medium">
                    Profil
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/connexion">Connexion</Link>
                  <Link
                    href="/inscription"
                    className="rounded-full bg-brand px-4 py-2 font-medium text-white"
                  >
                    Inscription
                  </Link>
                </>
              )}
            </div>
          </nav>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-black/10 py-6 text-center text-xs text-black/50">
          Baobed · Ouagadougou, Burkina Faso
        </footer>
      </body>
    </html>
  );
}
