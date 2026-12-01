import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <p className="text-5xl">🌳</p>
      <h1 className="mt-4 text-2xl font-bold">Page introuvable</h1>
      <p className="mt-2 text-black/60">
        Ce logement n&apos;existe pas ou n&apos;est plus disponible.
      </p>
      <Link href="/recherche" className="btn mt-6 inline-block w-auto">
        Voir les logements
      </Link>
    </div>
  );
}
