import type { AdminForm, Field, FieldType, FormSettings, Section } from '@dynamic-form/shared';
import { arrayMove } from '@dnd-kit/sortable';
import { useState } from 'react';
import { newField, shortId } from './field-factory';
import { labelToKey, uniqueKey } from './keys';

export interface BuilderDraft {
  title: string;
  description?: string;
  fields: Field[];
  sections: Section[];
  settings: FormSettings;
}

const reorder = (fields: Field[]) => fields.map((f, order) => (f.order === order ? f : { ...f, order }));

const withoutSection = ({ sectionId: _, ...f }: Field) => f as Field;

/** Keeps every question in an existing batch and the list grouped by batch (stable, so order inside a batch is kept). */
const normalize = (fields: Field[], sections: Section[]): Field[] => {
  if (!sections.length) return reorder(fields.map((f) => (f.sectionId === undefined ? f : withoutSection(f))));
  const at = new Map(sections.map((s, i) => [s.id, i]));
  const first = sections[0]!.id;
  const fixed = fields.map((f) => (at.has(f.sectionId ?? '') ? f : { ...f, sectionId: first }));
  return reorder(fixed.sort((a, b) => at.get(a.sectionId!)! - at.get(b.sectionId!)!));
};

/** Points rules that used `from` at `to`, so renaming a key never breaks logic. */
const renameRefs = (fields: Field[], from: string, to: string) =>
  fields.map((f) =>
    f.conditions?.rules.some((r) => r.fieldKey === from)
      ? { ...f, conditions: { ...f.conditions, rules: f.conditions.rules.map((r) => (r.fieldKey === from ? { ...r, fieldKey: to } : r)) } }
      : f,
  );

/** Editable draft state for the builder. New questions keep their key in sync with the label until the key is edited. */
export function useBuilder(form: AdminForm) {
  const [draft, setDraft] = useState<BuilderDraft>({
    title: form.title,
    description: form.description,
    fields: form.draft.fields,
    sections: form.draft.sections ?? [],
    settings: form.draft.settings,
  });
  const [autoKeyIds, setAutoKeyIds] = useState<ReadonlySet<string>>(new Set());

  const setFields = (fn: (fields: Field[]) => Field[]) => setDraft((d) => ({ ...d, fields: normalize(fn(d.fields), d.sections) }));
  const setSections = (fn: (sections: Section[], fields: Field[]) => { sections: Section[]; fields?: Field[] }) =>
    setDraft((d) => {
      const next = fn(d.sections, d.fields);
      return { ...d, sections: next.sections, fields: normalize(next.fields ?? d.fields, next.sections) };
    });
  const takenKeys = (exceptId?: string) => new Set(draft.fields.filter((f) => f.id !== exceptId).map((f) => f.key));

  const updateField = (id: string, fn: (f: Field) => Field) =>
    setFields((fields) => {
      const old = fields.find((f) => f.id === id);
      if (!old) return fields;
      let next = fn(old);
      if (autoKeyIds.has(id) && next.label !== old.label) {
        next = { ...next, key: uniqueKey(labelToKey(next.label), new Set(fields.filter((f) => f.id !== id).map((f) => f.key))) };
      }
      const updated = fields.map((f) => (f.id === id ? next : f));
      return next.key === old.key ? updated : renameRefs(updated, old.key, next.key);
    });

  return {
    draft,
    autoKeyIds,
    setMeta: (meta: Pick<BuilderDraft, 'title' | 'description'>) => setDraft((d) => ({ ...d, ...meta })),
    setSettings: (settings: FormSettings) => setDraft((d) => ({ ...d, settings })),
    updateField,
    /** Manual key edits stop label-to-key syncing for that question. */
    setKey: (id: string, key: string) => {
      setAutoKeyIds((s) => new Set([...s].filter((x) => x !== id)));
      updateField(id, (f) => ({ ...f, key }));
    },
    /** New questions go to the end of `sectionId` (default: the last batch). */
    addField: (type: FieldType, sectionId = draft.sections.at(-1)?.id) => {
      const field = newField(type, uniqueKey(labelToKey('Untitled question'), takenKeys()), draft.fields.length, sectionId);
      setAutoKeyIds((s) => new Set([...s, field.id]));
      setFields((fields) => [...fields, field]);
      return field.id;
    },
    duplicateField: (id: string) =>
      setFields((fields) => {
        const i = fields.findIndex((f) => f.id === id);
        const src = fields[i];
        if (!src) return fields;
        const copy = { ...src, id: crypto.randomUUID(), key: uniqueKey(`${src.key}_copy`, takenKeys()), label: `${src.label} (copy)` };
        return [...fields.slice(0, i + 1), copy, ...fields.slice(i + 1)];
      }),
    removeField: (id: string) => setFields((fields) => fields.filter((f) => f.id !== id)),
    /** Moves a question to the end of another batch. */
    setFieldSection: (id: string, sectionId: string) =>
      setFields((fields) => {
        const f = fields.find((x) => x.id === id);
        return f ? [...fields.filter((x) => x.id !== id), { ...f, sectionId }] : fields;
      }),
    /**
     * Sets how many questions batch `id` holds, counting from its first question in form order.
     * Shrinking pushes the leftover questions into the next batch (created if missing); growing pulls them from the batches after it.
     */
    setSectionSize: (id: string, size: number) =>
      setSections((sections, fields) => {
        const i = sections.findIndex((s) => s.id === id);
        if (i < 0) return { sections };
        const rank = (f: Field) => sections.findIndex((s) => s.id === f.sectionId);
        const found = fields.findIndex((f) => rank(f) >= i);
        const begin = found < 0 ? fields.length : found;
        const end = begin + fields.filter((f) => f.sectionId === id).length;
        const cut = begin + Math.max(0, Math.min(size, fields.length - begin));
        let nextSections = sections;
        let nextId = sections[i + 1]?.id;
        if (cut < end && !nextId) {
          nextId = shortId();
          nextSections = [...sections, { id: nextId, title: `Batch ${sections.length + 1}` }];
        }
        return {
          sections: nextSections,
          fields: fields.map((f, p) => (p >= begin && p < cut ? { ...f, sectionId: id } : p >= cut && p < end ? { ...f, sectionId: nextId } : f)),
        };
      }),
    /** The first batch takes all existing questions. */
    addSection: () =>
      setSections((sections) => ({ sections: [...sections, { id: shortId(), title: `Batch ${sections.length + 1}` }] })),
    updateSection: (id: string, patch: Partial<Omit<Section, 'id'>>) =>
      setSections((sections) => ({ sections: sections.map((s) => (s.id === id ? { ...s, ...patch } : s)) })),
    moveSection: (id: string, by: -1 | 1) =>
      setSections((sections) => {
        const i = sections.findIndex((s) => s.id === id);
        const j = i + by;
        return { sections: j < 0 || j >= sections.length ? sections : arrayMove(sections, i, j) };
      }),
    /** Questions of a removed batch join the batch before it (or after it, for the first one). */
    removeSection: (id: string) =>
      setSections((sections, fields) => {
        const i = sections.findIndex((s) => s.id === id);
        const heir = sections[i - 1] ?? sections[i + 1];
        return {
          sections: sections.filter((s) => s.id !== id),
          fields: heir ? fields.map((f) => (f.sectionId === id ? { ...f, sectionId: heir.id } : f)) : fields,
        };
      }),
    moveField: (fromId: string, toId: string) =>
      setFields((fields) => arrayMove(fields, fields.findIndex((f) => f.id === fromId), fields.findIndex((f) => f.id === toId))),
  };
}

export type Builder = ReturnType<typeof useBuilder>;
