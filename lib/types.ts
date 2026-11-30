import { CATEGORIES, type PriceUnit, type PropertyType } from './categories';

export type { PriceUnit, PropertyType };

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
  price_unit: PriceUnit;
  address: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
  max_guests: number;
  amenities: string[];
  delivery_enabled: boolean;
  delivery_fee: number;
  property_images?: PropertyImage[];
};

export type MenuItem = {
  id: string;
  property_id: string;
  name: string;
  description: string | null;
  price: number;
  is_available: boolean;
};

export type OrderLine = { id: string; name: string; price: number; qty: number };

export type PropertyVideo = {
  id: string;
  video_url: string;
};

export type Review = {
  id: string;
  client_name: string;
  rating: number;
  comment: string | null;
  created_at: string;
};

export const TYPE_LABELS = Object.fromEntries(
  Object.entries(CATEGORIES).map(([key, c]) => [key, c.label])
) as Record<PropertyType, string>;

export const TYPE_EMOJI = Object.fromEntries(
  Object.entries(CATEGORIES).map(([key, c]) => [key, c.emoji])
) as Record<PropertyType, string>;
