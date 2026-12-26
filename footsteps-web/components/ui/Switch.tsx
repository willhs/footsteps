/** One labelled switch, the whole row its target. */
export default function Switch({
  on,
  label,
  hint,
  note,
  onChange,
}: {
  on: boolean;
  label: string;
  hint: string;
  note?: string;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      title={hint}
      onClick={onChange}
      className="ov-switch"
    >
      <span>
        {label}
        {note && <span className="text-[var(--ov-text-4)]"> · {note}</span>}
      </span>
      <span aria-hidden="true" className="ov-switch-track" />
    </button>
  );
}
