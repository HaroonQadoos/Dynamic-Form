/** Errors for question `index`, with the "fields.N." prefix removed ("" means the question itself). */
export const errorsForQuestion = (errors: Record<string, string[]>, index: number) => {
  const prefix = `fields.${index}`;
  return Object.entries(errors)
    .filter(([path]) => path === prefix || path.startsWith(`${prefix}.`))
    .map(([path, messages]) => ({ path: path.slice(prefix.length + 1), messages }));
};

export const errorsOutsideQuestions = (errors: Record<string, string[]>) =>
  Object.entries(errors).filter(([path]) => !path.startsWith('fields.'));

/** "conditions.rules.0.value" -> "Logic rule 1 value" */
export const describePath = (path: string) =>
  path
    .replace(/^sections\.(\d+)/, (_, n: string) => `Batch ${Number(n) + 1}`)
    .replace('sectionId', 'batch')
    .replace(/conditions\.rules\.(\d+)/, (_, n: string) => `Logic rule ${Number(n) + 1}`)
    .replace(/(options|rows|columns)\.(\d+)/, (_, kind: string, n: string) => `${kind.replace(/s$/, '')} ${Number(n) + 1}`)
    .replace(/\./g, ' ')
    .replace(/^./, (c) => c.toUpperCase());
