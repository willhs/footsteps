// `[&:hover]`, not `hover:`: the latter does nothing on a touch screen.
const ROW =
  'group flex w-full min-h-[32px] items-center justify-between gap-[12px] text-left text-[13px] leading-[1.3] text-[var(--ov-text-2)] ' +
  '[&:hover]:text-[var(--ov-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ov-data)] ' +
  'pointer-coarse:min-h-[var(--ov-tap)] pointer-coarse:min-w-[var(--ov-tap)]';

const TRACK =
  'relative h-[18px] w-[32px] shrink-0 rounded-[var(--ov-radius-pill)] bg-[rgba(255,255,255,0.16)] [transition:background-color_var(--ov-transition)] ' +
  "after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:h-[14px] after:w-[14px] after:rounded-[var(--ov-radius-pill)] " +
  'after:bg-[var(--ov-text)] after:[transition:transform_var(--ov-transition)] motion-reduce:after:[transition:none] ' +
  'group-aria-checked:bg-[var(--ov-amber)] group-aria-checked:after:[transform:translateX(14px)] group-aria-checked:after:bg-[var(--ov-ink)]';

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
      className={ROW}
    >
      <span>
        {label}
        {note && <span className="text-[var(--ov-text-4)]"> · {note}</span>}
      </span>
      <span aria-hidden="true" className={TRACK} />
    </button>
  );
}
