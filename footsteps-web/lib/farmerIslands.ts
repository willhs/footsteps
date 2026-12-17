// Islands whose first settlers brought farming: the rows of firstSettlement.json and missingIslands.ts flagged so. On their
// cells crops count as arrived and nobody is read as a forager, however thin the population (classifyCell, waysOfLife.ts).
// Way of life is how food was got, not how many there were: a few hundred people who land with tubers, pigs or hens and
// plant gardens are farmers, and so are the survivors of a collapse.
//
// Polynesians and their Lapita forebears carried their crops with them: only tropical taro cultivars "reached tropical
// Polynesia at 1000 BCE-1200 CE, where taro became the staple crop of most islands" (Prebble et al. 2019, PNAS 116:8824,
// doi:10.1073/pnas.1821732116); introduced aroids at a ~2,700 BP Lapita site in Vanuatu (Horrocks & Bedford 2005,
// Archaeol Oceania 40:67); yam, sweet potato, taro and gourd gardens at Te Niu, Rapa Nui (Horrocks & Wozniak 2008,
// J Archaeol Sci 35:126). Elsewhere the settlers are Norse, Canarian (from North Africa) and European farmers.
//
// The flag also stands in for the crop gate (lib/domesticatesGate.ts): the food table's boxes miss some of these islands
// (Rapa Nui at 109° W is outside eastern Polynesia's, so its gate opened only in 1500).
//
// Left out: New Zealand (crops failed in much of the South Island, where Māori foraged), the Antilles (foragers first),
// Madagascar (first settlers debated), the Marianas (early crops unproven), Svalbard, Galápagos, the Falklands, and the
// Bahamas (Lucayan farmers, but their box also holds northern Cuba: flag it once the box is split).
// The anthropology atlas behind the person cards applies the same rows (footstep-generator/world_corrections.py).
import { FIRST_SETTLEMENTS, markBoxes } from './firstSettlement';
import { MISSING_ISLANDS, islandCells } from './missingIslands';

const BOXES = FIRST_SETTLEMENTS.filter((s) => s.settled_by_farmers).map((s) => s.box);
const ISLANDS = MISSING_ISLANDS.filter((i) => i.settledByFarmers);

const cache = new Map<number, Uint8Array>();

/** 1 on the farmer-settled cells of a whole-world image `width` cells wide (row 0 north, column 0 at 180° W): a cell whose centre
 * is in a flagged box, edges included, or one of a flagged missing island's cells. */
export function farmerSettledCells(width: number): Uint8Array {
  let cells = cache.get(width);
  if (!cells) {
    cells = new Uint8Array(width * (width / 2));
    markBoxes(cells, BOXES, width, width / 2);
    for (const c of islandCellSet(width)) cells[c] = 1;
    cache.set(width, cells);
  }
  return cells;
}

const islandSets = new Map<number, Set<number>>();
function islandCellSet(width: number): Set<number> {
  let set = islandSets.get(width);
  if (!set) {
    set = new Set(ISLANDS.flatMap((island) => islandCells(island, width)));
    islandSets.set(width, set);
  }
  return set;
}

/** `farmerSettledCells(width)[cell] === 1`, for one cell without building the world's array (the hover card asks of one place). */
export function farmerSettledCell(cell: number, width: number): boolean {
  const deg = 360 / width;
  const row = Math.floor(cell / width);
  const lat = 90 - (row + 0.5) * deg; // the centre, as markBoxes reads it
  const lon = -180 + (cell - row * width + 0.5) * deg;
  return BOXES.some(([west, east, south, north]) => lon >= west && lon <= east && lat >= south && lat <= north) || islandCellSet(width).has(cell);
}
