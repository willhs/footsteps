'use client';

// Turning the features behind flags on and off, remembered in this browser (lib/flagChoices.ts). A `live` one changes at once; the
// rest read their flag once at load, so a change waits for `reload`, which keeps the view and year.
import { useEffect, useMemo, useState } from 'react';
import { openAddress, replaceAddress, withFlag, writeView, type SharedView } from '@/lib/address';
import { MENU_FLAGS, rememberChoice, type LiveFlagName, type MenuFlag } from '@/lib/flagChoices';
import { flags } from '@/lib/flags';

export type LiveFlags = {
  isOn: (name: LiveFlagName) => boolean;
  set: (name: LiveFlagName, on: boolean) => void;
};

export type FeatureChoices = {
  isOn: (flag: MenuFlag) => boolean;
  /** Chosen, but not on screen until the reload. */
  waits: (flag: MenuFlag) => boolean;
  choose: (flag: MenuFlag, on: boolean) => void;
  pending: boolean;
  reload: () => void;
};

const storage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const isLive = (flag: MenuFlag): flag is MenuFlag & { name: LiveFlagName } => Boolean(flag.live);

/** `view`: what is on screen, to keep across the reload. */
export default function useFeatureChoices(live: LiveFlags, view: () => SharedView): FeatureChoices {
  // On as loaded (from the address, where remembered choices were written at load) and as chosen since.
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const now = Object.fromEntries(MENU_FLAGS.map((f) => [f.name, flags().enabled(f.name)]));
    setLoaded(now);
    setChosen(now);
  }, []);

  const waits = (f: MenuFlag) => !f.live && chosen[f.name] !== loaded[f.name];
  const pending = useMemo(() => MENU_FLAGS.some((f) => !f.live && chosen[f.name] !== loaded[f.name]), [chosen, loaded]);
  return {
    isOn: (f) => (isLive(f) ? live.isOn(f.name) : Boolean(chosen[f.name])),
    waits,
    choose: (f, on) => {
      rememberChoice(storage(), f, on);
      if (isLive(f)) {
        live.set(f.name, on);
        replaceAddress((url) => withFlag(url, f, on));
      } else setChosen((c) => ({ ...c, [f.name]: on }));
    },
    pending,
    reload: () => {
      const now = view();
      // Both entries say the view, so Back returns to it as it looked before the reload.
      replaceAddress((url) => writeView(url, now));
      openAddress((url) => {
        for (const f of MENU_FLAGS) if (!f.live) withFlag(url, f, Boolean(chosen[f.name]));
        return writeView(url, now);
      });
    },
  };
}
