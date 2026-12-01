// Vérifie que .env.local est lisible par Next.js, sans afficher les clés.
// Usage : npm run check-env
import fs from "node:fs";
import path from "node:path";
import nextEnv from "@next/env";

const root = process.cwd();
const file = path.join(root, ".env.local");
const names = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "NEXT_PUBLIC_SITE_URL"];

console.log("Dossier :", root);
const candidates = fs.readdirSync(root).filter((f) => f.toLowerCase().startsWith(".env"));
console.log("Fichiers .env trouvés :", candidates.length ? candidates.join(", ") : "aucun");

if (!fs.existsSync(file)) {
  console.log("\n❌ .env.local introuvable dans ce dossier.");
  if (candidates.some((f) => f.endsWith(".txt"))) console.log("   → Renomme le fichier .txt en .env.local");
  process.exit(1);
}

const raw = fs.readFileSync(file);
if (raw[0] === 0xff && raw[1] === 0xfe) {
  console.log("\n❌ .env.local est encodé en UTF-16 (souvent créé avec `echo` dans PowerShell).");
  console.log("   → Ouvre-le dans VS Code, clique sur « UTF-16 LE » en bas à droite, « Save with Encoding » → « UTF-8 ».");
  process.exit(1);
}

const { combinedEnv } = nextEnv.loadEnvConfig(root, true, { info() {}, error() {} });
const keyAliases = ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY"];
if (!combinedEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
  const alias = keyAliases.find((k) => combinedEnv[k]);
  if (alias) {
    console.log(`(clé trouvée sous le nom ${alias}, acceptée)`);
    combinedEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY = combinedEnv[alias];
  }
}
const present = Object.keys(combinedEnv).filter((k) => k.startsWith("NEXT_PUBLIC_"));
console.log("Variables lues :", present.join(", ") || "aucune");
let ok = true;
for (const n of names) {
  const v = combinedEnv[n];
  let status = v ? "OK" : "MANQUANT ou VIDE";
  if (v && /^["'\s]|["'\s]$/.test(v)) status = "contient des guillemets ou espaces en trop";
  if (n === "NEXT_PUBLIC_SUPABASE_URL" && v && !/^https:\/\/.+\.supabase\.co\/?$/.test(v)) status = "format inattendu (attendu https://xxxx.supabase.co)";
  if (n === "NEXT_PUBLIC_SUPABASE_ANON_KEY" && v && /xxxx|ta-cle|colle-ici/.test(v)) status = "c'est encore l'exemple, colle ta vraie clé";
  if (status !== "OK" && n !== "NEXT_PUBLIC_SITE_URL") ok = false;
  console.log(`${status === "OK" ? "✅" : "❌"} ${n} : ${status}`);
}
console.log(ok ? "\nTout est bon. Arrête le serveur (Ctrl+C) et relance npm run dev." : "\nCorrige les lignes ❌ puis relance npm run check-env.");
process.exit(ok ? 0 : 1);
