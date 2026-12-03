import { randomBytes } from 'node:crypto';

const words = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** "Haroon Khan" -> "dr-haroon-khan" (no double "dr" when the name already starts with it). */
export const doctorPrefix = (name: string) => {
  const w = words(name).slice(0, 30).replace(/-+$/, '');
  return w ? (/^dr(-|$)/.test(w) ? w : `dr-${w}`) : '';
};

/** "Customer Feedback!" + "dr-haroon" -> "dr-haroon-customer-feedback-3f9a" (suffix keeps slugs unique without a lookup loop). */
export const slugFromTitle = (title: string, prefix = '') => {
  const base = [prefix, words(title).slice(0, 60)].filter(Boolean).join('-');
  return `${base || 'form'}-${randomBytes(2).toString('hex')}`;
};
