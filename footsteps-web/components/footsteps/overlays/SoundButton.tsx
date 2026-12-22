// The Sound row of the map controls (`?sound=1`, hooks/useSoundscape.ts). A button, not a setting: browsers stay silent until a click.
import { Icon } from '@/components/ui/Icon';
import ControlRow from '@/components/ui/ControlRow';
import useSoundscape, { type Listening } from '../hooks/useSoundscape';

const NOTE = 'Imagined: made by the app, not recorded. What can be heard follows the biome, the hour, water and the people near the middle of the view.';

export default function SoundButton(listening: Listening) {
  const { on, toggle, words } = useSoundscape(listening);
  return (
    <>
      <ControlRow label="Sound">
        <button
          type="button"
          onClick={toggle}
          aria-pressed={on}
          aria-label={on ? 'Turn the sound off' : 'Turn the sound on'}
          title={NOTE}
          data-testid="sound-toggle"
          className="ov-icon-btn pointer-events-auto border border-[var(--ov-border)]"
        >
          <Icon name={on ? 'sound-on' : 'sound-off'} />
        </button>
      </ControlRow>
      {on && (
        <p className="ov-note max-w-[208px] text-right" title={NOTE} data-testid="sound-words">
          {words} · imagined
        </p>
      )}
    </>
  );
}
