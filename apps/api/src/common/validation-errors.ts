import { BadRequestException, type ValidationError } from '@nestjs/common';

export const validationFailed = (errors: Record<string, string[]>) => new BadRequestException({ message: 'Validation failed', errors });

/** exceptionFactory for the global ValidationPipe: class-validator errors keyed by property. */
export const classValidatorExceptionFactory = (errors: ValidationError[]) =>
  validationFailed(Object.fromEntries(errors.map((e) => [e.property, Object.values(e.constraints ?? {})])));
