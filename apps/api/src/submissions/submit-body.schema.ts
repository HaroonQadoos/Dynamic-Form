import { HONEYPOT_FIELD } from '@dynamic-form/shared';
import { z } from 'zod';

export const submitBodySchema = z.object({
  answers: z.record(z.string(), z.unknown()),
  invite: z.string().max(64).optional(),
  [HONEYPOT_FIELD]: z.string().optional(),
});
export type SubmitBodyParsed = z.infer<typeof submitBodySchema>;
