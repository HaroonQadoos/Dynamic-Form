import { describe, expect, it } from 'vitest';
import { evaluateRule, evaluateVisibility, validateSubmission, type Operator } from '../src';
import { field, opts } from './helpers';

describe('evaluateRule', () => {
  const rule = (operator: Operator, value?: string | number) => ({ fieldKey: 'x', operator, value });
  it.each<[Operator, string | number | undefined, unknown, boolean]>([
    ['equals', 'a', 'a', true],
    ['equals', 'a', 'b', false],
    ['equals', 3, 3, true],
    ['not_equals', 'a', 'b', true],
    ['not_equals', 'a', 'a', false],
    ['not_equals', 'a', undefined, true],
    ['contains', 'ell', 'Hello', true],
    ['contains', 'ELL', 'hello', true],
    ['contains', 'z', 'hello', false],
    ['contains', 'b', ['a', 'b'], true],
    ['contains', 'c', ['a', 'b'], false],
    ['contains', 'a', undefined, false],
    ['not_contains', 'c', ['a', 'b'], true],
    ['not_contains', 'a', ['a', 'b'], false],
    ['not_contains', 'a', [], true],
    ['greater_than', 3, 4, true],
    ['greater_than', 3, 3, false],
    ['less_than', 3, 2, true],
    ['less_than', 3, 3, false],
    ['less_than', 3, undefined, false],
    ['greater_than', '2026-01-01', '2026-02-01', true],
    ['less_than', '12:00', '09:30', true],
    ['is_empty', undefined, '', true],
    ['is_empty', undefined, [], true],
    ['is_empty', undefined, {}, true],
    ['is_empty', undefined, 'x', false],
    ['is_not_empty', undefined, { r1: 'c1' }, true],
    ['is_not_empty', undefined, '  ', false],
  ])('%s %s on %j -> %s', (op, value, answer, expected) => {
    expect(evaluateRule(rule(op, value), answer)).toBe(expected);
  });
});

describe('evaluateVisibility', () => {
  const a = field('short_answer', 'a');
  const b = field('short_answer', 'b');
  const and = field('short_answer', 'and_f', {
    conditions: { logic: 'AND', rules: [{ fieldKey: 'a', operator: 'equals', value: 'yes' }, { fieldKey: 'b', operator: 'equals', value: 'yes' }] },
  });
  const or = field('short_answer', 'or_f', {
    conditions: { logic: 'OR', rules: [{ fieldKey: 'a', operator: 'equals', value: 'yes' }, { fieldKey: 'b', operator: 'equals', value: 'yes' }] },
  });
  const fields = [a, b, and, or];

  it('AND needs every rule, OR needs one', () => {
    expect(evaluateVisibility(fields, { a: 'yes', b: 'yes' })).toEqual(new Set(['a', 'b', 'and_f', 'or_f']));
    expect(evaluateVisibility(fields, { a: 'yes', b: 'no' })).toEqual(new Set(['a', 'b', 'or_f']));
    expect(evaluateVisibility(fields, {})).toEqual(new Set(['a', 'b']));
  });

  it('chains A -> B -> C: hiding B hides C even if B had an answer', () => {
    const A = field('dropdown', 'ca', { options: opts('show', 'hide') });
    const B = field('short_answer', 'cb', { conditions: { logic: 'AND', rules: [{ fieldKey: 'ca', operator: 'equals', value: 'show' }] } });
    const C = field('short_answer', 'cc', { conditions: { logic: 'AND', rules: [{ fieldKey: 'cb', operator: 'is_not_empty' }] } });
    expect(evaluateVisibility([A, B, C], { ca: 'show', cb: 'x' })).toEqual(new Set(['ca', 'cb', 'cc']));
    expect(evaluateVisibility([A, B, C], { ca: 'hide', cb: 'x' })).toEqual(new Set(['ca']));
  });

  it('evaluates by order, not array position', () => {
    const late = field('short_answer', 'late', { conditions: { logic: 'AND', rules: [{ fieldKey: 'a', operator: 'is_not_empty' }] } });
    expect(evaluateVisibility([late, a], { a: 'x' })).toEqual(new Set(['a', 'late']));
  });
});

describe('validateSubmission with conditions', () => {
  const rate = field('rating', 'rate', { required: true, max: 5 });
  const why = field('paragraph', 'why', {
    required: true,
    conditions: { logic: 'AND', rules: [{ fieldKey: 'rate', operator: 'less_than', value: 3 }] },
  });

  it('hidden required field does not fail', () => {
    expect(validateSubmission([rate, why], { rate: 5 }).success).toBe(true);
  });
  it('visible required field fails', () => {
    const r = validateSubmission([rate, why], { rate: 2 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.errors).toEqual({ why: ['This question is required'] });
  });
  it('strips hidden answers, even invalid ones', () => {
    const r = validateSubmission([rate, why], { rate: 4, why: 12345 });
    expect(r.success && r.data).toEqual({ rate: 4 });
  });
  it('keeps visible answers', () => {
    const r = validateSubmission([rate, why], { rate: 1, why: ' slow ' });
    expect(r.success && r.data).toEqual({ rate: 1, why: 'slow' });
  });
});
