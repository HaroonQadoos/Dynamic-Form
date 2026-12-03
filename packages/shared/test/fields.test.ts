import { describe, expect, it } from 'vitest';
import { validateSubmission, REQUIRED_MESSAGE, type Field } from '../src';
import { field, items, opts } from './helpers';

const TODAY = '2026-06-15';
const check = (f: Field, value: unknown) => validateSubmission([f], { [f.key]: value }, { today: TODAY });
const ok = (f: Field, value: unknown) => expect(check(f, value).success).toBe(true);
const fails = (f: Field, value: unknown, message: string) => {
  const r = check(f, value);
  expect(r.success).toBe(false);
  if (!r.success) expect(r.errors[f.key]).toContain(message);
};

describe('short_answer', () => {
  it('validates length', () => {
    const f = field('short_answer', 'name', { required: true, minLength: 2, maxLength: 5 });
    ok(f, ' Bob ');
    fails(f, '', REQUIRED_MESSAGE);
    fails(f, '   ', REQUIRED_MESSAGE);
    fails(f, 'B', 'Must be at least 2 characters');
    fails(f, 'Bobby!', 'Must be at most 5 characters');
    fails(f, 42, 'Answer must be text');
  });
  it('defaults maxLength to 255', () => {
    const f = field('short_answer', 'x');
    ok(f, 'a'.repeat(255));
    fails(f, 'a'.repeat(256), 'Must be at most 255 characters');
  });
  it.each([
    ['email', 'a@b.co', 'nope', 'Enter a valid email address'],
    ['phone', '+1 (555) 123-4567', 'call me', 'Enter a valid phone number'],
    ['url', 'https://example.com', 'example', 'Enter a valid URL'],
    ['number', '-12.5', '12a', 'Enter a number'],
  ])('preset %s', (preset, good, bad, message) => {
    const f = field('short_answer', 'p', { pattern: { preset } });
    ok(f, good);
    fails(f, bad, message);
  });
  it('custom regex with custom message', () => {
    const f = field('short_answer', 'zip', { pattern: { preset: 'custom', regex: '^\\d{5}$' }, patternMessage: 'Five digits' });
    ok(f, '12345');
    fails(f, '1234', 'Five digits');
  });
  it('optional field may be omitted', () => {
    expect(validateSubmission([field('short_answer', 'x')], {}).success).toBe(true);
  });
});

describe('paragraph', () => {
  const f = field('paragraph', 'bio', { required: true, minLength: 3 });
  it('validates', () => {
    ok(f, 'hello');
    fails(f, 'hi', 'Must be at least 3 characters');
    fails(f, undefined, REQUIRED_MESSAGE);
    fails(field('paragraph', 'p'), 'a'.repeat(5001), 'Must be at most 5000 characters');
  });
});

describe('multiple_choice', () => {
  const f = field('multiple_choice', 'color', { required: true, options: opts('red', 'blue') });
  const other = field('multiple_choice', 'color2', { options: opts('red', 'blue'), allowOther: true });
  it('validates', () => {
    ok(f, 'red');
    fails(f, 'green', 'Choose one of the options');
    fails(f, 'other:green', 'Choose one of the options');
    fails(f, null, REQUIRED_MESSAGE);
    ok(other, 'other:green');
    fails(other, 'other:  ', 'Choose one of the options');
  });
});

describe('checkboxes', () => {
  const f = field('checkboxes', 'tags', { required: true, options: opts('a', 'b', 'c'), minSelected: 2, maxSelected: 2 });
  it('validates', () => {
    ok(f, ['a', 'b']);
    fails(f, [], REQUIRED_MESSAGE);
    fails(f, ['a'], 'Select at least 2');
    fails(f, ['a', 'b', 'c'], 'Select at most 2');
    fails(f, ['a', 'z'], 'Select from the options');
    fails(f, ['a', 'a'], 'Each option can be selected once');
    fails(f, 'a', 'Select from the options');
  });
});

describe('dropdown', () => {
  const f = field('dropdown', 'store', { required: true, options: opts('north', 'south') });
  it('validates', () => {
    ok(f, 'north');
    fails(f, 'east', 'Choose one of the options');
    fails(f, '', REQUIRED_MESSAGE);
  });
});

describe('rating', () => {
  const f = field('rating', 'score', { required: true, max: 5 });
  it('validates', () => {
    ok(f, 1);
    ok(f, 5);
    fails(f, 0, 'Rating must be between 1 and 5');
    fails(f, 6, 'Rating must be between 1 and 5');
    fails(f, 2.5, 'Choose a rating');
    fails(f, '3', 'Choose a rating');
    fails(f, undefined, REQUIRED_MESSAGE);
  });
});

describe('mc_grid', () => {
  const f = field('mc_grid', 'grid', { required: true, rows: items('r1', 'r2'), columns: items('c1', 'c2'), requireEachRow: true });
  it('validates', () => {
    ok(f, { r1: 'c1', r2: 'c2' });
    fails(f, { r1: 'c1' }, 'Answer every row');
    fails(f, { r1: 'c1', r2: 'c9' }, 'Choose a valid column');
    fails(f, { r1: 'c1', r2: 'c1', r9: 'c1' }, 'Answer contains an unknown row');
    fails(f, {}, REQUIRED_MESSAGE);
    fails(f, 'c1', 'Invalid grid answer');
  });
  it('partial rows ok without requireEachRow', () => {
    ok(field('mc_grid', 'g2', { rows: items('r1', 'r2'), columns: items('c1', 'c2') }), { r1: 'c1' });
  });
});

describe('checkbox_grid', () => {
  const f = field('checkbox_grid', 'cg', { required: true, rows: items('r1', 'r2'), columns: items('c1', 'c2'), requireEachRow: true });
  it('validates', () => {
    ok(f, { r1: ['c1', 'c2'], r2: ['c1'] });
    fails(f, { r1: ['c1'], r2: [] }, 'Answer every row');
    fails(f, { r1: ['c1'], r2: ['c3'] }, 'Choose a valid column');
    fails(f, { r1: ['c1', 'c1'], r2: ['c1'] }, 'Duplicate column');
    fails(f, { r1: [], r2: [] }, REQUIRED_MESSAGE);
  });
});

describe('date', () => {
  it('validates bounds', () => {
    const f = field('date', 'd', { required: true, minDate: '2026-01-01', maxDate: '2026-12-31' });
    ok(f, '2026-03-01');
    fails(f, '2025-12-31', 'Date must be on or after 2026-01-01');
    fails(f, '2027-01-01', 'Date must be on or before 2026-12-31');
    fails(f, '2026-13-01', 'Enter a valid date (YYYY-MM-DD)');
    fails(f, '03/01/2026', 'Enter a valid date (YYYY-MM-DD)');
  });
  it('past and future', () => {
    const past = field('date', 'p', { disallowPast: true });
    const future = field('date', 'f', { disallowFuture: true });
    ok(past, TODAY);
    fails(past, '2026-06-14', 'Date cannot be in the past');
    ok(future, TODAY);
    fails(future, '2026-06-16', 'Date cannot be in the future');
  });
});

describe('time', () => {
  const f = field('time', 't', { required: true, minTime: '09:00', maxTime: '17:30' });
  it('validates', () => {
    ok(f, '09:00');
    ok(f, '17:30');
    fails(f, '08:59', 'Time must be at or after 09:00');
    fails(f, '17:31', 'Time must be at or before 17:30');
    fails(f, '25:00', 'Enter a valid time (HH:mm)');
    fails(f, '9:00', 'Enter a valid time (HH:mm)');
  });
});

describe('strict object', () => {
  it('rejects unknown keys', () => {
    const r = validateSubmission([field('short_answer', 'a')], { a: 'x', hacker: 'y' });
    expect(r).toEqual({ success: false, errors: { hacker: ['Unknown question'] } });
  });
});
