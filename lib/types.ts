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
  commission_rate?: number;
  lat?: number | null;
  lng?: number | null;
  property_images?: PropertyImage[];
};

export type CourierStatus = 'incomplet' | 'en_attente' | 'valide' | 'refuse' | 'suspendu';

export type Vehicle = 'moto' | 'tricycle' | 'voiture';

export const VEHICLE_LABEL: Record<Vehicle, string> = {
  moto: '🏍️ Moto',
  tricycle: '🛺 Tricycle',
  voiture: '🚗 Voiture',
};

export type Courier = {
  is_online?: boolean;
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  email: string;
  vehicle: Vehicle;
  plate: string | null;
  momo_phone: string | null;
  momo_operator: string | null;
  id_front_path: string | null;
  id_back_path: string | null;
  selfie_path: string | null;
  vehicle_papers_path: string | null;
  plate_photo_path: string | null;
  status: CourierStatus;
  refusal_reason: string | null;
  validated_at: string | null;
  created_at: string;
};

export type RoomImage = { id?: string; image_url: string; is_main: boolean };

// Une chambre d'hôtel / une résidence louable (prix et photos propres)
export type Room = {
  id: string;
  property_id: string;
  name: string;
  description: string | null;
  price_per_night: number;
  max_guests: number;
  quantity: number;
  is_active: boolean;
  room_images?: RoomImage[];
};

// Colonnes visibles par le public : le téléphone du propriétaire et la commission restent privés
export const PUBLIC_PROPERTY_COLUMNS =
  'id, title, type, description, price_per_night, price_unit, address, max_guests, amenities, is_active, delivery_enabled, delivery_fee, created_at';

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
