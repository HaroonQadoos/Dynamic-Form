import { isRichText, type Field, type FileAnswer } from '@dynamic-form/shared';
import DOMPurify from 'dompurify';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { fetchObjectUrl } from '../api/client';
import { useSubmission } from '../api/admin';
import { ErrorNotice, Loading } from '../components/ui/Status';
import { formatAnswer } from '../features/responses/format-answer';

/** Rich-text answer; uploaded images are fetched with the doctor's token (they have no public URL). */
const RichAnswer = ({ html }: { html: string }) => {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const urls: string[] = [];
    let live = true;
    box.current?.querySelectorAll<HTMLImageElement>('img[data-upload]').forEach((img) => {
      img.alt = 'Loading image…';
      fetchObjectUrl(`/admin/uploads/${img.dataset.upload}`)
        .then((url) => (live ? (urls.push(url), (img.src = url)) : URL.revokeObjectURL(url)))
        .catch(() => (img.alt = 'Image not available'));
    });
    return () => {
      live = false;
      urls.forEach(URL.revokeObjectURL);
    };
  }, [html]);
  return (
    <div
      ref={box}
      className="rich-answer break-words"
      dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html, { ADD_ATTR: ['target'], ALLOWED_URI_REGEXP: /^(?:https?|mailto):/i }) }}
    />
  );
};

/** One uploaded file: thumbnail for images, open + download for everything; loaded with the doctor's token. */
const UploadedFile = ({ file }: { file: FileAnswer }) => {
  const [blob, setBlob] = useState<{ url: string; image: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let url: string | null = null;
    let live = true;
    fetchObjectUrl(`/admin/uploads/${file.id}`)
      .then(async (u) => {
        const type = (await fetch(u).then((r) => r.blob())).type;
        if (live) ((url = u), setBlob({ url: u, image: type.startsWith('image/') }));
        else URL.revokeObjectURL(u);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file.id]);
  return (
    <li className="flex items-center gap-3 rounded-lg border border-slate-200 bg-surface p-2 text-sm">
      {blob?.image ? (
        <a href={blob.url} target="_blank" rel="noreferrer">
          <img src={blob.url} alt={file.name} className="size-14 shrink-0 rounded object-cover" />
        </a>
      ) : (
        <span className="grid size-14 shrink-0 place-items-center rounded bg-slate-100 text-xs font-semibold text-slate-500">
          {file.name.split('.').pop()?.toUpperCase().slice(0, 4) || 'FILE'}
        </span>
      )}
      <span className="min-w-0 flex-1 truncate">{file.name}</span>
      {failed ? (
        <span className="text-xs text-slate-400">Not available</span>
      ) : blob ? (
        <span className="flex shrink-0 gap-3 text-xs">
          <a className="text-brand-600 underline" href={blob.url} target="_blank" rel="noreferrer">
            Open
          </a>
          <a className="text-brand-600 underline" href={blob.url} download={file.name}>
            Download
          </a>
        </span>
      ) : (
        <span className="text-xs text-slate-400">Loading…</span>
      )}
    </li>
  );
};

const Answer = ({ field, value }: { field: Field; value: unknown }) => {
  if (value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)) {
    return <p className="text-sm text-slate-400 italic">No answer</p>;
  }
  if (field.type === 'file_upload' && Array.isArray(value)) {
    return (
      <ul className="space-y-1.5">
        {(value as FileAnswer[]).map((f) => (
          <UploadedFile key={f.id} file={f} />
        ))}
      </ul>
    );
  }
  if (field.type === 'rating') {
    return (
      <p className="text-lg text-amber-400" aria-label={`${value} of ${field.max}`}>
        {'★'.repeat(Number(value))}
        <span className="text-slate-300">{'★'.repeat(field.max - Number(value))}</span>
        <span className="ml-2 text-sm text-slate-600">
          {String(value)} / {field.max}
        </span>
      </p>
    );
  }
  if (field.type === 'checkboxes' && Array.isArray(value)) {
    return (
      <ul className="flex flex-wrap gap-1.5">
        {value.map((v) => (
          <li key={String(v)} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-sm">
            {formatAnswer(field, v)}
          </li>
        ))}
      </ul>
    );
  }
  if ((field.type === 'mc_grid' || field.type === 'checkbox_grid') && typeof value === 'object') {
    const cells = value as Record<string, string | string[]>;
    const col = (id: string) => field.columns.find((c) => c.id === id)?.label ?? id;
    return (
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {field.rows.map((r) => (
          <div key={r.id} className="contents">
            <dt className="text-slate-500">{r.label}</dt>
            <dd>{cells[r.id] ? [cells[r.id]!].flat().map(col).join(', ') : <span className="text-slate-400">—</span>}</dd>
          </div>
        ))}
      </dl>
    );
  }
  if (typeof value === 'string' && isRichText(value)) {
    return <RichAnswer html={value} />;
  }
  return <p className="whitespace-pre-line break-words">{formatAnswer(field, value)}</p>;
};

/** One response, shown as the filled-in form the patient sent. */
export function ResponseDetailPage() {
  const { id = '', sid = '' } = useParams();
  const res = useSubmission(id, sid);

  if (res.isPending) return <Loading />;
  if (res.error) return <ErrorNotice error={res.error} />;
  const { submission: s, title, fields, sections } = res.data;
  const sorted = [...fields].sort((a, b) => a.order - b.order);
  const groups = sections.length
    ? sections.map((sec) => ({ sec, fields: sorted.filter((f) => f.sectionId === sec.id) })).filter((g) => g.fields.length)
    : [{ sec: undefined, fields: sorted }];

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-10">
      <Link to={`/admin/forms/${id}/responses`} className="text-sm text-slate-500 hover:text-slate-800">
        ← All responses
      </Link>
      <article className="space-y-8 rounded-3xl border border-slate-200/70 bg-surface px-5 py-8 sm:px-10 sm:py-12">
        <header className="space-y-4 text-center">
          <h1 className="font-serif text-3xl tracking-tight sm:text-4xl">{title}</h1>
          <dl className="flex flex-wrap justify-center gap-x-8 gap-y-2 text-sm">
            {[
              ['Patient', s.patient ?? 'Anonymous'],
              ['Submitted', new Date(s.submittedAt).toLocaleString()],
              ['Version', `v${s.formVersion}`],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="eyebrow">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </header>
        {groups.map((g, gi) => (
          <section key={g.sec?.id ?? gi} className="space-y-3">
            {g.sec && (
              <h2 className="flex items-center gap-3 text-sm font-medium">
                <span className="flex size-8 items-center justify-center rounded-full border border-brand-500/40 bg-brand-50 text-xs font-semibold text-brand-600">
                  {gi + 1}
                </span>
                {g.sec.title || 'Untitled'}
              </h2>
            )}
            <div className="space-y-5 rounded-2xl bg-slate-50 p-5 sm:p-6">
              {g.fields.map((f) => (
                <div key={f.id}>
                  <p className="mb-2 text-sm font-semibold">{f.label}</p>
                  <div className="rounded-[0.625rem] border border-slate-200 bg-surface px-3.5 py-2 text-sm">
                    <Answer field={f} value={s.answers[f.key]} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </article>
    </div>
  );
}
