import { acceptsImages, UPLOAD_ID_REGEX, type Field } from '@dynamic-form/shared';
import sanitizeHtml from 'sanitize-html';

/** Trims strings and strips HTML tags, recursively through arrays and plain objects. */
export const sanitize = (value: unknown): unknown => {
  if (typeof value === 'string') return value.replace(/<[^>]*>/g, '').trim();
  if (Array.isArray(value)) return value.map(sanitize);
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, sanitize(v)]));
  }
  return value;
};

const RICH_TEXT: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'strong', 'em', 'u', 's', 'ol', 'ul', 'li', 'a'],
  allowedAttributes: { a: ['href'] },
  allowedSchemes: ['http', 'https', 'mailto'],
  transformTags: { a: sanitizeHtml.simpleTransform('a', { target: '_blank', rel: 'noopener noreferrer nofollow' }) },
};

/** Same, plus images that point at an upload id (no src: the doctor's page loads them with auth). */
const RICH_TEXT_IMAGES: sanitizeHtml.IOptions = {
  ...RICH_TEXT,
  allowedTags: [...(RICH_TEXT.allowedTags as string[]), 'img'],
  allowedAttributes: { ...RICH_TEXT.allowedAttributes, img: ['data-upload'] },
  exclusiveFilter: (frame) => frame.tag === 'img' && !UPLOAD_ID_REGEX.test(frame.attribs['data-upload'] ?? ''),
};

/** Rich-text answers keep basic formatting (bold, lists, links, and images when allowed); anything else is removed. */
export const sanitizeRichText = (value: unknown, images = false): unknown =>
  typeof value === 'string' ? sanitizeHtml(value, images ? RICH_TEXT_IMAGES : RICH_TEXT).trim() : sanitize(value);

/** Text questions with rich text on keep basic formatting; every other answer is stripped to plain text. */
export const sanitizeAnswers = (answers: Record<string, unknown>, fields: readonly Field[]): Record<string, unknown> => {
  const byKey = new Map(fields.map((f) => [f.key, f]));
  return Object.fromEntries(
    Object.entries(answers).map(([k, v]) => {
      const f = byKey.get(k);
      if (f?.type !== 'short_answer' && f?.type !== 'paragraph') return [k, sanitize(v)];
      if (!f.richText) return [k, sanitize(v)];
      return [k, sanitizeRichText(v, acceptsImages(f))];
    }),
  );
};
