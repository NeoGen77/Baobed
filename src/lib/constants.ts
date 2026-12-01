export const NEIGHBORHOODS = [
  "Ouaga 2000",
  "Koulouba",
  "Zogona",
  "Patte d'Oie",
  "Gounghin",
  "Tampouy",
  "Dassasgho",
  "Pissy",
  "Cissin",
  "Wemtenga",
  "Karpala",
  "Tanghin",
  "Somgandé",
  "Kossodo",
  "Saaba",
  "Autre",
] as const;

export const PROPERTY_TYPES = [
  "Villa",
  "Maison",
  "Appartement",
  "Studio",
  "Chambre",
  "Chambre salon",
] as const;

export const LISTING_STATUS_LABEL: Record<string, string> = {
  en_attente: "En attente de validation",
  publiee: "Publiée",
  masquee: "Masquée",
};

export const MAX_PHOTOS = 10;

export function formatFcfa(n: number | null | undefined) {
  if (n == null) return "";
  return `${n.toLocaleString("fr-FR")} FCFA`;
}
