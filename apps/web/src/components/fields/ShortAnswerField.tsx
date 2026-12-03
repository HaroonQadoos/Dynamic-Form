import { richTextToPlain, type FieldOf } from '@dynamic-form/shared';
import { inputClass } from '../ui/styles';
import { CharCounter } from './CharCounter';
import { RichTextEditor } from './RichTextEditor';
import { asString, type FieldProps } from './types';

const INPUT_TYPE = { email: 'email', phone: 'tel', url: 'url', number: 'text', custom: 'text' } as const;

export function ShortAnswerField({ field, value, onChange, onBlur, inputRef, inputId, describedBy, invalid }: FieldProps<FieldOf<'short_answer'>>) {
  const text = asString(value);
  // Rich text only when the doctor turned it on; formatted answers (email, phone…) stay plain.
  if (field.richText && !field.pattern) {
    return (
      <>
        <RichTextEditor
          key={field.allowImages ? 'images' : 'text'}
          singleLine
          allowImages={field.allowImages}
          fieldKey={field.key}
          value={text}
          onChange={onChange}
          onBlur={onBlur}
          inputRef={inputRef}
          inputId={inputId}
          describedBy={describedBy}
          invalid={invalid}
          required={field.required}
          placeholder={field.placeholder}
          maxLength={field.maxLength}
        />
        <CharCounter length={richTextToPlain(text).length} max={field.maxLength} />
      </>
    );
  }
  return (
    <>
      <input
        id={inputId}
        ref={inputRef}
        type={INPUT_TYPE[field.pattern?.preset ?? 'custom']}
        inputMode={field.pattern?.preset === 'number' ? 'decimal' : undefined}
        className={inputClass}
        value={text}
        maxLength={field.maxLength}
        placeholder={field.placeholder}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        aria-required={field.required}
      />
      <CharCounter length={text.length} max={field.maxLength} />
    </>
  );
}
