import { zodResolver } from '@hookform/resolvers/zod';
import {
  buildSubmissionSchema,
  evaluateVisibility,
  normalizeAnswers,
  stripHiddenAnswers,
  type Answers,
  type Field,
} from '@dynamic-form/shared';
import type { Resolver } from 'react-hook-form';

export type FormValues = Record<string, unknown>;

/** Same two passes as the server: visibility on current answers, then the schema for exactly those fields. */
export const submissionResolver =
  (fields: Field[]): Resolver<FormValues, unknown, Answers> =>
  (values, context, options) => {
    const answers = normalizeAnswers(values);
    const visible = evaluateVisibility(fields, answers);
    const schema = buildSubmissionSchema(fields, visible);
    return zodResolver(schema)(stripHiddenAnswers(fields, answers, visible), context, options) as ReturnType<
      Resolver<FormValues, unknown, Answers>
    >;
  };
