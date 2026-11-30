export type PropertyType = 'hotel' | 'residence' | 'restaurant';

export type PropertyImage = {
  image_url: string;
  is_main: boolean;
};

export type Property = {
  id: string;
  title: string;
  type: PropertyType;
  description: string | null;
  price_per_night: number;
  address: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
  property_images?: PropertyImage[];
};

export const TYPE_LABELS: Record<PropertyType, string> = {
  hotel: 'Hôtel',
  residence: 'Résidence meublée',
  restaurant: 'Restaurant',
};

export const TYPE_EMOJI: Record<PropertyType, string> = {
  hotel: '🏨',
  residence: '🏠',
  restaurant: '🍛',
};
