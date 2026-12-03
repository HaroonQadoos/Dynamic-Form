import { IMAGE_MIME_TYPES, MAX_IMAGE_BYTES, MAX_IMAGES_PER_ANSWER } from '@dynamic-form/shared';
import Quill, { type Range } from 'quill';
import 'quill/dist/quill.snow.css';
import { useContext, useEffect, useRef, useState, type RefCallback } from 'react';
import { UploadContext } from './upload-context';

interface Props {
  value: string;
  onChange: (html: string) => void;
  onBlur: () => void;
  inputRef: RefCallback<HTMLElement>;
  inputId: string;
  describedBy?: string;
  invalid: boolean;
  required: boolean;
  placeholder?: string;
  maxLength: number;
  /** Short answer: one line, Enter does nothing, smaller toolbar. */
  singleLine?: boolean;
  /** Paragraph: image button, paste and drop upload images (for question `fieldKey`). */
  allowImages?: boolean;
  fieldKey?: string;
}

/** Upload id → local preview URL. Images in the answer carry only the id; the server drops src. */
const previews = new Map<string, string>();

// Images are stored as <img data-upload="id">; the preview comes from the file the patient picked.
const BaseImage = Quill.import('formats/image') as unknown as { new (...a: never[]): object; create(v: string): HTMLElement };
class UploadImage extends BaseImage {
  static override create(id: string) {
    const node = super.create('') as HTMLImageElement;
    node.dataset.upload = id;
    node.src = previews.get(id) ?? '';
    node.alt = '';
    return node;
  }
  static value(node: HTMLElement) {
    return node.dataset.upload ?? '';
  }
}
Quill.register('formats/image', UploadImage, true);
const Delta = Quill.import('delta') as unknown as new () => object;

const FULL = [['bold', 'italic', 'underline', 'strike'], [{ list: 'ordered' }, { list: 'bullet' }], ['link'], ['clean']];
const SMALL = [['bold', 'italic', 'underline'], ['link'], ['clean']];

/** Clean HTML out of the editor; '' when there's no text and no image. */
const htmlOf = (q: Quill) => (q.getText().trim() || q.root.querySelector('img') ? q.getSemanticHTML().replace(/&nbsp;/g, ' ') : '');

/** Quill rich-text box. Emits HTML; the server keeps only basic formatting (and uploaded images when allowed). */
export function RichTextEditor(props: Props) {
  const { value, inputRef, inputId, describedBy, invalid, required, placeholder, maxLength, singleLine, allowImages, fieldKey } = props;
  const host = useRef<HTMLDivElement>(null);
  const quill = useRef<Quill | null>(null);
  const emitted = useRef(value);
  const upload = useContext(UploadContext);
  const cb = useRef({ onChange: props.onChange, onBlur: props.onBlur, upload });
  cb.current = { onChange: props.onChange, onBlur: props.onBlur, upload };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = host.current!;
    const emit = () => {
      emitted.current = htmlOf(q);
      cb.current.onChange(emitted.current);
    };

    const addImages = async (range: Range | null, files: File[]) => {
      setError(null);
      const images = files.filter((f) => (IMAGE_MIME_TYPES as readonly string[]).includes(f.type));
      if (!images.length) return setError('Only PNG, JPEG, WebP or GIF images');
      if (images.some((f) => f.size > MAX_IMAGE_BYTES)) return setError('Each image must be 5 MB or smaller');
      if (q.root.querySelectorAll('img').length + images.length > MAX_IMAGES_PER_ANSWER) return setError(`Add at most ${MAX_IMAGES_PER_ANSWER} images`);
      let at = range?.index ?? q.getLength() - 1;
      setBusy(true);
      try {
        for (const file of images) {
          const id = await cb.current.upload(file, fieldKey ?? '');
          previews.set(id, URL.createObjectURL(file));
          q.insertEmbed(at++, 'image', id, 'silent');
        }
        q.setSelection(at, 0, 'silent');
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Upload failed');
      } finally {
        setBusy(false);
        emit();
      }
    };

    const pickImages = () => {
      const input = Object.assign(document.createElement('input'), { type: 'file', accept: IMAGE_MIME_TYPES.join(','), multiple: true });
      input.onchange = () => void addImages(q.getSelection(true), [...(input.files ?? [])]);
      input.click();
    };

    const q = new Quill(el.appendChild(document.createElement('div')), {
      theme: 'snow',
      bounds: el,
      placeholder,
      formats: singleLine
        ? ['bold', 'italic', 'underline', 'link', ...(allowImages ? ['image'] : [])]
        : ['bold', 'italic', 'underline', 'strike', 'list', 'link', ...(allowImages ? ['image'] : [])],
      modules: {
        toolbar: {
          container: singleLine
            ? allowImages
              ? [SMALL[0], ['link', 'image'], ['clean']]
              : SMALL
            : allowImages
              ? [...FULL.slice(0, 2), ['link', 'image'], ['clean']]
              : FULL,
          handlers: allowImages ? { image: pickImages } : {},
        },
        uploader: { mimetypes: allowImages ? [...IMAGE_MIME_TYPES] : [], handler: (range: Range, files: File[]) => void addImages(range, files) },
        keyboard: singleLine ? { bindings: { enter: { key: 'Enter', handler: () => false } } } : undefined,
      },
    });
    // Pasted <img> from elsewhere is dropped; only images uploaded in this session survive.
    q.clipboard.addMatcher('IMG', (node, delta) => (previews.has((node as HTMLElement).dataset.upload ?? '') ? delta : (new Delta() as typeof delta)));
    if (value) q.clipboard.dangerouslyPasteHTML(value, 'silent');
    q.on('text-change', (_d, _o, source) => {
      if (source !== 'user') return;
      const len = q.getLength() - 1; // Quill always ends with '\n'
      if (singleLine && q.getText().slice(0, -1).includes('\n')) {
        // pasted line breaks → spaces
        q.setText(q.getText().slice(0, -1).replace(/\n+/g, ' '), 'silent');
        q.setSelection(q.getLength(), 0, 'silent');
      }
      if (len > maxLength) q.deleteText(maxLength, len - maxLength, 'silent');
      emit();
    });
    q.root.addEventListener('blur', () => cb.current.onBlur());
    Object.assign(q.root, { id: inputId });
    q.root.setAttribute('role', 'textbox');
    q.root.setAttribute('aria-multiline', String(!singleLine));
    quill.current = q;
    inputRef({ focus: () => q.focus() } as unknown as HTMLElement);
    return () => {
      quill.current = null;
      el.innerHTML = '';
    };
    // Built once; later prop changes are synced below (the field remounts when its settings change).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Outside value changes (autofill, reset) replace the content.
  useEffect(() => {
    const q = quill.current;
    if (!q || value === emitted.current) return;
    emitted.current = value;
    if (value) q.clipboard.dangerouslyPasteHTML(value, 'silent');
    else q.setText('', 'silent');
  }, [value]);

  useEffect(() => {
    const root = quill.current?.root;
    if (!root) return;
    root.setAttribute('aria-invalid', String(invalid));
    root.setAttribute('aria-required', String(required));
    if (describedBy) root.setAttribute('aria-describedby', describedBy);
    else root.removeAttribute('aria-describedby');
  }, [invalid, required, describedBy]);

  return (
    <>
      <div ref={host} className={`rich-text ${singleLine ? 'rich-text-line' : ''}`} aria-busy={busy} />
      {busy && <p className="mt-1 text-xs text-slate-500">Uploading image…</p>}
      {error && (
        <p className="mt-1 text-xs text-red-600" role="status">
          {error}
        </p>
      )}
    </>
  );
}
