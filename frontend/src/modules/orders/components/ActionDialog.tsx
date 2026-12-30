import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

export type DialogField = { name: string; label: string; required?: boolean; multiline?: boolean };

/** Asks for the details an action needs, keeps itself open and shows the reason when the server refuses. */
export function ActionDialog({
  title,
  children,
  fields,
  confirm,
  danger,
  onConfirm,
  onClose,
}: {
  title: string;
  children?: ReactNode;
  fields: DialogField[];
  confirm: string;
  danger?: boolean;
  /** Resolves to an error message, or nothing when the action succeeded. */
  onConfirm: (values: Record<string, string>) => Promise<string | void>;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => dialog.current?.showModal(), []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const missing = fields.find((field) => field.required && !values[field.name]?.trim());
    if (missing) {
      setError(`Nhập ${missing.label.toLowerCase()}.`);
      return;
    }
    setBusy(true);
    const problem = await onConfirm(values);
    setBusy(false);
    if (problem) setError(problem);
    else onClose();
  };

  return (
    <dialog ref={dialog} className="od-dialog" aria-label={title} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <h2>{title}</h2>
        {children && <p>{children}</p>}
        {fields.map((field, i) => {
          const shared = {
            id: `order-${field.name}`,
            className: "input",
            autoFocus: i === 0,
            value: values[field.name] || "",
            onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [field.name]: e.target.value })),
          };
          return (
            <div key={field.name}>
              <label className="label" htmlFor={shared.id}>
                {field.label}
                {!field.required && " (nếu có)"}
              </label>
              {field.multiline ? (
                <textarea {...shared} rows={3} maxLength={500} />
              ) : (
                <input {...shared} maxLength={120} />
              )}
            </div>
          );
        })}
        {error && (
          <p className="od-alert" role="alert">
            {error}
          </p>
        )}
        <div className="od-buttons">
          <button type="button" className="btn-outline" onClick={onClose}>
            Đóng
          </button>
          <button type="submit" className={danger ? "btn-primary is-danger" : "btn-primary"} disabled={busy}>
            {busy ? "Đang xử lý…" : confirm}
          </button>
        </div>
      </form>
    </dialog>
  );
}
