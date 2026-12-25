import { OTHER_HUMANS_RGB } from '../hooks/useOtherHumansLayer';

/** The map's only key, there while purple marks are on screen: which other kinds of human they are. */
export default function OtherHumansKey({ names }: { names: string[] }) {
  return (
    <p
      className="ov-panel ov-note flex shrink-0 items-center gap-2 self-start !px-3 !py-1.5 text-[var(--ov-text-2)]"
      title="Another kind of human. Sparks are guessed bands, ringed dots are dated sites: point at one for the find and its source."
      data-testid="other-humans-key"
    >
      <span
        aria-hidden="true"
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ background: `rgb(${OTHER_HUMANS_RGB.join(',')})` }}
      />
      {names.join(', ')}
    </p>
  );
}
