import type { FieldType } from '@dynamic-form/shared';

export const FIELD_META: Record<FieldType, { label: string; short: string; icon: string }> = {
  short_answer: { label: 'Short answer', short: 'Short text', icon: '—' },
  paragraph: { label: 'Paragraph', short: 'Paragraph', icon: '¶' },
  multiple_choice: { label: 'Multiple choice', short: 'Choice', icon: '◉' },
  checkboxes: { label: 'Checkboxes', short: 'Checkboxes', icon: '☑' },
  dropdown: { label: 'Dropdown', short: 'Dropdown', icon: '▾' },
  rating: { label: 'Rating', short: 'Rating', icon: '★' },
  mc_grid: { label: 'Multiple choice grid', short: 'Choice grid', icon: '⊞' },
  checkbox_grid: { label: 'Checkbox grid', short: 'Tick grid', icon: '▦' },
  date: { label: 'Date', short: 'Date', icon: '📅' },
  time: { label: 'Time', short: 'Time', icon: '🕑' },
  file_upload: { label: 'File upload', short: 'File upload', icon: '📎' },
};
