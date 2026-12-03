import type { z } from 'zod';

/** Groups Zod issues by their dotted path, e.g. "fields.2.conditions.rules.0.value". */
export const issuesByPath = (issues: readonly z.core.$ZodIssue[]): Record<string, string[]> => {
  const errors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.length ? issue.path.join('.') : '_form';
    const list = (errors[key] ??= []);
    if (!list.includes(issue.message)) list.push(issue.message);
  }
  return errors;
};
