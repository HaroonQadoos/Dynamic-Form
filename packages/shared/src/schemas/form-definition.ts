import { z } from 'zod';
import { DATE_REGEX, itemIdSchema, TIME_REGEX } from './common';
import { VALUELESS_OPERATORS, type Rule } from './conditions';
import { fieldSchema, type Field } from './fields';
import { OPERATORS_BY_TYPE } from './operators';
import { formSettingsSchema } from './settings';

/** Returns an error message if `rule.value` is not valid for the referenced field, else null. */
const ruleValueError = (rule: Rule, target: Field): string | null => {
  if (VALUELESS_OPERATORS.includes(rule.operator)) {
    return rule.value === undefined ? null : 'This operator takes no value';
  }
  const { value } = rule;
  if (value === undefined || value === '') return 'A value is required';
  switch (target.type) {
    case 'multiple_choice':
    case 'dropdown':
    case 'checkboxes':
      return target.options.some((o) => o.value === value) ? null : 'Value must be one of the field options';
    case 'rating':
      return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= target.max
        ? null
        : `Value must be an integer from 1 to ${target.max}`;
    case 'date':
      return typeof value === 'string' && DATE_REGEX.test(value) ? null : 'Value must be a date (YYYY-MM-DD)';
    case 'time':
      return typeof value === 'string' && TIME_REGEX.test(value) ? null : 'Value must be a time (HH:mm)';
    default:
      return typeof value === 'string' ? null : 'Value must be text';
  }
};

/** A batch of questions shown together as one step of the public form. */
export const sectionSchema = z.object({
  id: itemIdSchema,
  title: z.string().trim().min(1, 'Batch title is required').max(200),
  description: z.string().trim().max(2000).optional(),
});
export type Section = z.infer<typeof sectionSchema>;

const checkSections = (sections: Section[], fields: Field[], ctx: z.core.$RefinementCtx) => {
  const index = new Map<string, number>();
  sections.forEach((s, i) => {
    if (index.has(s.id)) ctx.addIssue({ code: 'custom', message: 'Duplicate batch id', path: ['sections', i, 'id'] });
    index.set(s.id, i);
  });
  // Questions must be grouped by batch in `order`, so "earlier question" means the same thing in the builder and the form.
  let last = 0;
  const byOrder = fields.map((f, i) => [f, i] as const).sort(([a], [b]) => a.order - b.order);
  byOrder.forEach(([f, i]) => {
    const path = ['fields', i, 'sectionId'];
    if (!sections.length) {
      if (f.sectionId !== undefined) ctx.addIssue({ code: 'custom', message: 'Form has no batches', path });
      return;
    }
    const at = f.sectionId === undefined ? undefined : index.get(f.sectionId);
    if (at === undefined) return ctx.addIssue({ code: 'custom', message: 'Question must belong to a batch', path });
    if (at < last) ctx.addIssue({ code: 'custom', message: 'Questions must stay grouped by batch', path });
    last = Math.max(last, at);
  });
};

const checkDefinition = (fields: Field[], ctx: z.core.$RefinementCtx) => {
  const issue = (message: string, path: (string | number)[]) =>
    ctx.addIssue({ code: 'custom', message, path: ['fields', ...path] });

  const seenKeys = new Map<string, number>();
  const seenIds = new Set<string>();
  fields.forEach((f, i) => {
    if (seenKeys.has(f.key)) issue(`Duplicate key "${f.key}"`, [i, 'key']);
    if (seenIds.has(f.id)) issue('Duplicate field id', [i, 'id']);
    seenKeys.set(f.key, i);
    seenIds.add(f.id);
  });

  // Rules may only point at fields strictly earlier in `order`; this also rules out self and circular references.
  const position = new Map(fields.map((f) => [f.key, f.order]));
  fields.forEach((f, i) => {
    f.conditions?.rules.forEach((rule, r) => {
      const path = [i, 'conditions', 'rules', r];
      const targetIndex = seenKeys.get(rule.fieldKey);
      const target = targetIndex === undefined ? undefined : fields[targetIndex];
      if (!target) return issue(`Rule references unknown field "${rule.fieldKey}"`, [...path, 'fieldKey']);
      if ((position.get(rule.fieldKey) ?? Infinity) >= f.order) {
        return issue('Rules can only reference earlier questions', [...path, 'fieldKey']);
      }
      if (!OPERATORS_BY_TYPE[target.type].includes(rule.operator)) {
        return issue(`Operator "${rule.operator}" is not valid for ${target.type} fields`, [...path, 'operator']);
      }
      const valueError = ruleValueError(rule, target);
      if (valueError) issue(valueError, [...path, 'value']);
    });
  });
};

export const formDefinitionSchema = z
  .object({
    fields: z.array(fieldSchema).max(200),
    sections: z.array(sectionSchema).max(50).default([]),
    settings: formSettingsSchema,
  })
  .superRefine((def, ctx) => {
    checkDefinition(def.fields, ctx);
    checkSections(def.sections, def.fields, ctx);
  });

export type FormDefinition = z.infer<typeof formDefinitionSchema>;
export type FormDefinitionInput = z.input<typeof formDefinitionSchema>;

export const formMetaSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().trim().max(2000).optional(),
});

/** Body of PUT /admin/forms/:id/draft: optional title/description plus the full definition. */
export const draftUpdateSchema = z.intersection(formMetaSchema.partial(), formDefinitionSchema);
export type DraftUpdate = z.infer<typeof draftUpdateSchema>;
export type DraftUpdateInput = z.input<typeof draftUpdateSchema>;
