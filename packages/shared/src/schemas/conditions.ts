import { z } from 'zod';
import { fieldKeySchema } from './common';

export const OPERATORS = [
  'equals',
  'not_equals',
  'contains',
  'not_contains',
  'greater_than',
  'less_than',
  'is_empty',
  'is_not_empty',
] as const;
export type Operator = (typeof OPERATORS)[number];

export const VALUELESS_OPERATORS: readonly Operator[] = ['is_empty', 'is_not_empty'];

export const ruleSchema = z.object({
  fieldKey: fieldKeySchema,
  operator: z.enum(OPERATORS),
  value: z.union([z.string(), z.number()]).optional(),
});
export type Rule = z.infer<typeof ruleSchema>;

export const conditionGroupSchema = z.object({
  logic: z.enum(['AND', 'OR']),
  rules: z.array(ruleSchema).min(1, 'Add at least one rule').max(20),
});
export type ConditionGroup = z.infer<typeof conditionGroupSchema>;
