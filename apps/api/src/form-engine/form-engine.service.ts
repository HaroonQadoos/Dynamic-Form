import { Injectable } from '@nestjs/common';
import { validateSubmission, type Field, type ValidationResult } from '@dynamic-form/shared';

/** Thin Nest wrapper around the shared engine so services depend on an injectable. */
@Injectable()
export class FormEngineService {
  validateSubmission(fields: readonly Field[], answers: Record<string, unknown>): ValidationResult {
    return validateSubmission(fields, answers);
  }

  /** Warnings for keys that changed or vanished relative to fields that already have stored answers. */
  keyChangeWarnings(previous: readonly Field[], next: readonly Field[]): string[] {
    const nextById = new Map(next.map((f) => [f.id, f]));
    return previous.flatMap((old) => {
      const current = nextById.get(old.id);
      if (!current) return [`Question "${old.label}" (key "${old.key}") was deleted; existing responses keep its answers.`];
      if (current.key !== old.key) {
        return [`Key of "${current.label}" changed from "${old.key}" to "${current.key}"; existing responses still use "${old.key}".`];
      }
      return [];
    });
  }
}
