import { formatPrice } from './format';

// =====================================================================
// Toutes les catégories du site au même endroit.
// Pour en ajouter une : l'ajouter ici ET dans la contrainte "type" du SQL.
//   stay    = séjour avec dates et nuits (hôtel, résidence)
//   table   = réservation de table (restaurant)
//   request = pas de calendrier : le client envoie une demande (arrive dans Messages)
// =====================================================================

export type PropertyType =
  | 'hotel'
  | 'residence'
  | 'restaurant'
  | 'pressing'
  | 'supermarche'
  | 'terrain'
  | 'servante'
  | 'maison'
  | 'livraison';

export type PriceUnit = 'nuit' | 'mois' | 'vente' | 'a_partir' | 'sur_demande' | 'aucun';
export type Mode = 'stay' | 'table' | 'request';

// Vocabulaire du catalogue d'articles (menu, tarifs, produits) selon la catégorie
export type Catalog = {
  title: string; // titre de la section sur la fiche
  adminTitle: string; // titre de la section dans l'admin
  item: string; // un article : plat, produit...
  items: string; // des articles
  pick: string; // titre de l'étape dans le formulaire de commande
  order: string; // titre de la page de commande
  orderCta: string; // bouton de la fiche
};

// Catalogue par défaut : toute future catégorie avec hasMenu: true marche sans autre réglage
export const DEFAULT_CATALOG: Catalog = {
  title: '🛍️ Articles et prix',
  adminTitle: '🛍️ Articles et prix',
  item: 'article',
  items: 'articles',
  pick: 'Choisissez vos articles',
  order: '🛵 Commander en livraison',
  orderCta: '🛵 Commander en livraison',
};

export type Category = {
  label: string; // nom complet (badges, fiches)
  short: string; // nom court (boutons de recherche)
  emoji: string;
  mode: Mode;
  unit: PriceUnit; // affichage du prix proposé par défaut
  cta: string; // texte du gros bouton
  placeholder: string; // exemple dans le formulaire de demande
  amenitiesTitle: string;
  amenities: string[]; // cases à cocher proposées dans l'admin
  hasMenu?: boolean; // peut avoir un catalogue d'articles avec prix et recevoir des commandes à livrer
  catalog?: Catalog; // vocabulaire du catalogue (sinon DEFAULT_CATALOG)
  askAddress?: string; // si présent : le formulaire demande aussi le lieu (ex. livraison)
};

export const CATEGORIES: Record<PropertyType, Category> = {
  hotel: {
    label: 'Hôtel',
    short: 'Hôtel',
    emoji: '🏨',
    mode: 'stay',
    unit: 'nuit',
    cta: 'Réserver',
    placeholder: '',
    amenitiesTitle: 'Équipements',
    amenities: [
      'Climatisation', 'Ventilateur', 'Eau chaude', 'Télévision', 'WiFi',
      'Gardiennage 24h/24', 'Parking', 'Groupe électrogène', 'Petit-déjeuner', 'Restaurant sur place',
    ],
  },
  residence: {
    label: 'Résidence meublée',
    short: 'Résidence',
    emoji: '🏠',
    mode: 'stay',
    unit: 'nuit',
    cta: 'Réserver',
    placeholder: '',
    amenitiesTitle: 'Équipements',
    amenities: [
      'WiFi', 'Climatisation', 'Cuisine équipée', 'Salon', 'Eau chaude', 'Télévision',
      'Parking', 'Groupe électrogène', 'Gardiennage 24h/24', 'Ménage inclus',
    ],
  },
  restaurant: {
    label: 'Restaurant',
    short: 'Restaurant',
    emoji: '🍛',
    mode: 'table',
    hasMenu: true,
    catalog: {
      title: '🍽️ Menu',
      adminTitle: '🍽️ Menu et prix par plat',
      item: 'plat',
      items: 'plats',
      pick: 'Choisissez vos plats',
      order: '🛵 Commander à manger',
      orderCta: '🛵 Commander en livraison',
    },
    unit: 'a_partir',
    cta: 'Réserver une table',
    placeholder: '',
    amenitiesTitle: 'Au menu et services',
    amenities: [
      'Poulet braisé', 'Poisson braisé', 'Attiéké', 'Boissons fraîches', 'Livraison WhatsApp',
      'Terrasse', 'Climatisation', 'Plats à emporter', 'Parking', 'WiFi',
    ],
  },
  pressing: {
    label: 'Pressing',
    short: 'Pressing',
    emoji: '🧺',
    mode: 'request',
    hasMenu: true,
    catalog: {
      title: '🧺 Tarifs',
      adminTitle: '🧺 Articles et tarifs',
      item: 'article',
      items: 'articles',
      pick: 'Choisissez vos articles',
      order: '🛵 Commander avec livraison',
      orderCta: '🛵 Commander avec livraison',
    },
    unit: 'a_partir',
    cta: 'Demander le service',
    placeholder: 'Ex : 5 chemises et 2 pantalons à repasser, à récupérer chez moi.',
    amenitiesTitle: 'Services proposés',
    amenities: [
      'Lavage', 'Repassage', 'Nettoyage à sec', 'Retrait à domicile', 'Livraison à domicile',
      'Service express 24h', 'Couettes et rideaux', 'Paiement Mobile Money',
    ],
  },
  supermarche: {
    label: 'Supermarché',
    short: 'Supermarché',
    emoji: '🛒',
    mode: 'request',
    hasMenu: true,
    catalog: {
      title: '🛒 Produits',
      adminTitle: '🛒 Produits et prix',
      item: 'produit',
      items: 'produits',
      pick: 'Choisissez vos produits',
      order: '🛵 Commander en livraison',
      orderCta: '🛵 Commander en livraison',
    },
    unit: 'aucun',
    cta: 'Passer une commande',
    placeholder: 'Ex : riz 25 kg, huile, sucre, boissons. À livrer à mon adresse.',
    amenitiesTitle: 'Rayons et services',
    amenities: [
      'Alimentation', 'Boissons', 'Produits frais', 'Hygiène et entretien', 'Livraison à domicile',
      'Paiement Mobile Money', 'Ouvert 7j/7', 'Parking',
    ],
  },
  terrain: {
    label: 'Terrain à vendre',
    short: 'Terrain',
    emoji: '🏞️',
    mode: 'request',
    unit: 'vente',
    cta: 'Demander une visite',
    placeholder: 'Ex : Je souhaite visiter ce terrain ce week-end et discuter du prix.',
    amenitiesTitle: 'Caractéristiques',
    amenities: [
      'Titre foncier / ACD', 'Attestation villageoise', 'Lotissement approuvé', 'Terrain viabilisé',
      'Eau et électricité à proximité', 'Accès route bitumée', 'Terrain clôturé', 'Prix négociable',
    ],
  },
  servante: {
    label: 'Agence servante',
    short: 'Servante',
    emoji: '🧹',
    mode: 'request',
    unit: 'mois',
    cta: 'Demander une personne',
    placeholder: 'Ex : Je cherche une aide ménagère à partir du mois prochain, 6 jours sur 7.',
    amenitiesTitle: 'Services proposés',
    amenities: [
      'Ménage', 'Cuisine', 'Lessive et repassage', 'Garde d’enfants', 'Personnes vérifiées',
      'À la journée', 'Au mois', 'Logée ou non logée',
    ],
  },
  maison: {
    label: 'Agence maison',
    short: 'Maison',
    emoji: '🏘️',
    mode: 'request',
    unit: 'mois',
    cta: 'Demander une visite',
    placeholder: 'Ex : Je cherche une maison de 3 chambres à louer, budget 80 000 F par mois.',
    amenitiesTitle: 'Caractéristiques',
    amenities: [
      '2 chambres', '3 chambres', 'Salon', 'Cuisine', 'Cour clôturée', 'Eau courante',
      'Électricité (CIE)', 'Parking', 'Climatisation', 'Titre foncier / ACD',
    ],
  },
  livraison: {
    label: 'Livraison de repas',
    short: 'Livraison',
    emoji: '🛵',
    mode: 'request',
    hasMenu: true,
    catalog: {
      title: '🍽️ Menu',
      adminTitle: '🍽️ Menu et prix par plat',
      item: 'plat',
      items: 'plats',
      pick: 'Choisissez vos plats',
      order: '🛵 Commander à manger',
      orderCta: '🛵 Commander en livraison',
    },
    unit: 'a_partir',
    cta: 'Commander une livraison',
    placeholder: 'Ex : 10 repas poulet braisé + attiéké pour midi, à livrer au chantier.',
    amenitiesTitle: 'Zones et services',
    askAddress: 'Où faut-il livrer ?',
    amenities: [
      'Tout Odienné', 'Livraison à domicile', 'Livraison sur chantier', 'Bureaux et commerces',
      'Commande groupée', 'Repas chauds', 'Boissons', 'Paiement à la livraison', 'Paiement Mobile Money',
    ],
  },
};

// Ordre d'affichage dans la recherche et l'admin
export const TYPE_ORDER: PropertyType[] = [
  'hotel', 'residence', 'restaurant', 'pressing', 'supermarche', 'terrain', 'servante', 'maison', 'livraison',
];

export const ALL_TYPES = TYPE_ORDER as string[];

export const REQUEST_TYPES: PropertyType[] = TYPE_ORDER.filter((t) => CATEGORIES[t].mode === 'request');

export function catalogOf(type: PropertyType): Catalog {
  return CATEGORIES[type]?.catalog ?? DEFAULT_CATALOG;
}

export function isPropertyType(value: unknown): value is PropertyType {
  return typeof value === 'string' && ALL_TYPES.includes(value);
}

// ---------------------------------------------------------------------
// Affichage du prix
// ---------------------------------------------------------------------

export const UNIT_LABELS: Record<PriceUnit, string> = {
  nuit: 'Par nuit',
  mois: 'Par mois (location, salaire)',
  vente: 'Prix de vente',
  a_partir: 'À partir de',
  sur_demande: 'Prix sur demande',
  aucun: 'Ne pas afficher de prix',
};

export const UNIT_ORDER: PriceUnit[] = ['nuit', 'mois', 'vente', 'a_partir', 'sur_demande', 'aucun'];

export type PriceParts = { prefix?: string; amount: string; suffix?: string; plain?: boolean };

export function priceParts(p: { price_per_night: number; price_unit?: PriceUnit | null }): PriceParts | null {
  const unit = p.price_unit ?? 'nuit';
  if (unit === 'aucun') return null;
  if (unit === 'sur_demande' || p.price_per_night <= 0) return { amount: 'Prix sur demande', plain: true };
  const amount = formatPrice(p.price_per_night);
  if (unit === 'mois') return { amount, suffix: '/ mois' };
  if (unit === 'vente') return { prefix: 'À vendre', amount };
  if (unit === 'a_partir') return { prefix: 'À partir de', amount };
  return { amount, suffix: '/ nuit' };
}

// Version texte (listes de l'admin) : "15 000 F / nuit", "À vendre 3 500 000 F"...
export function priceText(p: { price_per_night: number; price_unit?: PriceUnit | null }): string | null {
  const parts = priceParts(p);
  if (!parts) return null;
  return [parts.prefix, parts.amount, parts.suffix].filter(Boolean).join(' ');
}
