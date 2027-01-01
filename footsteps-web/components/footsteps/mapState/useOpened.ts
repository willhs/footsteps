// What the visitor has open: the spot, group or person clicked, and whose day is being followed.
import { useState } from 'react';
import type { Layer } from '@deck.gl/core';
import type { Person } from '../layers/peopleGen';
import type { Selection } from '../selection';

export default function useOpened() {
  // Escape and the focus of what this opens: components/ui/Dismissable.tsx, beside the card (overlays/CardColumn.tsx).
  const [selection, setSelection] = useState<Selection | null>(null);
  // The follow-a-day trial (overlays/FollowDay.tsx) says whom it follows and what it draws.
  const [followed, setFollowed] = useState<Person | null>(null);
  const [followLayers, setFollowLayers] = useState<Layer[]>([]);
  return { selection, setSelection, followed, setFollowed, followLayers, setFollowLayers };
}

export type Opened = ReturnType<typeof useOpened>;
