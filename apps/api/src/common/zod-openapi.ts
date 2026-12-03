import type { ApiBodyOptions } from '@nestjs/swagger';
import { z } from 'zod';

type BodySchema = NonNullable<Extract<ApiBodyOptions, { schema?: unknown }>['schema']>;

/** Swagger body schema generated from the shared Zod schema, so docs never drift from validation. */
export const zodApiSchema = (schema: z.ZodType): BodySchema =>
  z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any', target: 'openapi-3.0' }) as BodySchema;
