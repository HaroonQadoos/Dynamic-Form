import type { Field } from '../schemas/fields';
const TAG = /<[a-z/][^>]*>/i;
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ' };

/** True when the answer is HTML from the rich-text editor (plain strings stay plain). */
export const isRichText = (value: string): boolean => TAG.test(value);

/** Id of an uploaded image (Mongo ObjectId hex). */
export const UPLOAD_ID_REGEX = /^[a-f0-9]{24}$/;
export const MAX_IMAGES_PER_ANSWER = 5;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;

/** Upload ids of the images inside a rich-text answer (`<img data-upload="…">`). */
export const uploadIdsIn = (html: string): string[] => [...html.matchAll(/<img\b[^>]*\bdata-upload="([a-f0-9]{24})"/gi)].map((m) => m[1]!);

/** True when a rich-text answer has text or at least one image. */
export const hasRichContent = (value: string): boolean => richTextToPlain(value).trim() !== '' || /<img\b/i.test(value);

/** Visible text of a rich-text answer: block ends become newlines, tags dropped, entities decoded. */
export const richTextToPlain = (value: string): string => {
  if (!isRichText(value)) return value;
  return value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li|h[1-6]|div)>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#39|[a-z]+);/gi, (m, e: string) => ENTITIES[e.toLowerCase()] ?? m)
    .replace(/[ \t]+\n/g, '\n')
    .trim();
};

/** Rich-text question where patients may upload images (short answers with a format stay plain). */
export const acceptsImages = (f: Field | undefined): boolean =>
  (f?.type === 'paragraph' || (f?.type === 'short_answer' && !f.pattern)) && !!f.richText && !!f.allowImages;
