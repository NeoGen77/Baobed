import Link from "next/link";
import { AuthForm } from "../auth/AuthForm";
import { signIn } from "../auth/actions";

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ suite?: string; erreur?: string }>;
}) {
  const { suite, erreur } = await searchParams;

  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <h1 className="text-2xl font-bold">Connexion</h1>
      {erreur === "lien" && (
        <p className="mt-2 text-sm text-red-700">
          Ce lien n&apos;est plus valide. Connecte-toi ou recommence l&apos;inscription.
        </p>
      )}
      <AuthForm
        action={signIn}
        submitLabel="Se connecter"
        hidden={{ suite: suite ?? "/profil" }}
        fields={[
          { name: "email", label: "E-mail", type: "email", autoComplete: "email" },
          {
            name: "password",
            label: "Mot de passe",
            type: "password",
            autoComplete: "current-password",
          },
        ]}
      />
      <p className="mt-6 text-sm text-black/60">
        Pas de compte ?{" "}
        <Link href="/inscription" className="text-brand underline">
          Inscription
        </Link>
      </p>
    </div>
  );
}
