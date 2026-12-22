/**
 * Returns a safe `tel:` URL by stripping every character except digits, +, -, spaces, and parentheses.
 * Prevents unsafe URI schemes (e.g. `javascript:`) if malformed data is stored in a phone field.
 */
export function sanitizeTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+\-()\s]/g, '').trim();
  return cleaned ? `tel:${cleaned}` : '#';
}
