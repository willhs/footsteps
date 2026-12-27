// The Sound button of the map controls (hooks/useSoundscape.ts), there once Sound is switched on under "What to draw" or by `?sound=1`.
// Browsers stay silent until a click: switching it on in the menu is one (`startNow`), an address is not.
import { useEffect, useRef } from 'react';
import { Icon } from '@/components/ui/Icon';
import useSoundscape, { type Listening } from '../hooks/useSoundscape';

const NOTE = 'Imagined: made by the app, not recorded. What can be heard follows the biome, the hour, water and the people near the middle of the view.';

export default function SoundButton({ startNow, ...listening }: Listening & { startNow: boolean }) {
  const { on, toggle, words } = useSoundscape(listening);
  const start = useRef(startNow ? toggle : null);
  useEffect(() => {
    start.current?.();
    start.current = null;
  }, []);
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? 'Turn the sound off' : 'Turn the sound on'}
      title={on ? `${words}. ${NOTE}` : NOTE}
      data-testid="sound-toggle"
      className="ov-rail-btn"
    >
      <Icon name={on ? 'sound-on' : 'sound-off'} />
    </button>
  );
}
