// Garde les chiffres et ajoute l'indicatif 225 à un numéro local de 10 chiffres.
export function normalizePhone(phone: string | null | undefined): string {
  let digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length === 10) digits = `225${digits}`;
  return digits;
}

// Lien WhatsApp avec message déjà écrit.
// Accepte "07 00 00 00 01", "+225 07 00 00 00 01" ou "2250700000001".
export function waLink(phone: string | null | undefined, text: string): string | null {
  const digits = normalizePhone(phone);
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

// 2250700000001 -> "+225 07 00 00 00 01"
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('225') && digits.length === 13) {
    const rest = digits.slice(3).replace(/(\d{2})(?=\d)/g, '$1 ');
    return `+225 ${rest}`;
  }
  return phone;
}
