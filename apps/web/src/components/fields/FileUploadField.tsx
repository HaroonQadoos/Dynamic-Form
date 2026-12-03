import { FILE_KIND_MIME, type FieldOf, type FileAnswer } from '@dynamic-form/shared';
import { useContext, useRef, useState, type DragEvent } from 'react';
import { Spinner } from '../ui/Spinner';
import { UploadContext } from './upload-context';
import type { FieldProps } from './types';

const KIND_LABEL = { image: 'images', pdf: 'PDF' } as const;

/** Local previews of files picked in this session (id → object URL for images). */
const previews = new Map<string, string>();

const asFiles = (v: unknown): FileAnswer[] =>
  Array.isArray(v) ? v.filter((x): x is FileAnswer => typeof x === 'object' && x !== null && 'id' in x && 'name' in x) : [];

/** Patient picks or drops files; each is uploaded straight away and the answer keeps {id, name}. */
export function FileUploadField({ field, value, onChange, onBlur, inputRef, inputId, describedBy, invalid }: FieldProps<FieldOf<'file_upload'>>) {
  const files = asFiles(value);
  const upload = useContext(UploadContext);
  const input = useRef<HTMLInputElement | null>(null);
  const latest = useRef(files);
  latest.current = files;
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const mimes = field.accept.flatMap((k) => FILE_KIND_MIME[k]);
  const left = field.maxFiles - files.length;

  const add = async (picked: File[]) => {
    setError(null);
    if (!picked.length) return;
    if (picked.length > left) return setError(left ? `You can add ${left} more file${left > 1 ? 's' : ''}` : `Up to ${field.maxFiles} file${field.maxFiles > 1 ? 's' : ''}`);
    if (picked.some((f) => !mimes.includes(f.type))) return setError(`Only ${field.accept.map((k) => KIND_LABEL[k]).join(' or ')}`);
    if (picked.some((f) => f.size > field.maxSizeMb * 1024 * 1024)) return setError(`Each file must be ${field.maxSizeMb} MB or smaller`);
    setBusy((n) => n + picked.length);
    for (const file of picked) {
      try {
        const id = await upload(file, field.key);
        if (file.type.startsWith('image/')) previews.set(id, URL.createObjectURL(file));
        onChange([...latest.current, { id, name: file.name.slice(0, 200) }]);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Upload failed');
      } finally {
        setBusy((n) => n - 1);
      }
    }
    onBlur();
  };

  const remove = (id: string) => {
    const next = files.filter((f) => f.id !== id);
    onChange(next.length ? next : undefined);
    onBlur();
  };

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    void add([...e.dataTransfer.files]);
  };

  return (
    <div className="space-y-2">
      {left > 0 && (
        <div
          onDragOver={(e) => (e.preventDefault(), setOver(true))}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
          className={`file-drop flex flex-col items-center gap-1 rounded-lg border border-dashed px-4 py-5 text-center text-sm transition ${
            over ? 'border-brand-500 bg-brand-500/10' : 'border-slate-300'
          } ${invalid ? 'border-red-500' : ''}`}
        >
          <input
            ref={(el) => {
              input.current = el;
              inputRef(el);
            }}
            id={inputId}
            type="file"
            className="sr-only"
            aria-label={field.label}
            accept={mimes.join(',')}
            multiple={field.maxFiles > 1}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            aria-required={field.required}
            onChange={(e) => {
              void add([...(e.target.files ?? [])]);
              e.target.value = '';
            }}
          />
          <button type="button" className="font-medium text-brand-600 underline underline-offset-2" onClick={() => input.current?.click()}>
            Choose file{field.maxFiles > 1 ? 's' : ''}
          </button>
          <span className="text-slate-500">or drag {field.maxFiles > 1 ? 'them' : 'it'} here</span>
          <span className="text-xs text-slate-400">
            {field.accept.map((k) => KIND_LABEL[k]).join(' or ')} · up to {field.maxFiles} file{field.maxFiles > 1 ? 's' : ''} · {field.maxSizeMb} MB each
          </span>
        </div>
      )}
      {(files.length > 0 || busy > 0) && (
        <ul className="space-y-1.5">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-surface px-3 py-2 text-sm">
              {previews.has(f.id) ? (
                <img src={previews.get(f.id)} alt="" className="size-9 shrink-0 rounded object-cover" />
              ) : (
                <span className="grid size-9 shrink-0 place-items-center rounded bg-slate-100 text-[10px] font-semibold text-slate-500">
                  {f.name.split('.').pop()?.toUpperCase().slice(0, 4) || 'FILE'}
                </span>
              )}
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <button type="button" className="text-slate-400 hover:text-red-600" aria-label={`Remove ${f.name}`} onClick={() => remove(f.id)}>
                ✕
              </button>
            </li>
          ))}
          {busy > 0 && (
            <li className="flex items-center gap-2 px-3 py-2 text-sm text-slate-500">
              <Spinner /> Uploading…
            </li>
          )}
        </ul>
      )}
      {error && (
        <p className="text-xs text-red-600" role="status">
          {error}
        </p>
      )}
    </div>
  );
}
