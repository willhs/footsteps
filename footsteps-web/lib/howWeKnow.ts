// "How we know this" (docs/design/hud.md): what on the map is measured, modelled and imagined at one year, in a line or two each, with
// the longer notes under them. Everything the page once said in separate notes (the settlements note, "About the data", the ice, water,
// names and 3D lines) is said here. Pure: the panel (components/footsteps/overlays/HowWeKnow.tsx) only lays it out.
import { MODEL_NOTES_URL } from './constants';
import { provenance, TIERS, TIER_LABEL, type Source, type Tier } from './provenance';

/** What is on screen, beyond the year: each adds its own words and is left out when it is not drawn. */
export type OnScreen = {
  /** The settlement model's groups are what is drawn (not under `?mode=grid`, one dot per cell). */
  settlements: boolean;
  shelters: boolean;
  smoke: boolean;
  /** Imagined names are on the map. */
  names: boolean;
  /** Other kinds of human are on the map. */
  otherHumans: boolean;
  /** The close-up's 3D ground, with its imagined layers by name (lib/close3dNote.ts); null away from it. */
  closeUp: { imagined: string[]; title: string } | null;
  /** The 500 m colour pyramid is drawn. */
  terrainTiles: boolean;
  /** Dated models drawn at this view: ice sheets, past lakes and coasts, the adjusted spread. */
  dated: { id: string; label: string; title: string }[];
};

export type Claim = {
  tier: Tier;
  title: string;
  /** The short answer. */
  says: string;
  /** The long one, opened on request. */
  more: { text: string; link?: { text: string; href: string } }[];
};

/** "a, b and c" */
const list = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

/** Where the head counts come from, in the short answer of their tier. */
const PEOPLE: Record<Source, string> = {
  model: 'How many people and where: our own model, from plants, climate and when people arrived. No one has counted them.',
  adjusted: 'Where people were: HYDE’s counts, moved to where the climate then let them live.',
  hyde: 'How many people, in ~10 km squares (HYDE).',
  blend: 'How many people: a rough blend of HYDE (1900) and GHS-POP (1975).',
  ghs: 'How many people: census counts in ~10 km squares (GHS-POP).',
};

const RELIEF = {
  text: 'Relief: Mapzen / AWS Terrain Tiles, modern elevation including the seabed.',
  link: { text: 'Its sources', href: 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md' },
};

export function howWeKnow({ year, adjusted, on }: { year: number; adjusted: boolean; on: OnScreen }): Claim[] {
  const people = provenance(year, { adjusted });
  const preHyde = people.source === 'model';
  const claims: Record<Tier, Pick<Claim, 'says' | 'more'>> = {
    measured: {
      says: `${people.tier === 'measured' ? `${PEOPLE[people.source]} ` : ''}Ground height, as it is today.`,
      more: [...(people.tier === 'measured' ? [{ text: `${people.counts} ${people.note}` }] : []), RELIEF],
    },
    modelled: {
      says: [
        people.tier === 'modelled' ? PEOPLE[people.source] : null,
        preHyde ? null : 'How they lived (HYDE land use).',
        'Climate, plants and coasts.',
      ].filter(Boolean).join(' '),
      more: [
        ...(people.tier === 'modelled'
          ? [{ text: people.counts, ...(preHyde && { link: { text: 'How the model was made', href: MODEL_NOTES_URL } }) }]
          : []),
        { text: people.wayOfLife },
        { text: 'Land, sea and ice: climate and ice models (Krapp et al. 2021, Beyer et al. 2020), coloured from NASA Blue Marble. The green Sahara is drawn from the literature.' },
        ...on.dated.map(({ label, title }) => ({ text: `${label}. ${title}` })),
        ...(on.settlements
          ? [
              { text: 'Sizes of bands, camps and villages: from societies on record, not known settlements. Cities are named, with estimated populations.' },
              { text: 'Regional groups: a few hundred people round a place; their edge is imagined.' },
              { text: 'Farm layouts (scattered, hamlets or villages): by a similar society on record.' },
            ]
          : []),
        ...(on.settlements && on.shelters
          ? [{ text: 'Dwellings: the type comes from the house codes of a similar society, or a dug type where one covers the place and era. The ethnographic present is not the past.' }]
          : []),
      ],
    },
    imagined: {
      says: `Where each group sits${on.names ? ', names' : ''}, faces and daily lives.${on.closeUp?.imagined.length ? ` Close in: ${list(on.closeUp.imagined)}.` : ''}`,
      more: [
        { text: 'A group’s spot: flat ground near fresh water or the coast, never in the sea. The rule is modelled, the spot imagined.' },
        ...(on.settlements ? [{ text: 'Households: about 4–5 people each, set round the group’s spot. In towns the streets, the market and the walking people are imagined, and a thinned crowd is drawn.' }] : []),
        ...(on.settlements && on.smoke ? [{ text: 'Smoke and firelight: one hearth per household; the smoke, the wind and the glow are imagined.' }] : []),
        ...(on.names ? [{ text: 'Names: made up from the sounds of a language of that place and time. Where a script is shown it was in use there then; the spelling is ours.' }] : []),
        ...(on.closeUp ? [{ text: on.closeUp.title }] : []),
        ...(on.terrainTiles ? [{ text: 'Fine ground texture: today’s ground (Blue Marble 500 m) recoloured to the era, not a map of then.' }] : []),
        ...(on.otherHumans
          ? [{ text: 'Other kinds of human: bands of about 15, their numbers and places guessed inside rough ranges drawn round known fossils and DNA. Ringed dots are dated sites; point at one for the find and its source.' }]
          : []),
      ],
    },
  };
  return TIERS.map((tier) => ({ tier, title: TIER_LABEL[tier], ...claims[tier] }));
}
