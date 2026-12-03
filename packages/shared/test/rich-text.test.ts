import { describe, expect, it } from 'vitest';
import { REQUIRED_MESSAGE, evaluateRule, hasRichContent, richTextToPlain, uploadIdsIn, validateSubmission } from '../src';
import { field } from './helpers';

const check = (f: ReturnType<typeof field>, value: unknown) => validateSubmission([f], { [f.key]: value }, { today: '2026-06-15' });

describe('rich text answers', () => {
  it('reads plain text out of editor HTML', () => {
    expect(richTextToPlain('<p>Hi <strong>Ann</strong> &amp; co</p><ul><li>one</li></ul>')).toBe('Hi Ann & co\none');
    expect(richTextToPlain('a < b')).toBe('a < b');
  });

  it('counts length on visible text, not tags', () => {
    const f = field('paragraph', 'notes', { maxLength: 5, minLength: 2 });
    expect(check(f, '<p><strong>Hello</strong></p>').success).toBe(true);
    expect(check(f, '<p>Hello!</p>').success).toBe(false);
    expect(check(f, '<p>H</p>').success).toBe(false);
  });

  it('treats an empty editor as unanswered', () => {
    const r = check(field('paragraph', 'notes', { required: true }), '<p><br></p>');
    expect(r.success).toBe(false);
    if (!r.success) expect(r.errors.notes).toContain(REQUIRED_MESSAGE);
  });

  it('checks patterns and rules against the text', () => {
    expect(check(field('short_answer', 'mail', { pattern: { preset: 'email' } }), '<p>a@b.co</p>').success).toBe(true);
    expect(evaluateRule({ fieldKey: 'x', operator: 'equals', value: 'yes' }, '<p><em>yes</em></p>')).toBe(true);
  });

  it('counts an image-only answer as answered and finds its upload ids', () => {
    const html = '<p><br></p><img data-upload="0123456789abcdef01234567">';
    expect(hasRichContent(html)).toBe(true);
    expect(check(field('paragraph', 'notes', { required: true, richText: true, allowImages: true }), html).success).toBe(true);
    expect(uploadIdsIn(html)).toEqual(['0123456789abcdef01234567']);
  });

  it('file upload answers: list of {id, name}, max files, no duplicates', () => {
    const f = field('file_upload', 'docs', { maxFiles: 2, required: true });
    const a = { id: '0123456789abcdef01234567', name: 'a.pdf' };
    const b = { id: '0123456789abcdef01234568', name: 'b.pdf' };
    expect(check(f, [a]).success).toBe(true);
    expect(check(f, [a, b, { ...b, id: '0123456789abcdef01234569' }]).success).toBe(false);
    expect(check(f, [a, a]).success).toBe(false);
    expect(check(f, [{ id: 'nope', name: 'x' }]).success).toBe(false);
    expect(check(f, []).success).toBe(false); // empty = unanswered, and it is required
  });
});
