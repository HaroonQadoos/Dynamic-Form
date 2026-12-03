import type { DistributiveOmit, DraftUpdateInput, FieldInput } from '@dynamic-form/shared';
import { randomUUID } from 'node:crypto';

const slugId = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, '_');
const items = (...labels: string[]) => labels.map((label) => ({ id: slugId(label), label }));
const opts = (...labels: string[]) => labels.map((label) => ({ id: slugId(label), label, value: label }));

const fields: DistributiveOmit<FieldInput, 'id' | 'order'>[] = [
  { key: 'full_name', label: 'Your name', type: 'short_answer', required: true, maxLength: 100 },
  { key: 'email', label: 'Email', type: 'short_answer', description: 'Only if you want a reply.', pattern: { preset: 'email' } },
  { key: 'visit_date', label: 'When did you visit?', type: 'date', required: true, disallowFuture: true },
  { key: 'visit_time', label: 'Roughly what time?', type: 'time', minTime: '08:00', maxTime: '22:00' },
  {
    key: 'heard_about',
    label: 'How did you hear about us?',
    type: 'multiple_choice',
    required: true,
    options: opts('Online', 'A friend', 'In store'),
    allowOther: true,
  },
  {
    key: 'which_store',
    label: 'Which store?',
    type: 'dropdown',
    required: true,
    options: opts('Downtown', 'Riverside Mall', 'Airport'),
    conditions: { logic: 'AND', rules: [{ fieldKey: 'heard_about', operator: 'equals', value: 'In store' }] },
  },
  { key: 'service_rating', label: 'Rate our service', type: 'rating', required: true, max: 5, icon: 'star' },
  {
    key: 'what_went_wrong',
    label: 'What went wrong?',
    type: 'paragraph',
    required: true,
    minLength: 10,
    maxLength: 2000,
    conditions: { logic: 'AND', rules: [{ fieldKey: 'service_rating', operator: 'less_than', value: 3 }] },
  },
  { key: 'liked', label: 'What did you like?', type: 'checkboxes', options: opts('Staff', 'Prices', 'Speed', 'Cleanliness'), maxSelected: 3 },
  {
    key: 'aspects',
    label: 'Rate each aspect',
    type: 'mc_grid',
    rows: items('Quality', 'Value', 'Speed'),
    columns: items('Poor', 'Fair', 'Good', 'Excellent'),
    requireEachRow: true,
  },
  {
    key: 'contact_times',
    label: 'When can we contact you?',
    type: 'checkbox_grid',
    rows: items('Email', 'Phone'),
    columns: items('Mornings', 'Afternoons', 'Evenings'),
    conditions: { logic: 'AND', rules: [{ fieldKey: 'email', operator: 'is_not_empty' }] },
  },
  { key: 'comments', label: 'Anything else?', type: 'paragraph', maxLength: 1000 },
  {
    key: 'receipt',
    label: 'Photo or PDF of your receipt',
    description: 'Optional, up to 3 files.',
    type: 'file_upload',
    accept: ['image', 'pdf'],
    maxFiles: 3,
    maxSizeMb: 10,
  },
];

const SECTIONS = [
  { id: 'intro', title: 'Introduction', description: 'A little about you.', until: 'email' },
  { id: 'visit', title: 'Your visit', until: 'what_went_wrong' },
  { id: 'details', title: 'Details', until: 'receipt' },
];

/** Section of each question: questions up to and including `until` belong to that section. */
const sectionOf = (i: number) => SECTIONS.find((s) => fields.findIndex((f) => f.key === s.until) >= i)!.id;

export const SEED_SLUG = 'customer-feedback';

export const customerFeedbackDraft = (): DraftUpdateInput => ({
  title: 'Customer feedback survey',
  description: 'Tell us how your last visit went. Takes about 2 minutes.',
  fields: fields.map((f, order): FieldInput => ({ ...f, id: randomUUID(), order, sectionId: sectionOf(order) })),
  sections: SECTIONS.map(({ until: _, ...s }) => s),
  settings: { acceptingResponses: true, confirmationMessage: 'Thanks for your feedback! We read every response.' },
});
