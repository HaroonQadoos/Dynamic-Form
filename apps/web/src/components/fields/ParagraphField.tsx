import { richTextToPlain, type FieldOf } from '@dynamic-form/shared';
import { inputClass } from '../ui/styles';
import { CharCounter } from './CharCounter';
import { RichTextEditor } from './RichTextEditor';
import { asString, type FieldProps } from './types';

export function ParagraphField({ field, value, onChange, onBlur, inputRef, inputId, describedBy, invalid }: FieldProps<FieldOf<'paragraph'>>) {
  const text = asString(value);
  return (
    <>
      {field.richText ? (
        <RichTextEditor
          key={field.allowImages ? 'images' : 'text'}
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
          allowImages={field.allowImages}
          fieldKey={field.key}
        />
      ) : (
        <textarea
          id={inputId}
          ref={inputRef}
          rows={4}
          className={`${inputClass} resize-y`}
          value={text}
          maxLength={field.maxLength}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          aria-required={field.required}
        />
      )}
      <CharCounter length={richTextToPlain(text).length} max={field.maxLength} />
    </>
  );
}
