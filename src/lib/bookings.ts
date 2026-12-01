export const BOOKING_STATUS_LABEL: Record<string, string> = {
  demandee: "Demande envoyée",
  visite_prevue: "Visite prévue",
  acceptee: "Acceptée, en attente de paiement",
  payee: "Confirmée",
  terminee: "Terminée",
  refusee: "Refusée",
  expiree: "Expirée",
  annulee: "Annulée",
};

export const BOOKING_STATUS_STYLE: Record<string, string> = {
  demandee: "bg-amber-100 text-amber-900",
  visite_prevue: "bg-sky-100 text-sky-900",
  acceptee: "bg-orange-100 text-orange-900",
  payee: "bg-green-100 text-green-900",
  terminee: "bg-black/10 text-black/70",
  refusee: "bg-red-100 text-red-900",
  expiree: "bg-black/10 text-black/60",
  annulee: "bg-black/10 text-black/60",
};

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Même règle que Postgres : 31 janvier + 1 mois = 28 (ou 29) février
export function addMonthsIso(iso: string, months: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  const target = new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay)));
  return target.toISOString().slice(0, 10);
}

export function nightsBetween(start: string, end: string) {
  return Math.round(
    (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000,
  );
}

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

export function formatDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("fr-FR", {
    timeZone: "Africa/Ouagadougou",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Lien WhatsApp avec message prérempli. Numéros burkinabè sans indicatif : on ajoute 226.
export function whatsappLink(phone: string | null | undefined, text: string) {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 8) digits = `226${digits}`;
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
