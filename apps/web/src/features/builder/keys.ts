/** "How did you hear about us?" -> "how_did_you_hear_about_us" */
export const labelToKey = (label: string) => {
  const key = label
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48)
    .replace(/_+$/, '');
  if (!key) return 'question';
  return /^[a-z]/.test(key) ? key : `q_${key}`;
};

export const uniqueKey = (base: string, taken: ReadonlySet<string>) => {
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}_${n}`)) n++;
  return `${base}_${n}`;
};
