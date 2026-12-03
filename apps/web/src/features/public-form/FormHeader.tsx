export function FormHeader({ title, description }: { title: string; description?: string }) {
  return (
    <header className="space-y-1 text-center">
      <h1 className="font-serif text-xl tracking-tight">{title}</h1>
      {description && <p className="whitespace-pre-line text-xs text-slate-500">{description}</p>}
    </header>
  );
}
