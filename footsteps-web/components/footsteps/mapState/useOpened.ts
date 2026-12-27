// What the visitor has open: the spot, group or person clicked, and whose day is being followed.
import { useEffect, useState } from 'react';
import type { Layer } from '@deck.gl/core';
import type { Person } from '../layers/peopleGen';
import type { Selection } from '../selection';
import type { Page } from './usePage';

export default function useOpened({ panel, setPanel }: Page) {
  const [selection, setSelection] = useState<Selection | null>(null);
  // Escape puts away the last thing opened: a panel of the controls, else the card.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (panel) setPanel(null);
      else setSelection(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel, setPanel]);
  // The follow-a-day trial (overlays/FollowDay.tsx) says whom it follows and what it draws.
  const [followed, setFollowed] = useState<Person | null>(null);
  const [followLayers, setFollowLayers] = useState<Layer[]>([]);
  return { selection, setSelection, followed, setFollowed, followLayers, setFollowLayers };
}

export type Opened = ReturnType<typeof useOpened>;
