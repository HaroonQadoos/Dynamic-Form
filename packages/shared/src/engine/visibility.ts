import type { Field } from '../schemas/fields';
import type { ConditionGroup, Rule } from '../schemas/conditions';
import { isEmptyAnswer, normalizeValue } from './normalize';
import { richTextToPlain } from './rich-text';

const compare = (answer: unknown, value: string | number): number | null => {
  if (typeof answer === 'number') return answer - Number(value);
  if (typeof answer === 'string') {
    const a = richTextToPlain(answer);
    return a < String(value) ? -1 : a > String(value) ? 1 : 0;
  }
  return null;
};

const containsValue = (answer: unknown, value: string | number): boolean => {
  if (Array.isArray(answer)) return answer.includes(String(value));
  if (typeof answer === 'string') return richTextToPlain(answer).toLowerCase().includes(String(value).toLowerCase());
  return false;
};

/** Evaluates one rule against a (normalized) answer. Empty answers fail positive operators and pass negative ones. */
export const evaluateRule = (rule: Rule, answer: unknown): boolean => {
  const empty = isEmptyAnswer(answer);
  if (rule.operator === 'is_empty') return empty;
  if (rule.operator === 'is_not_empty') return !empty;
  const negative = rule.operator === 'not_equals' || rule.operator === 'not_contains';
  if (empty || rule.value === undefined) return negative;
  switch (rule.operator) {
    case 'equals':
      return compare(answer, rule.value) === 0;
    case 'not_equals':
      return compare(answer, rule.value) !== 0;
    case 'contains':
      return containsValue(answer, rule.value);
    case 'not_contains':
      return !containsValue(answer, rule.value);
    case 'greater_than':
      return (compare(answer, rule.value) ?? 0) > 0;
    case 'less_than':
      return (compare(answer, rule.value) ?? 0) < 0;
  }
};

const passes = (group: ConditionGroup, answerOf: (key: string) => unknown): boolean => {
  const results = group.rules.map((rule) => evaluateRule(rule, answerOf(rule.fieldKey)));
  return group.logic === 'AND' ? results.every(Boolean) : results.some(Boolean);
};

/**
 * Returns the keys of visible fields. Fields are walked in `order`; a hidden field's answer counts as empty
 * for later rules, so chains (A hides B hides C) resolve in one pass.
 */
export const evaluateVisibility = (fields: readonly Field[], answers: Record<string, unknown>): Set<string> => {
  const visible = new Set<string>();
  const answerOf = (key: string) => (visible.has(key) ? normalizeValue(answers[key]) : undefined);
  for (const field of [...fields].sort((a, b) => a.order - b.order)) {
    if (!field.conditions || passes(field.conditions, answerOf)) visible.add(field.key);
  }
  return visible;
};
