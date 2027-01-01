// What the page knows this render, in named parts, for whatever is drawn or shown from it (mapLayers.ts, mapControls.tsx, mapOverlays.tsx).
//
// Each part is one hook in one file here, given only the parts it reads, so its arguments say what it depends on. To share a new piece of
// state, add a field to the part it belongs to. State that only one layer or control needs stays in that layer's or control's own file.
// Everything runs in the one component that draws the map (FootstepsViz.tsx): a part is a place, not another render.
import useSharedAddress from '../hooks/useSharedAddress';
import useCard, { type Card } from './useCard';
import useNotes, { type Notes } from './useNotes';
import useOpened, { type Opened } from './useOpened';
import usePage, { type Page } from './usePage';
import usePeople, { type People } from './usePeople';
import useScene, { type Scene } from './useScene';
import useView, { type View } from './useView';

export interface MapState {
  /** What the visitor and the address chose: moment, flags, open panel. */
  page: Page;
  /** Camera, sun, close-up and pointer. */
  view: View;
  /** The selection, and who is followed. */
  opened: Opened;
  /** Groups, people, other humans, firelight, names. */
  people: People;
  /** The ground, its light, wild herds. */
  scene: Scene;
  /** What the left column is about, and what a click does. */
  card: Card;
  /** Whose the counts are, and what is on screen that needs a word. */
  notes: Notes;
}

export default function useMapState(time: number): MapState {
  const page = usePage(time);
  const view = useView(page);
  useSharedAddress(page, view);
  const opened = useOpened(page);
  const people = usePeople(page, view, opened);
  const scene = useScene(page, view, people);
  const card = useCard(page, view, opened, people, scene);
  const notes = useNotes(page, view, people);
  return { page, view, opened, people, scene, card, notes };
}
