import { describe, expect, it } from 'vitest';
import { formDefinitionSchema, type FieldInput } from '../src';
import { items, opts } from './helpers';

const settings = { confirmationMessage: 'Thanks' };
let n = 0;
const f = (type: FieldInput['type'], key: string, extra: Record<string, unknown> = {}) =>
  ({ id: crypto.randomUUID(), key, label: key, type, order: n++, ...extra }) as FieldInput;
const when = (fieldKey: string, operator: string, value?: string | number) => ({
  conditions: { logic: 'AND', rules: [{ fieldKey, operator, value }] },
});
const issues = (fields: FieldInput[]) => {
  const r = formDefinitionSchema.safeParse({ fields, settings });
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
};

describe('formDefinitionSchema', () => {
  it('accepts a valid form with all 10 types and applies defaults', () => {
    const r = formDefinitionSchema.parse({
      fields: [
        f('short_answer', 'a'),
        f('paragraph', 'b'),
        f('multiple_choice', 'c', { options: opts('x', 'y') }),
        f('checkboxes', 'd', { options: opts('x', 'y') }),
        f('dropdown', 'e', { options: opts('x', 'y') }),
        f('rating', 'g'),
        f('mc_grid', 'h', { rows: items('r'), columns: items('c1', 'c2') }),
        f('checkbox_grid', 'i', { rows: items('r'), columns: items('c1', 'c2') }),
        f('date', 'j'),
        f('time', 'k', when('g', 'less_than', 3)),
      ],
      settings: {},
    });
    expect(r.fields).toHaveLength(10);
    expect(r.settings.acceptingResponses).toBe(true);
    expect(r.fields.find((x) => x.type === 'rating')).toMatchObject({ max: 5, required: false });
  });

  it.each<[string, FieldInput, RegExp]>([
    ['dropdown with 1 option', f('dropdown', 'd', { options: opts('x') }), /At least 2 options/],
    ['duplicate option values', f('dropdown', 'd', { options: [...opts('x'), { id: 'z', label: 'z', value: 'x' }] }), /values must be unique/],
    ['rating max 50', f('rating', 'r', { max: 50 }), /at most 10/],
    ['rating max 2', f('rating', 'r', { max: 2 }), /at least 3/],
    ['grid with 1 column', f('mc_grid', 'g', { rows: items('r'), columns: items('c') }), /2 columns/],
    ['grid with 0 rows', f('checkbox_grid', 'g', { rows: [], columns: items('a', 'b') }), /1 row/],
    ['minLength > maxLength', f('short_answer', 's', { minLength: 10, maxLength: 5 }), /minLength cannot exceed/],
    ['maxLength over 255', f('short_answer', 's', { maxLength: 300 }), /255/],
    ['bad regex', f('short_answer', 's', { pattern: { preset: 'custom', regex: '(' } }), /Invalid regular expression/],
    ['minSelected > maxSelected', f('checkboxes', 'c', { options: opts('a', 'b', 'c'), minSelected: 3, maxSelected: 2 }), /minSelected/],
    ['minDate after maxDate', f('date', 'd', { minDate: '2026-02-01', maxDate: '2026-01-01' }), /minDate/],
    ['bad time bound', f('time', 't', { minTime: '24:00' }), /HH:mm/],
    ['non snake_case key', f('short_answer', 'Bad Key'), /snake_case/],
    ['empty label', f('short_answer', 's', { label: ' ' }), /label is required/],
  ])('rejects %s', (_, field, message) => {
    expect(issues([field]).join('\n')).toMatch(message);
  });

  it('rejects duplicate keys', () => {
    expect(issues([f('short_answer', 'dup'), f('paragraph', 'dup')])).toEqual(['fields.1.key: Duplicate key "dup"']);
  });

  it('rejects forward references', () => {
    const a = f('short_answer', 'a', when('b', 'is_empty'));
    const b = f('short_answer', 'b');
    expect(issues([a, b])).toEqual(['fields.0.conditions.rules.0.fieldKey: Rules can only reference earlier questions']);
  });

  it('rejects self and circular references', () => {
    const self = f('short_answer', 'self', when('self', 'is_empty'));
    expect(issues([self])[0]).toMatch(/earlier questions/);
    const a = f('short_answer', 'a', when('b', 'is_empty'));
    const b = f('short_answer', 'b', when('a', 'is_empty'));
    expect(issues([a, b])).toHaveLength(1); // only the forward edge of the cycle
  });

  it('rejects references to deleted fields', () => {
    expect(issues([f('short_answer', 'a', when('gone', 'is_empty'))])[0]).toMatch(/unknown field "gone"/);
  });

  it('rejects incompatible operators and bad values', () => {
    const choice = f('dropdown', 'ch', { options: opts('x', 'y') });
    const rate = f('rating', 'rt', { max: 5 });
    const grid = f('mc_grid', 'gr', { rows: items('r'), columns: items('a', 'b') });
    expect(
      issues([
        choice,
        rate,
        grid,
        f('short_answer', 'q1', when('ch', 'greater_than', 'x')),
        f('short_answer', 'q2', when('ch', 'equals', 'nope')),
        f('short_answer', 'q3', when('rt', 'less_than', 9)),
        f('short_answer', 'q4', when('gr', 'equals', 'a')),
        f('short_answer', 'q5', when('rt', 'equals')),
        f('short_answer', 'q6', when('ch', 'is_empty', 'x')),
      ]),
    ).toEqual([
      'fields.3.conditions.rules.0.operator: Operator "greater_than" is not valid for dropdown fields',
      'fields.4.conditions.rules.0.value: Value must be one of the field options',
      'fields.5.conditions.rules.0.value: Value must be an integer from 1 to 5',
      'fields.6.conditions.rules.0.operator: Operator "equals" is not valid for mc_grid fields',
      'fields.7.conditions.rules.0.value: A value is required',
      'fields.8.conditions.rules.0.value: This operator takes no value',
    ]);
  });
});

describe('draftUpdateSchema + issuesByPath', () => {
  it('keys errors by path', async () => {
    const { draftUpdateSchema, issuesByPath } = await import('../src');
    const r = draftUpdateSchema.safeParse({ title: '', fields: [f('rating', 'r', { max: 1 })], settings });
    expect(r.success).toBe(false);
    if (!r.success) expect(issuesByPath(r.error.issues)).toEqual({ title: ['Title is required'], 'fields.0.max': ['Rating max must be at least 3'] });
  });
  it('rejects unsafe option ids', () => {
    expect(issues([f('dropdown', 'd', { options: [{ id: 'a.b', label: 'a', value: 'a' }, ...opts('b')] })])[0]).toMatch(/Id may only/);
  });
});

describe('sections (batches)', () => {
  const sections = [
    { id: 'intro', title: 'Introduction' },
    { id: 'more', title: 'More' },
  ];
  const parse = (fields: FieldInput[], secs = sections) => {
    const r = formDefinitionSchema.safeParse({ fields, sections: secs, settings });
    return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
  };

  it('defaults to no sections', () => {
    expect(formDefinitionSchema.parse({ fields: [], settings }).sections).toEqual([]);
  });

  it('accepts questions grouped by batch', () => {
    expect(parse([f('short_answer', 'a', { sectionId: 'intro' }), f('short_answer', 'b', { sectionId: 'more' })])).toEqual([]);
  });

  it('rejects a question without a batch, an unknown batch, or batches out of order', () => {
    expect(parse([f('short_answer', 'a')])).toEqual(['fields.0.sectionId: Question must belong to a batch']);
    expect(parse([f('short_answer', 'a', { sectionId: 'nope' })])).toEqual(['fields.0.sectionId: Question must belong to a batch']);
    expect(parse([f('short_answer', 'a', { sectionId: 'more' }), f('short_answer', 'b', { sectionId: 'intro' })])).toEqual([
      'fields.1.sectionId: Questions must stay grouped by batch',
    ]);
  });

  it('rejects a batch id when the form has no batches, and duplicate or untitled batches', () => {
    expect(parse([f('short_answer', 'a', { sectionId: 'intro' })], [])).toEqual(['fields.0.sectionId: Form has no batches']);
    expect(parse([], [sections[0]!, { id: 'intro', title: ' ' }])).toEqual(['sections.1.title: Batch title is required', 'sections.1.id: Duplicate batch id']);
  });
});
