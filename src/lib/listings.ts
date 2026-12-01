export const LISTING_CARD_FIELDS =
  "id, title, neighborhood, property_type, bedrooms, capacity, price_per_night, price_per_month, created_at, listing_photos(url, position)";

export type ListingCardData = {
  id: string;
  title: string;
  neighborhood: string;
  property_type: string;
  bedrooms: number;
  capacity: number;
  price_per_night: number | null;
  price_per_month: number | null;
  listing_photos: { url: string; position: number }[] | null;
};

export function sortedPhotos(photos: { url: string; position: number }[] | null | undefined) {
  return [...(photos ?? [])].sort((a, b) => a.position - b.position);
}
