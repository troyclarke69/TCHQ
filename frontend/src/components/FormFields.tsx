const FIELD = [
  "w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[var(--text-primary)]",
  "placeholder:text-[var(--text-muted)] outline-none transition",
  "focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-dim)]",
].join(" ");

function FieldLabel({ label }: { label: string }) {
  if (!label) return null;
  return (
    <span className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
      {label}
    </span>
  );
}

export function Input(props: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const { label, className, ...rest } = props;
  return (
    <label className="grid gap-2 text-sm">
      <FieldLabel label={label} />
      <input {...rest} className={[FIELD, className ?? ""].join(" ")} />
    </label>
  );
}

export function Textarea(
  props: { label: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>,
) {
  const { label, className, ...rest } = props;
  return (
    <label className="grid gap-2 text-sm">
      <FieldLabel label={label} />
      <textarea {...rest} className={[FIELD, "min-h-[140px] resize-y", className ?? ""].join(" ")} />
    </label>
  );
}

export function Checkbox(props: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const { label, className, ...rest } = props;
  return (
    <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
      <input
        type="checkbox"
        {...rest}
        className={[
          "h-4 w-4 rounded border-[var(--border)] bg-[var(--surface)] accent-[var(--accent)]",
          className ?? "",
        ].join(" ")}
      />
      {label}
    </label>
  );
}
