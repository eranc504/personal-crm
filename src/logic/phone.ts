export function normalizePhone(p: string): string {
  const digits = p.replace(/\D/g, '');
  if (digits.startsWith('972') && digits.length >= 11) return '0' + digits.slice(3);
  return digits;
}

/** Digits for a wa.me link, assuming Israeli numbers when there is no country code. */
export function toWhatsappNumber(p: string): string {
  const n = normalizePhone(p);
  return n.startsWith('0') ? '972' + n.slice(1) : n;
}
