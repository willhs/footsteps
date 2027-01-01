// Who a name belongs to. Apart from the name library itself (lib/nameBook.ts), so the map can key its labels on this without
// loading it.

/** `home` is the group's own spot (its unit mark), which zoom, pan, river siting and household layout never move; a person
 * is also their index in that group. */
export type Named = { kind: 'village'; home: [number, number] } | { kind: 'person'; home: [number, number]; member: number };

export const nameId = (who: Named) =>
  `${who.home[0].toFixed(5)},${who.home[1].toFixed(5)}${who.kind === 'person' ? `:${who.member}` : ''}`;

export const personNamed = ({ home, member }: { home: [number, number]; member: number }): Named => ({ kind: 'person', home, member });
