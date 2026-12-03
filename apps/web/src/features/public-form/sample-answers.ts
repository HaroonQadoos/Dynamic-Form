import type { Field } from '@dynamic-form/shared';

const fit = (s: string, f: { minLength?: number; maxLength: number }) => s.padEnd(f.minLength ?? 0, '.').slice(0, f.maxLength);
const clamp = (v: string, min?: string, max?: string) => (min && v < min ? min : max && v > max ? max : v);

const PRESET_SAMPLE = { email: 'patient@example.com', phone: '+92 300 1234567', url: 'https://example.com', number: '42' };

const textFor = (label: string) => {
  const l = label.toLowerCase();
  if (l.includes('email')) return 'patient@example.com';
  if (l.includes('phone') || l.includes('mobile')) return '+92 300 1234567';
  if (l.includes('name')) return 'Ali Khan';
  if (l.includes('age')) return '34';
  return 'Sample answer';
};

/** A valid test answer for one question (dev autofill). */
export const sampleAnswer = (f: Field): unknown => {
  switch (f.type) {
    case 'short_answer':
      if (f.pattern?.preset === 'custom') return 'Sample';
      return fit(f.pattern ? PRESET_SAMPLE[f.pattern.preset] : textFor(f.label), f);
    case 'paragraph':
      return fit('Sample answer filled in for testing.', f);
    case 'multiple_choice':
    case 'dropdown':
      return f.options[0]?.value;
    case 'checkboxes':
      return f.options.slice(0, Math.min(Math.max(f.minSelected ?? 1, 1), f.maxSelected ?? Infinity)).map((o) => o.value);
    case 'rating':
      return f.max;
    case 'mc_grid':
      return Object.fromEntries(f.rows.map((r) => [r.id, f.columns[0]!.id]));
    case 'checkbox_grid':
      return Object.fromEntries(f.rows.map((r) => [r.id, [f.columns[0]!.id]]));
    case 'date':
      return clamp(new Date().toLocaleDateString('en-CA'), f.minDate, f.maxDate);
    case 'time':
      return clamp('10:00', f.minTime, f.maxTime);
    case 'file_upload':
      return undefined; // needs a real upload
  }
};
