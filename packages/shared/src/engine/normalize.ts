import { hasRichContent } from './rich-text';
import type { AnswerValue, Answers } from '../types/answers';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Trims strings and turns "not answered" values ('' , [], {} , null) into undefined. */
export const normalizeValue = (value: unknown): unknown => {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'string') return hasRichContent(value) ? value.trim() : undefined;
  if (Array.isArray(value)) {
    const items = value.map(normalizeValue).filter((v) => v !== undefined);
    return items.length ? items : undefined;
  }
  if (isRecord(value)) {
    const entries = Object.entries(value)
      .map(([k, v]) => [k, normalizeValue(v)] as const)
      .filter(([, v]) => v !== undefined);
    return entries.length ? Object.fromEntries(entries) : undefined;
  }
  return value;
};

/** Normalizes every answer and drops unanswered keys. Values keep their raw shape for the schema to check. */
export const normalizeAnswers = (raw: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(raw)
      .map(([k, v]) => [k, normalizeValue(v)] as const)
      .filter(([, v]) => v !== undefined),
  );

export const isEmptyAnswer = (value: AnswerValue | unknown): boolean => normalizeValue(value) === undefined;

export type { Answers };
