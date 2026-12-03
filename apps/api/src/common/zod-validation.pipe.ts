import { Injectable, PipeTransform } from '@nestjs/common';
import { issuesByPath } from '@dynamic-form/shared';
import type { z } from 'zod';
import { validationFailed } from './validation-errors.js';

/** Validates a dynamic body against a Zod schema; errors are keyed by dotted path. */
@Injectable()
export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform<unknown, z.output<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.output<T> {
    const result = this.schema.safeParse(value);
    if (!result.success) throw validationFailed(issuesByPath(result.error.issues));
    return result.data;
  }
}
