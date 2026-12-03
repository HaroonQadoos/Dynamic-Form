import { formDefinitionSchema, type FormSettings, type Field, type Section } from '@dynamic-form/shared';
import { useState } from 'react';
import { cardClass } from '../../components/ui/styles';
import { FormRenderer } from '../public-form/FormRenderer';
import { FormHeader } from '../public-form/FormHeader';

/** Runs the real public renderer on the current (unsaved) draft. */
export function Preview({
  title,
  description,
  fields,
  sections,
  settings,
}: {
  title: string;
  description?: string;
  fields: Field[];
  sections: Section[];
  settings: FormSettings;
}) {
  const [submitted, setSubmitted] = useState(false);
  const [round, setRound] = useState(0);
  const valid = formDefinitionSchema.safeParse({ fields, sections, settings });
  if (!valid.success) return <p className={`${cardClass} text-sm text-slate-600`}>Fix the errors on the Questions tab to preview this form.</p>;
  return (
    <div className="space-y-3">
      <FormHeader title={title} description={description} />
      <FormRenderer
        key={round}
        done={
          submitted && (
            <div className="space-y-3">
              <p className="whitespace-pre-line">{settings.confirmationMessage}</p>
              <p className="text-xs text-slate-500">Preview only: nothing was saved.</p>
              <button type="button" className="text-brand-600 underline" onClick={() => (setSubmitted(false), setRound((r) => r + 1))}>
                Fill again
              </button>
            </div>
          )
        }
        fields={valid.data.fields}
        sections={valid.data.sections}
        submitLabel="Test submit"
        onSubmit={async () => setSubmitted(true)}
      />
    </div>
  );
}
