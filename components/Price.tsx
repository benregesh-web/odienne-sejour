import { priceParts, type PriceUnit } from '@/lib/categories';

// Prix affiché selon la catégorie : "15 000 F / nuit", "À partir de 500 F", "À vendre 3 500 000 F"...
export default function Price({
  property,
}: {
  property: { price_per_night: number; price_unit?: PriceUnit | null };
}) {
  const parts = priceParts(property);
  if (!parts) return <span />;

  return (
    <p className="leading-tight">
      {parts.prefix && <span className="block text-xs text-gray-500">{parts.prefix}</span>}
      <span className={`${parts.plain ? 'text-base' : 'text-xl'} font-extrabold text-brand-700`}>
        {parts.amount}
      </span>
      {parts.suffix && <span className="text-sm text-gray-500"> {parts.suffix}</span>}
    </p>
  );
}
