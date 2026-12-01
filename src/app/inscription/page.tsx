import Link from "next/link";
import { AuthForm } from "../auth/AuthForm";
import { signUp } from "../auth/actions";

export default function InscriptionPage() {
  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <h1 className="text-2xl font-bold">Créer un compte</h1>
      <p className="mt-1 text-sm text-black/60">
        Un seul compte pour réserver et pour publier ton logement.
      </p>
      <AuthForm
        action={signUp}
        submitLabel="Créer mon compte"
        fields={[
          { name: "full_name", label: "Nom complet", autoComplete: "name" },
          {
            name: "phone",
            label: "Téléphone (WhatsApp)",
            type: "tel",
            autoComplete: "tel",
            placeholder: "+226 70 00 00 00",
          },
          { name: "email", label: "E-mail", type: "email", autoComplete: "email" },
          {
            name: "password",
            label: "Mot de passe (8 caractères minimum)",
            type: "password",
            autoComplete: "new-password",
          },
        ]}
      />
      <p className="mt-6 text-sm text-black/60">
        Déjà inscrit ?{" "}
        <Link href="/connexion" className="text-brand underline">
          Connexion
        </Link>
      </p>
    </div>
  );
}
