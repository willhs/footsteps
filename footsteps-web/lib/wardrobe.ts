// What the 3D person wears (`?avatar=3d`, docs/ops/avatar.md): IMAGINED from era, region, climate (latitude as a
// stand-in, as lib/footwear.ts does), way of life and sex, from the cited table below, with the anthropology atlas record
// for the place and era over it where the atlas has a real source. An illustration of the kind of clothing, not a record
// of what one person wore. Deterministic per person.
//
// An outfit is pieces by slot (top, bottom, over, head) in one material. Each piece is a mesh the build makes once
// (footstep-generator/avatar/build.mjs `PIECES`), so a dozen pieces dress every row; a new culture is a new row, not a
// new mesh.
//
// SOURCES (`SRC` below) and NUMBERS (`FIGURES`, `PAINT`, `SCORE`, and each row's `era`). Re-read on 2026-12-10 against
// OpenAlex, Crossref and PubMed records and, where the paper is open, its text (Collard 2016, Bouzouggar 2007, the
// Egtved and Iceman papers and the Tarkhan Dress gallery article were read through; the rest by title and abstract).
// "checked" means the work resolves by its DOI and what was read (the abstract, or the text where the note says so)
// states the claim the row rests on, including any figure in the cite. "unverified" means the source exists but the
// specific claim, or a number in it, was not found in what could be read (a paywall, or a book); the note says which.
// A number with no source at all is a modelling choice: it is named, marked unverified and says so in its basis.
// Colours in `palette` and the mesh choices are illustration, not claims, and are not sourced.
import type { AtlasRecord } from '@/components/footsteps/hooks/useAnthropology';
import type { WayWord } from './waysOfLife';

export type Top = 'none' | 'vest' | 'short' | 'long';
export type Bottom = 'none' | 'loin' | 'short' | 'knee' | 'long' | 'strings' | 'trousers';
export type Over = 'none' | 'cape' | 'cloak' | 'drape';
export type Head = 'none' | 'hood' | 'cap' | 'headcloth';
export const MATERIALS = ['fur', 'hide', 'bark', 'fibre', 'linen', 'wool', 'cotton', 'silk', 'felt'] as const;
export type Material = (typeof MATERIALS)[number];
/** How the hair is worn; the viewer maps each onto a hair mesh plus, for braids and topknots, a small extra shape. */
export type HairDo = 'loose' | 'tied' | 'braids' | 'cropped' | 'topknot' | 'covered';
export type Ornament = 'shell-beads' | 'beads' | 'headband' | 'pin' | 'torc' | 'earrings';

export type Outfit = {
  top: Top;
  bottom: Bottom;
  over: Over;
  head: Head;
  material: Material;
  /** The caption: what it is, in plain words. */
  label: string;
};

type Piece = Partial<Omit<Outfit, 'label' | 'material'>> & { material: Material; label: string; sex?: 'f' | 'm' };

export type Region =
  | 'arctic'
  | 'nile'
  | 'near-east'
  | 'mediterranean'
  | 'steppe'
  | 'europe'
  | 'south-asia'
  | 'east-asia'
  | 'mesoamerica'
  | 'andes'
  | 'americas'
  | 'africa'
  | 'oceania'
  | 'other';
export type Climate = 'cold' | 'mild' | 'hot';
/** How the person lives. 'town' is a town or city's people (UnitKind.Glow): they take a town row where the table has one
 * for the place and era, and otherwise the farmers' row there (`rowFor`). */
export type Way = WayWord;

export type Status = 'checked' | 'unverified';
export type Source = { cite: string; doi?: string; status: Status; note?: string };

export type WardrobeRow = {
  id: string;
  /** Years (negative BCE), from inclusive to exclusive. What they rest on is `era`. */
  from: number;
  to: number;
  /**
   * What `from` and `to` rest on. `checked` only when the bound that carries a claim (a first date) is read in one of
   * the row's checked sources; ends that are the table's, the app's or a conventional turning point are said so in the
   * basis and do not stop it being checked. Everything else is `unverified`, and the basis says whose guess it is.
   */
  era: { status: Status; basis: string };
  region?: Region[];
  climate?: Climate[];
  way?: Way[];
  /** Only for other kinds of human (Neanderthals and others). */
  otherHuman?: true;
  outfits: Piece[];
  hair?: { f?: HairDo[]; m?: HairDo[] };
  ornaments?: Ornament[];
  /** Chance of ochre paint on the face when the atlas says nothing. */
  paint?: number;
  /** Cloth colours for this row ([garment, garment…, trim]); otherwise the era's (lib/avatar.ts). */
  palette?: string[];
  sources: Source[];
};

// ---- sources -------------------------------------------------------------------------------------------------------
export const SRC = {
  toups: { cite: 'Toups et al. 2011, Mol. Biol. Evol. 28:29-32 (clothing lice diverged from head lice at least 83 ka and possibly as early as 170 ka: clothing use likely began with modern humans in Africa)', doi: '10.1093/molbev/msq234', status: 'checked', note: 'abstract read: "at least by 83,000 and possibly as early as 170,000 years ago"' },
  gilligan: { cite: 'Gilligan 2010, J. Archaeol. Method Theory 17:15-80 (a thermal model of prehistoric clothing; simple draped vs complex fitted clothing; fitted, sewn clothing with the Upper Palaeolithic in cold Eurasia)', doi: '10.1007/s10816-009-9076-x', status: 'unverified', note: 'found by DOI and title only: the paper is closed and no abstract could be retrieved (OpenAlex, Crossref, PubMed, Semantic Scholar). The draped-then-fitted claim is carried by Collard 2016 and Wales 2012, which were read and cite this work' },
  collard: { cite: 'Collard et al. 2016, J. Anthropol. Archaeol. 44:235-246 (fur-bearer bones in Neanderthal and modern-human strata: most consistent with Neanderthals in cape-like clothing only, modern humans in specialised fitted cold-weather clothing, with fur trim; oldest eyed bone needles in Eurasia 37-40 ka)', doi: '10.1016/j.jaa.2016.07.010', status: 'checked', note: 'author manuscript read (Aberdeen AURA): Abstract and Introduction, for the capes and the 37-40 ka needles' },
  wales: { cite: 'Wales 2012, J. Hum. Evol. 63:781-795 (Neanderthal clothing modelled from 245 recent hunter-gatherer groups: some covering up to 80% of the body in winter, probably non-tailored; Upper Palaeolithic modern humans in more sophisticated clothing)', doi: '10.1016/j.jhevol.2012.08.006', status: 'checked', note: 'abstract read (PubMed 23084621)' },
  henshilwood: { cite: 'Henshilwood et al. 2004, Science 304:404 (perforated Nassarius shell beads, Blombos Cave, Middle Stone Age)', doi: '10.1126/science.1095905', status: 'unverified', note: 'paper found; its ~75 ka date is not in the abstract that could be read. Bouzouggar 2007 (read) says the Blombos beads come from "slightly younger levels" than its 82 ka ones' },
  bouzouggar: { cite: 'Bouzouggar et al. 2007, PNAS 104:9964 (82,000-year-old shell beads, Morocco)', doi: '10.1073/pnas.0703877104', status: 'checked' },
  hoffmann: { cite: 'Hoffmann et al. 2018, Sci. Adv. 4:eaar5255 (Iberian Neanderthals: ochred and perforated marine shells and mineral pigments, 115-120 ka)', doi: '10.1126/sciadv.aar5255', status: 'checked', note: 'abstract read: "115,000 to 120,000 years old"' },
  sikora: { cite: 'Sikora et al. 2017, Science 358:659-662 (Sunghir, ~34 ka: genomes of four modern humans buried there)', doi: '10.1126/science.aao1807', status: 'checked', note: 'abstract read: Sunghir at ~34,000 years and four individuals. Only the date is taken from it; the beads are from Trinkaus & Buzhilova 2010' },
  sunghir: { cite: 'Trinkaus & Buzhilova 2010, Int. J. Osteoarchaeol., "The death and burial of Sunghir 1" (Sunghir 1, Mid Upper Palaeolithic: one of the most elaborate burials known, with red ochre, thousands of mammoth ivory beads and other body ornaments)', doi: '10.1002/oa.1227', status: 'checked', note: 'abstract read (OpenAlex, 2026-12-12): "red ochre, thousands of mammoth ivory beads, and other body ornaments"' },
  soffer: { cite: 'Soffer, Adovasio & Hyland 2000, Curr. Anthropol. 41:511-537 (Gravettian "Venus" figurines: headgear, body bandeaux and at least one type of skirt, of plant fibre)', doi: '10.1086/317381', status: 'checked', note: 'abstract read: headgear, bandeaux, "at least one type of skirt", plant fibres. That the skirt is a string skirt, and the ~25 ka date, are not in the abstract' },
  kvavadze: { cite: 'Kvavadze et al. 2009, Science 325:1359 (30,000-year-old wild flax fibres, spun, dyed and knotted, Dzudzuana Cave; layers 32-26 kyr BP)', doi: '10.1126/science.1175404', status: 'checked', note: 'abstract read: 32 to 26 kyr B.P. layers, "Spun, dyed, and knotted flax fibers are common"' },
  barYosef: { cite: 'Bar-Yosef Mayer 2008, Archaeofauna 17 (Dentalium shells "a hallmark of the Natufian Culture where they were used to decorate skulls (or heads)")', status: 'checked', note: 'abstract read (OpenAlex W162391078, 2026-12-12). Replaces Bar-Yosef 1998 Evol. Anthropol., whose burial section was never re-read' },
  natufianDates: { cite: 'Barzilai et al. 2017, Antiquity (radiocarbon dating of Natufian burials at Raqefet Cave: "The Natufian culture (c. 15-11.5 ka cal BP)")', doi: '10.15184/aqy.2017.136', status: 'checked', note: 'abstract read (OpenAlex, 2026-12-12)' },
  tarkhan: { cite: 'Stevenson & Dee 2016, Antiquity 90(349), project gallery pp. 1-5 (the Tarkhan Dress, a V-neck linen shirt with pleated sleeves, 3482-3102 BC at 95%: earliest extant complex woven, cut and fitted garment; flax textile fragments known from Egyptian Neolithic times)', doi: '10.15184/s2978855200900271', status: 'checked', note: 'full text read: the date on p. 2 (Fig. 2), flax from the Neolithic and the loom at c. 3600 BC on p. 3' },
  vogelsang: { cite: 'Vogelsang-Eastwood 1993, Pharaonic Egyptian Clothing (Brill): linen kilts, loincloths, sheath dresses, aprons', doi: '10.1163/9789004645202', status: 'unverified', note: 'book found; garments from a general reading of it' },
  otzi: { cite: "O'Sullivan et al. 2016, Sci. Rep. 6:31279 (the 5,300-year-old Iceman's clothes by mitochondrial DNA: coat of sheep and goat leather and fur, goat leggings, sheep loincloth, brown-bear hat, cattle shoelace)", doi: '10.1038/srep31279', status: 'checked', note: 'full text read (PMC4989873): Introduction and Results. The old "~3300 BC" is its 5,300 years rounded by us' },
  egtved: { cite: 'Frei et al. 2015, Sci. Rep. 5:10431 (the Egtved girl, circa 3,400 years old, Denmark: short corded skirt and short blouse, all her garments of wool)', doi: '10.1038/srep10431', status: 'checked', note: 'full text read (PMC4440039): costume paragraph of the Introduction; abstract for the age and the wool. The old "~1370 BC" and "short-sleeved" are not in it; the oak-coffin group is dated 1500-1100 BC there' },
  hallstatt: { cite: 'Grömer 2014, Textile Materials and Techniques in Central Europe in the 2nd and 1st Millennia BC (Textile Society of America Symposium): Hallstatt salt-mine textiles 1500-300 BC; sheep wool the most important fibre; "Twill, however becomes the main weave type in Hallstatt Period (800-400 BC)"; tablet-woven bands with triangles, swastikas and meanders, used as ribbons on clothes and as belts', status: 'checked', note: 'full text read (digitalcommons.unl.edu, 2026-12-12). It names no Iron Age garment cuts. Replaces Bichler et al. 2005 Hallstatt Textiles (book, not read)' },
  toga: { cite: 'Olson 2017, Masculinity and Dress in Roman Antiquity, ch. "Tunic and toga: clothing and rank", pp. 13-61 (the tunic and the toga from the skimpy Republican toga to the third century)', doi: '10.4324/9781315678887-2', status: 'checked', note: 'chapter abstract read' },
  radicke: { cite: "Radicke 2022, Roman Women's Dress (De Gruyter, open access), ch. B4 'stola/vestis longa', pp. 300-331: the stola 'was worn in everyday life only by a vanishingly small minority of Roman women', 'more of a festive garment and a symbol than everyday clothing', like the toga; a woman's outfit was a tunic with a palla (cloak) over it; the stola went out of use under Hadrian", doi: '10.1515/9783110711554-020', status: 'checked', note: 'chapter read (2026-12-12). Replaces Croom 2002 (general reading), and drops the stola from everyday dress' },
  beck: { cite: 'Beck et al. 2014, Quat. Int. 348:224-235 (trousers from Turfan, late 2nd millennium BC, likely tied to horseback riding and mobility)', doi: '10.1016/j.quaint.2014.04.056', status: 'checked', note: 'title read (the abstract is closed); the Tarkhan article repeats "late second-millennium BC trousers from eastern Central Asia". The old "~1200-900 BC" is not in either' },
  rudenko: { cite: 'Rudenko 1970, Frozen Tombs of Siberia: the Pazyryk Burials of Iron Age Horsemen (felt, fur and leather clothing, felt caps)', status: 'unverified', note: 'book found via its reviews (doi:10.2307/2798447); not read' },
  mehrgarh: { cite: 'Moulherat et al. 2002, J. Archaeol. Sci. 29:1393-1401 (first evidence of cotton, Neolithic Mehrgarh, Pakistan: mineralized fibres from a copper bead)', doi: '10.1006/jasc.2001.0779', status: 'checked', note: 'title read (the abstract is closed); the bead\'s date is not in it' },
  silk: { cite: 'Gong et al. 2016, PLoS ONE 11:e0168042 (biomolecular evidence of silk fibroin in 8,500-year-old tombs, Jiahu)', doi: '10.1371/journal.pone.0168042', status: 'checked', note: 'abstract read; it supports silk, not the cut of a robe' },
  han: { cite: 'Wang & Wang 2023, ICICA 2022 (Han tomb No. 1 at Mawangdui: of 15 fairly complete garments, 11 are shenyi, long robes cut in upper and lower parts and joined, with a curved front, overlapping collar and right lapel)', doi: '10.4108/eai.2-12-2022.2328022', status: 'checked', note: 'abstract read (OpenAlex, 2026-12-12). Wide sleeves and the topknot are not in it. Replaces a Chinese Museum 2019 article that was found but not read' },
  indigo: { cite: 'Splitstoser et al. 2016, Sci. Adv. 2:e1501623 (indigo-dyed 6,000-year-old cotton fabrics, Huaca Prieta; cultivated cotton in the Andes at least 7,800 years ago)', doi: '10.1126/sciadv.1501623', status: 'checked', note: 'abstract read' },
  murra: { cite: 'Murra 1962, Am. Anthropol. 64:710-728 (cloth and its functions in the Inca state)', doi: '10.1525/aa.1962.64.4.02a00020', status: 'checked', note: 'title read (no abstract); the unku tunic, acsu dress, mantles and tupu pins are from a general reading, not found in it' },
  anawalt: { cite: 'Anawalt 1981, Indian Clothing Before Cortés: Mesoamerican Costumes from the Codices (loincloth and cloak; huipil and wrap skirt)', status: 'unverified', note: 'book found via its reviews (doi:10.2307/3336053); not read' },
  inuit: { cite: 'Hill et al. 2020, Arctic 73:40-52 (caribou-skin clothing "has played a pivotal role for millennia"; authentic caribou-skin clothing sewn by Inuit seamstresses, a parka donned over the head with an integral hood, and pants, matched modern extreme-cold clothing)', doi: '10.14430/arctic69909', status: 'checked', note: 'abstract read (OpenAlex, 2026-12-12). Replaces a Copper and Caribou Inuit book that was found but not read' },
  barkcloth: { cite: 'Nur et al. 2025, Antiquity (barkcloth beaters of Sulawesi: beating bark into cloth "probably emerged in South China before spreading to Island Southeast Asia with the Austronesian cultural expansion (5000-3500 BP)")', doi: '10.15184/aqy.2025.56', status: 'checked', note: 'abstract read (OpenAlex, 2026-12-12). It covers South China and Island Southeast Asia only; barkcloth in Africa and Oceania beyond is a general reading. Replaces Hayashi Tang 2019 (chapter, not read)' },
  general: { cite: 'General ethnographic reading (not tied to one source)', status: 'unverified' },
} satisfies Record<string, Source>;

// ---- the numbers ---------------------------------------------------------------------------------------------------
/** A number the table rests on: what it means, its unit, and where it comes from (or that it is our choice). */
export type Figure = { value: number; unit: string; status: Status; basis: string; sources: Source[] };
const fig = (value: number, unit: string, status: Status, basis: string, ...sources: Source[]): Figure => ({ value, unit, status, basis, sources });

export const FIGURES = {
  tableFloor: fig(-200_000, 'year', 'unverified', "Floor of the table: older than the app's oldest year (100,000 BCE, lib/time.ts). A bound, not a dated claim."),
  tableCeiling: fig(3000, 'year', 'unverified', "Ceiling of the table: past the last year the app shows (2025 CE, lib/time.ts). A bound, not a claim."),
  clothingOldest: fig(
    -170_000,
    'year',
    'checked',
    'Clothing lice diverged from head lice at least 83 ka and possibly as early as 170 ka (Toups 2011, abstract). The draped rows start at the early end of that range, so every year the slider shows (from 100,000 BCE) has clothing; the 83 ka late end means the first 17,000 slider years are drawn from the possible, not the certain, range.',
    SRC.toups,
  ),
  fittedClothing: fig(
    -40_000,
    'year',
    'checked',
    'Fitted, sewn clothing for modern humans in cold Eurasia: the oldest eyed bone needles in Eurasia are 37-40 ka and go with modern humans (Collard 2016, Introduction); Upper Palaeolithic modern humans wore more sophisticated clothing than Neanderthals (Wales 2012, abstract). The boundary is the round 40 ka, the early end of the needles. Before it the table draws draped hides.',
    SRC.collard,
    SRC.wales,
  ),
  lateForagers: fig(-6000, 'year', 'unverified', 'Chosen split between early and late foragers in mild climates. No source read gives it.'),
  firstFarming: fig(
    -10_000,
    'year',
    'unverified',
    "Round figure for the start of farming and herding, the same as HYDE's first year (HYDE_MIN, lib/time.ts). Not a dated claim: the oldest dated woven garment read is 3482-3102 BC (Tarkhan).",
    SRC.tarkhan,
  ),
  woolFarmers: fig(
    -2000,
    'year',
    'unverified',
    "Chosen boundary after which farmers' clothes are drawn as wool. Wool garments are attested in Denmark by about 3,400 years ago (Egtved, Frei 2015, abstract); no source read dates the spread of wool elsewhere.",
    SRC.egtved,
  ),
  firstTowns: fig(
    -4000,
    'year',
    'unverified',
    "Chosen start of the town rows: a round figure for the first cities of the Uruk period, from a general reading. Town people before it, and wherever no town row matches, wear the farmers' row for the place.",
  ),
  lastHydeYear: fig(1900, 'year', 'unverified', "End of the rows that follow a region's history: the last HYDE year (lib/constants.ts). Later years take the generic farmer rows. A cap set by the app's data, not by a source."),
  coldLatitude: fig(
    50,
    'degrees latitude',
    'unverified',
    "Latitude as a stand-in for a cold climate, as lib/footwear.ts does (it uses 40). Wales 2012 predicts clothing coverage from the coldest month's mean temperature, wind and rainfall, not from latitude, and gives no latitude cutoff.",
    SRC.wales,
  ),
  glacialColdLatitude: fig(40, 'degrees latitude', 'unverified', 'Colder cutoff while the last glacial lasted: 40 N or S is cold before glacialEnd. A chosen number; it matches the 40 footwear.ts uses, not a source.'),
  glacialEnd: fig(-10_000, 'year', 'unverified', "Round figure for the end of the last glacial, the same as HYDE's first year (HYDE_MIN, lib/time.ts). A chosen number."),
  hotLatitude: fig(23, 'degrees latitude', 'unverified', "Rounded edge of the tropics (23.4 N and S). An astronomical definition, not a finding of the clothing literature; footwear.ts uses 15."),
  smallChildAge: fig(5, 'years', 'unverified', 'Children under this age in the warmth are drawn nearly bare. A chosen age from a general reading of ethnography; no source read gives it.'),
} satisfies Record<string, Figure>;

const paint = (chance: number): Figure =>
  fig(
    chance,
    'chance per person',
    'unverified',
    'A chosen frequency of ochre paint on the face. Ochred, perforated shells and pigments are attested (Hoffmann 2018, 115-120 ka; Bouzouggar 2007, beads covered in red ochre, ~82 ka: both abstracts read) but no source read gives the share of people painted.',
    SRC.hoffmann,
    SRC.bouzouggar,
  );
/** Chance of face paint where the atlas says nothing, by row. All chosen, none measured. */
export const PAINT = {
  otherHuman: paint(0.25),
  middlePalaeolithicWarm: paint(0.5),
  upperPalaeolithicMild: paint(0.2),
  upperPalaeolithicHot: paint(0.5),
  farmerHot: paint(0.15),
  tropicsBark: paint(0.3),
} satisfies Record<string, Figure>;

/** `rowFor` ranking weights: how much a more specific match beats a general one. Engine settings, not data about the past. */
export const SCORE = { otherHuman: 64, region: 16, climate: 4, way: 2, town: 8, townAsFarmer: 1 } as const;
// For a town person: a town row is worth `town` (a regional town row, 24, beats the region's climate rows, 20; a generic town
// row, 12, still yields to a region's own row for everyone, 16, as Rome's); a farmers' row only `townAsFarmer`.

// ---- the table -----------------------------------------------------------------------------------------------------
const P = (material: Material, label: string, s: Partial<Omit<Piece, 'material' | 'label'>> = {}): Piece => ({ material, label, ...s });
const ANY_YEAR = { from: FIGURES.tableFloor.value, to: FIGURES.tableCeiling.value };

export const WARDROBE: WardrobeRow[] = [
  // Other kinds of human: draped, not tailored.
  {
    id: 'other-human',
    ...ANY_YEAR,
    otherHuman: true,
    era: { status: 'unverified', basis: 'The table\'s own bounds (FIGURES.tableFloor, tableCeiling). Where and until when other humans are drawn is set in lib/otherHumans.ts, whose end dates are cited there.' },
    outfits: [P('hide', 'Hide cape, not fitted', { over: 'cape', bottom: 'loin' }), P('fur', 'Fur cape, not fitted', { over: 'cape', bottom: 'loin' })],
    hair: { f: ['loose'], m: ['loose'] },
    ornaments: ['shell-beads'],
    paint: PAINT.otherHuman.value,
    sources: [SRC.collard, SRC.wales, SRC.hoffmann],
  },
  // Before ~40 ka: clothing existed (lice) but simple: hides worn draped, little or none in the warmth.
  {
    id: 'mp-warm',
    from: FIGURES.clothingOldest.value,
    to: FIGURES.fittedClothing.value,
    climate: ['hot', 'mild'],
    era: { status: 'checked', basis: 'From the early end of the clothing-lice date (Toups 2011, abstract read) to the fitted-clothing boundary (Collard 2016, Wales 2012). Before 40 ka the hides are draped.' },
    outfits: [P('hide', 'Hide loin cover', { bottom: 'loin' }), P('hide', 'Hide skirt', { bottom: 'short' }), P('hide', 'Hide cape and loin cover', { over: 'cape', bottom: 'loin' })],
    hair: { f: ['loose', 'braids'], m: ['loose', 'cropped'] },
    ornaments: ['shell-beads'],
    paint: PAINT.middlePalaeolithicWarm.value,
    sources: [SRC.toups, SRC.gilligan, SRC.henshilwood, SRC.bouzouggar],
  },
  {
    id: 'mp-cold',
    from: FIGURES.clothingOldest.value,
    to: FIGURES.fittedClothing.value,
    climate: ['cold'],
    era: { status: 'checked', basis: 'As mp-warm. The fur cape for cold places is our inference from draped clothing and the cold (Collard: Neanderthal cape-like clothing); no source read dresses a modern human of this age in fur.' },
    outfits: [P('fur', 'Fur cape and hide wrap', { over: 'cloak', bottom: 'short' })],
    hair: { f: ['loose'], m: ['loose'] },
    sources: [SRC.gilligan, SRC.toups],
  },
  // Upper Palaeolithic: fitted, sewn clothing in the cold; string skirts and caps on the figurines.
  {
    id: 'up-cold',
    from: FIGURES.fittedClothing.value,
    to: FIGURES.tableCeiling.value,
    climate: ['cold'],
    way: ['forager'],
    era: { status: 'checked', basis: 'Starts at the fitted-clothing boundary (Collard 2016: oldest eyed needles in Eurasia 37-40 ka; Wales 2012). No end: the ceiling, since the sewn parka stays the cold forager\'s dress.' },
    outfits: [P('fur', 'Sewn fur parka, trousers and hood', { top: 'long', bottom: 'trousers', head: 'hood' }), P('fur', 'Sewn fur parka and trousers', { top: 'long', bottom: 'trousers' })],
    hair: { f: ['braids', 'loose'], m: ['loose', 'tied'] },
    ornaments: ['beads'],
    sources: [SRC.collard, SRC.wales, SRC.gilligan, SRC.sikora, SRC.sunghir],
  },
  {
    id: 'up-mild',
    from: FIGURES.fittedClothing.value,
    to: FIGURES.lateForagers.value,
    climate: ['mild'],
    way: ['forager'],
    era: { status: 'unverified', basis: 'Starts at the fitted-clothing boundary (Collard 2016, Wales 2012). Ends at FIGURES.lateForagers, a chosen split. Flax fibres in the cave layers run to 11 kyr BP (Kvavadze 2009, abstract), which does not date the string skirt.' },
    outfits: [
      P('hide', 'Sewn hide tunic and leggings', { top: 'short', bottom: 'trousers' }),
      P('hide', 'Hide tunic', { top: 'short', bottom: 'short' }),
      P('fibre', 'String skirt', { bottom: 'strings', sex: 'f' }),
      P('fur', 'Fur cloak over a hide skirt', { over: 'cloak', bottom: 'short' }),
    ],
    hair: { f: ['braids', 'covered', 'tied'], m: ['loose', 'tied'] },
    ornaments: ['beads', 'shell-beads'],
    paint: PAINT.upperPalaeolithicMild.value,
    sources: [SRC.collard, SRC.gilligan, SRC.soffer, SRC.kvavadze],
  },
  {
    id: 'up-hot',
    from: FIGURES.fittedClothing.value,
    to: FIGURES.tableCeiling.value,
    climate: ['hot'],
    way: ['forager'],
    era: { status: 'unverified', basis: 'Starts at the fitted-clothing boundary only to follow the row before it; no source read dates a change in hot-climate dress at 40 ka. The shell beads are older (Bouzouggar 2007, ~82 ka).' },
    outfits: [P('hide', 'Hide loin cover', { bottom: 'loin' }), P('fibre', 'Fibre string skirt', { bottom: 'strings' }), P('hide', 'Hide apron skirt', { bottom: 'short' })],
    hair: { f: ['loose', 'braids', 'cropped'], m: ['cropped', 'loose'] },
    ornaments: ['shell-beads'],
    paint: PAINT.upperPalaeolithicHot.value,
    sources: [SRC.general, SRC.bouzouggar],
  },
  {
    id: 'forager-mild-late',
    from: FIGURES.lateForagers.value,
    to: FIGURES.tableCeiling.value,
    climate: ['mild'],
    way: ['forager'],
    era: { status: 'unverified', basis: 'Starts at FIGURES.lateForagers, a chosen split from the early foragers; no end (the ceiling).' },
    outfits: [P('hide', 'Hide tunic and leggings', { top: 'short', bottom: 'trousers' }), P('hide', 'Hide tunic', { top: 'short', bottom: 'knee' }), P('fur', 'Fur robe over a hide skirt', { over: 'cloak', bottom: 'short' })],
    hair: { f: ['braids', 'loose'], m: ['loose', 'tied'] },
    ornaments: ['beads'],
    sources: [SRC.general],
  },
  // First farmers and herders, anywhere without a closer row: plant fibre and wool, then dyed wool.
  {
    id: 'neolithic',
    from: FIGURES.firstFarming.value,
    to: FIGURES.woolFarmers.value,
    way: ['farmer', 'herder'],
    era: { status: 'unverified', basis: 'FIGURES.firstFarming to FIGURES.woolFarmers: both chosen. The oldest dated woven garment read is 3482-3102 BC (Tarkhan 2016).' },
    outfits: [
      P('linen', 'Linen tunic', { top: 'short', bottom: 'knee', sex: 'm' }),
      P('wool', 'Wool tunic and cloak', { top: 'short', bottom: 'knee', over: 'cloak', sex: 'm' }),
      P('linen', 'Long linen dress', { top: 'short', bottom: 'long', sex: 'f' }),
      P('hide', 'Hide tunic', { top: 'short', bottom: 'knee' }),
    ],
    hair: { f: ['braids', 'tied', 'covered'], m: ['loose', 'tied', 'cropped'] },
    ornaments: ['beads'],
    sources: [SRC.kvavadze, SRC.tarkhan],
  },
  {
    id: 'farmer-later',
    from: FIGURES.woolFarmers.value,
    to: FIGURES.tableCeiling.value,
    way: ['farmer', 'herder'],
    era: { status: 'unverified', basis: 'From FIGURES.woolFarmers: chosen. Wool is attested in Denmark by about 3,400 years ago (Egtved), nowhere else read.' },
    outfits: [
      P('wool', 'Wool tunic', { top: 'short', bottom: 'knee', sex: 'm' }),
      P('wool', 'Wool tunic and cloak', { top: 'long', bottom: 'knee', over: 'cloak', sex: 'm' }),
      P('wool', 'Long wool dress', { top: 'long', bottom: 'long', sex: 'f' }),
      P('wool', 'Long dress and head cloth', { top: 'short', bottom: 'long', head: 'headcloth', sex: 'f' }),
    ],
    hair: { f: ['braids', 'tied', 'covered'], m: ['cropped', 'loose'] },
    ornaments: ['pin', 'beads'],
    sources: [SRC.general],
  },
  // Hot farmers without a closer row: little and light.
  {
    id: 'farmer-hot',
    from: FIGURES.firstFarming.value,
    to: FIGURES.tableCeiling.value,
    climate: ['hot'],
    way: ['farmer', 'herder'],
    era: { status: 'unverified', basis: 'From FIGURES.firstFarming: chosen. No source read dates hot-climate farmers\' dress.' },
    outfits: [P('fibre', 'Woven loincloth', { bottom: 'loin', sex: 'm' }), P('fibre', 'Wrap skirt', { bottom: 'knee' }), P('hide', 'Leather apron skirt', { bottom: 'short' })],
    hair: { f: ['cropped', 'braids', 'covered'], m: ['cropped'] },
    ornaments: ['beads'],
    paint: PAINT.farmerHot.value,
    sources: [SRC.general],
  },
  // Town and city people (`way: 'town'`), anywhere without a closer town row: cloth bought or traded, dyed, worn longer and
  // fuller than in the fields, with pins and jewellery. Garments and colours are illustration from a general reading.
  {
    id: 'town',
    from: FIGURES.firstTowns.value,
    to: FIGURES.tableCeiling.value,
    climate: ['mild', 'cold'],
    way: ['town'],
    era: { status: 'unverified', basis: 'From FIGURES.firstTowns: chosen. No source read dates town dress as distinct from farmers\'.' },
    outfits: [
      P('wool', 'Long dyed wool tunic and mantle', { top: 'long', bottom: 'knee', over: 'drape', sex: 'm' }),
      P('linen', 'Linen shirt under a long wool coat', { top: 'long', bottom: 'long', sex: 'm' }),
      P('wool', 'Long dyed dress and mantle', { top: 'long', bottom: 'long', over: 'drape', sex: 'f' }),
      P('linen', 'Long linen dress and head cloth', { top: 'short', bottom: 'long', head: 'headcloth', sex: 'f' }),
    ],
    palette: ['#3e4f6b', '#8f3b2b', '#b88a3e', '#e8e0cc', '#5a3d5c'],
    hair: { f: ['tied', 'covered', 'braids'], m: ['cropped', 'tied'] },
    ornaments: ['pin', 'earrings', 'beads'],
    sources: [SRC.general],
  },
  {
    id: 'town-hot',
    from: FIGURES.firstTowns.value,
    to: FIGURES.tableCeiling.value,
    climate: ['hot'],
    way: ['town'],
    era: { status: 'unverified', basis: 'From FIGURES.firstTowns: chosen. No source read dates hot-climate town dress.' },
    outfits: [
      P('cotton', 'Long cotton robe', { top: 'long', bottom: 'long', sex: 'm' }),
      P('cotton', 'Cotton wrap and shoulder cloth', { bottom: 'knee', over: 'drape', sex: 'm' }),
      P('cotton', 'Dyed cotton wrap dress and head cloth', { top: 'vest', bottom: 'long', head: 'headcloth', sex: 'f' }),
      P('cotton', 'Long dyed cotton wrap and shawl', { bottom: 'long', over: 'drape', sex: 'f' }),
    ],
    palette: ['#e8e0cc', '#3e4f6b', '#b88a3e', '#8f3b2b', '#2f5e57'],
    hair: { f: ['braids', 'covered', 'tied'], m: ['cropped', 'covered'] },
    ornaments: ['beads', 'earrings'],
    sources: [SRC.general],
  },
  // --- regions ---
  {
    id: 'arctic',
    ...ANY_YEAR,
    region: ['arctic'],
    era: { status: 'unverified', basis: 'The table\'s own bounds. It is the ethnographic present (Inuit caribou-skin clothing, Hill 2020, read) shown for every year; Hill says only "for millennia", so no start is dated. The row\'s label says so.' },
    outfits: [P('fur', 'Caribou-skin parka, trousers and hood', { top: 'long', bottom: 'trousers', head: 'hood' })],
    hair: { f: ['braids', 'tied'], m: ['loose'] },
    sources: [SRC.inuit, SRC.gilligan],
  },
  {
    id: 'natufian',
    from: -13_000,
    to: -9500,
    region: ['near-east'],
    era: { status: 'checked', basis: 'The Natufian, c. 15-11.5 ka cal BP (Barzilai 2017, abstract read) = about 13,050-9,550 BCE, rounded to 13,000-9,500 BCE.' },
    outfits: [P('hide', 'Hide skirt', { bottom: 'short' }), P('hide', 'Hide tunic', { top: 'short', bottom: 'short' }), P('hide', 'Hide cape and skirt', { over: 'cape', bottom: 'short' })],
    hair: { f: ['braids', 'loose'], m: ['loose', 'tied'] },
    ornaments: ['headband', 'shell-beads'],
    sources: [SRC.barYosef, SRC.natufianDates],
  },
  {
    id: 'nile',
    from: -5000,
    to: -30,
    region: ['nile'],
    way: ['farmer', 'herder', 'forager'],
    era: { status: 'unverified', basis: 'Start: flax textile fragments are known from Egyptian Neolithic times and weaving on horizontal looms is shown c. 3600 BC (Tarkhan 2016, p. 3, read: no date for the Neolithic fragments); -5000 is a round figure for the Neolithic. The oldest dated garment is 3482-3102 BC. End -30 is the Roman annexation, from a general reading.' },
    outfits: [
      P('linen', 'Linen kilt', { bottom: 'knee', sex: 'm' }),
      P('linen', 'Linen loincloth', { bottom: 'loin', sex: 'm' }),
      P('linen', 'Linen sheath dress', { top: 'vest', bottom: 'long', sex: 'f' }),
      P('linen', 'Linen dress with sleeves', { top: 'short', bottom: 'long', sex: 'f' }),
    ],
    palette: ['#ece4d0', '#e2d6b8', '#f1ece0', '#c9b48a'],
    hair: { f: ['loose', 'braids'], m: ['cropped'] },
    ornaments: ['beads'],
    sources: [SRC.tarkhan, SRC.vogelsang],
  },
  {
    id: 'near-east-farmers',
    from: -9500,
    to: -330,
    region: ['near-east'],
    way: ['farmer', 'herder'],
    era: { status: 'unverified', basis: 'Start follows the Natufian row (-9500); end -330 is Alexander\'s conquest, a general-reading turning point after which the table has no Near East row. No source read.' },
    outfits: [
      P('wool', 'Fringed wool tunic', { top: 'short', bottom: 'knee', sex: 'm' }),
      P('wool', 'Wool wrap over one shoulder', { top: 'short', bottom: 'long', over: 'drape' }),
      P('linen', 'Long linen dress', { top: 'short', bottom: 'long', sex: 'f' }),
    ],
    hair: { f: ['tied', 'covered', 'braids'], m: ['loose', 'tied'] },
    ornaments: ['beads', 'pin'],
    sources: [SRC.kvavadze, SRC.general],
  },
  {
    id: 'alps-copper',
    from: -3800,
    to: -2200,
    region: ['europe'],
    era: { status: 'unverified', basis: 'The Iceman is 5,300 years old (O\'Sullivan 2016, read), inside the window; its edges (3800-2200 BCE) are a general reading of the Alpine Copper Age.' },
    outfits: [P('hide', 'Hide coat, leggings and fur cap', { top: 'long', bottom: 'trousers', head: 'cap' }), P('hide', 'Hide coat and grass cloak', { top: 'long', bottom: 'knee', over: 'cape' })],
    hair: { f: ['braids', 'tied'], m: ['loose', 'tied'] },
    ornaments: ['beads'],
    sources: [SRC.otzi],
  },
  {
    id: 'bronze-europe',
    from: -2200,
    to: -800,
    region: ['europe', 'mediterranean'],
    era: { status: 'unverified', basis: 'The Egtved girl, circa 3,400 years old (Frei 2015, read), is inside the window; its edges (2200-800 BCE) are a general reading of the Bronze Age.' },
    outfits: [
      P('wool', 'Wool tunic and cloak', { top: 'short', bottom: 'knee', over: 'cloak', sex: 'm' }),
      P('wool', 'Wool tunic and cap', { top: 'short', bottom: 'knee', head: 'cap', sex: 'm' }),
      P('wool', 'Corded string skirt and short top', { top: 'short', bottom: 'strings', sex: 'f' }),
      P('wool', 'Long wool skirt and top', { top: 'short', bottom: 'long', sex: 'f' }),
    ],
    hair: { f: ['tied', 'loose', 'braids'], m: ['loose', 'cropped'] },
    ornaments: ['pin', 'beads'],
    sources: [SRC.egtved],
  },
  {
    id: 'iron-europe',
    from: -800,
    to: 500,
    region: ['europe'],
    era: { status: 'unverified', basis: 'Start -800 is the start of the Hallstatt Period, when twill becomes the main weave (Grömer 2014, read). End 500 CE is a general reading. Grömer names no garment cuts, so the tunics, trousers and cloaks are a general reading too.' },
    outfits: [
      P('wool', 'Wool tunic, trousers and cloak', { top: 'long', bottom: 'trousers', over: 'cloak', sex: 'm' }),
      P('wool', 'Wool tunic and trousers', { top: 'short', bottom: 'trousers', sex: 'm' }),
      P('wool', 'Long wool dress and cloak', { top: 'short', bottom: 'long', over: 'cloak', sex: 'f' }),
    ],
    hair: { f: ['braids', 'tied'], m: ['loose', 'cropped'] },
    ornaments: ['torc', 'pin'],
    sources: [SRC.hallstatt],
  },
  {
    id: 'rome',
    from: -300,
    to: 400,
    region: ['mediterranean'],
    era: { status: 'unverified', basis: 'A general reading: 300 BCE-400 CE. Olson 2017 (chapter abstract read) covers the toga from the Republic to the third century but states no bounds.' },
    outfits: [
      P('wool', 'Tunic and toga', { top: 'short', bottom: 'knee', over: 'drape', sex: 'm' }),
      P('wool', 'Belted wool tunic', { top: 'short', bottom: 'knee', sex: 'm' }),
      P('wool', 'Long tunic and palla', { top: 'short', bottom: 'long', over: 'drape', sex: 'f' }),
    ],
    palette: ['#e8e0cc', '#d8c7a2', '#c9b48a', '#8f3b2b'],
    hair: { f: ['tied'], m: ['cropped'] },
    ornaments: ['pin', 'earrings'],
    sources: [SRC.toga, SRC.radicke],
  },
  {
    id: 'europe-later',
    from: 500,
    to: FIGURES.lastHydeYear.value,
    region: ['europe', 'mediterranean'],
    era: { status: 'unverified', basis: 'From 500 CE, a general reading of the early Middle Ages; to FIGURES.lastHydeYear.' },
    outfits: [
      P('wool', 'Wool tunic and cloak', { top: 'long', bottom: 'knee', over: 'cloak', sex: 'm' }),
      P('wool', 'Wool tunic and hose', { top: 'long', bottom: 'trousers', sex: 'm' }),
      P('wool', 'Long wool dress and head cloth', { top: 'long', bottom: 'long', head: 'headcloth', sex: 'f' }),
      P('wool', 'Long dress and cape', { top: 'long', bottom: 'long', over: 'cape', sex: 'f' }),
    ],
    hair: { f: ['covered', 'tied', 'braids'], m: ['cropped'] },
    ornaments: ['pin'],
    sources: [SRC.general],
  },
  {
    id: 'steppe-early',
    from: -4000,
    to: -1200,
    region: ['steppe'],
    era: { status: 'unverified', basis: 'A general reading of the pre-riding steppe; its end meets steppe-riders\' start.' },
    outfits: [P('hide', 'Hide coat and leggings', { top: 'long', bottom: 'trousers' }), P('wool', 'Wool tunic and fur cloak', { top: 'short', bottom: 'knee', over: 'cloak' })],
    hair: { f: ['braids'], m: ['loose', 'tied'] },
    ornaments: ['beads'],
    sources: [SRC.general],
  },
  {
    id: 'steppe-riders',
    from: -1200,
    to: FIGURES.lastHydeYear.value,
    region: ['steppe'],
    era: { status: 'checked', basis: 'Starts at -1200: trousers from Turfan are late 2nd millennium BC (Beck 2014, title read; the Tarkhan article repeats it); -1200 as the edge of "late" is ours. Ends at FIGURES.lastHydeYear.' },
    outfits: [
      P('felt', 'Felt cap, coat and trousers', { top: 'long', bottom: 'trousers', head: 'cap' }),
      P('wool', 'Wool coat and trousers', { top: 'long', bottom: 'trousers' }),
      P('felt', 'Felt coat over trousers', { top: 'long', bottom: 'trousers', over: 'cape' }),
    ],
    palette: ['#8f3b2b', '#3a3230', '#c9b48a', '#b88a3e'],
    hair: { f: ['braids'], m: ['tied', 'braids'] },
    ornaments: ['torc', 'earrings'],
    sources: [SRC.beck, SRC.rudenko],
  },
  {
    id: 'south-asia',
    from: -5000,
    to: FIGURES.lastHydeYear.value,
    region: ['south-asia'],
    way: ['farmer', 'herder'],
    era: { status: 'unverified', basis: 'Start -5000 is a round figure for Neolithic Mehrgarh (Moulherat 2002, title read: the copper bead\'s date is not in it); ends at FIGURES.lastHydeYear.' },
    outfits: [
      P('cotton', 'Cotton wrap and shawl', { bottom: 'knee', over: 'drape', sex: 'm' }),
      P('cotton', 'Cotton loin wrap', { bottom: 'loin', sex: 'm' }),
      P('cotton', 'Long cotton wrap and shawl', { top: 'vest', bottom: 'long', over: 'drape', sex: 'f' }),
    ],
    palette: ['#ece4d0', '#e2d6b8', '#3e4f6b', '#b88a3e', '#8f3b2b'],
    hair: { f: ['braids', 'tied'], m: ['tied', 'topknot'] },
    ornaments: ['beads', 'earrings'],
    sources: [SRC.mehrgarh],
  },
  {
    id: 'east-asia',
    from: -2000,
    to: FIGURES.lastHydeYear.value,
    region: ['east-asia'],
    way: ['farmer', 'herder'],
    era: { status: 'unverified', basis: 'Start -2000 is chosen. Silk is attested at Jiahu 8,500 years ago (Gong 2016, abstract read), far earlier; the long wrapped robe is attested in a Han tomb (Mawangdui, Wang 2023, read), and the Han dynasty began later than -2000, so the robe is drawn earlier than any source read shows it.' },
    outfits: [
      P('silk', 'Long robe, collar crossed to the right', { top: 'long', bottom: 'long' }),
      P('linen', 'Hemp jacket and trousers', { top: 'long', bottom: 'trousers' }),
      P('linen', 'Hemp robe to the knee', { top: 'long', bottom: 'knee' }),
    ],
    palette: ['#3a3230', '#8f3b2b', '#c9b48a', '#3e4f6b', '#6b5a3a'],
    hair: { f: ['tied', 'topknot'], m: ['topknot'] },
    ornaments: ['pin'],
    sources: [SRC.silk, SRC.han],
  },
  {
    id: 'andes',
    from: -4000,
    to: 1600,
    region: ['andes'],
    era: { status: 'checked', basis: 'Start -4000 is the 6,000-year-old cotton fabrics at Huaca Prieta (Splitstoser 2016, abstract read; cultivated cotton at least 7,800 years ago). End 1600 is the Spanish conquest era, a general-reading turning point.' },
    outfits: [
      P('cotton', 'Unku tunic and mantle', { top: 'vest', bottom: 'knee', over: 'cape', sex: 'm' }),
      P('wool', 'Camelid-wool unku tunic', { top: 'vest', bottom: 'knee', sex: 'm' }),
      P('wool', 'Acsu wrap dress and lliclla shawl', { top: 'vest', bottom: 'long', over: 'cape', sex: 'f' }),
    ],
    palette: ['#8f3b2b', '#3e4f6b', '#c9b48a', '#b88a3e', '#2f2a26'],
    hair: { f: ['braids'], m: ['cropped', 'loose'] },
    ornaments: ['headband', 'pin'],
    sources: [SRC.indigo, SRC.murra],
  },
  {
    id: 'mesoamerica',
    from: -1500,
    to: 1600,
    region: ['mesoamerica'],
    era: { status: 'unverified', basis: 'Start -1500 and end 1600 are from a general reading (Anawalt 1981, not read).' },
    outfits: [
      P('cotton', 'Loincloth and cloak knotted at the shoulder', { bottom: 'loin', over: 'cape', sex: 'm' }),
      P('cotton', 'Cotton loincloth', { bottom: 'loin', sex: 'm' }),
      P('cotton', 'Huipil and wrap skirt', { top: 'vest', bottom: 'long', sex: 'f' }),
    ],
    palette: ['#ece4d0', '#e2d6b8', '#8f3b2b', '#3e4f6b'],
    hair: { f: ['braids', 'tied'], m: ['cropped', 'loose'] },
    ornaments: ['earrings', 'beads'],
    sources: [SRC.anawalt],
  },
  // Town people where the region's own row is the farmers': a town row for the same place, so they do not dress as the
  // fields do. Garments are the region's own, finer and dyed; illustration from a general reading unless a source says.
  {
    id: 'near-east-town',
    from: FIGURES.firstTowns.value,
    to: -330,
    region: ['near-east'],
    way: ['town'],
    era: { status: 'unverified', basis: 'From FIGURES.firstTowns (chosen) to -330, the end of the near-east-farmers row. No source read.' },
    outfits: [
      P('wool', 'Long fringed wool robe', { top: 'short', bottom: 'long', over: 'drape', sex: 'm' }),
      P('linen', 'Linen tunic and wool shawl', { top: 'short', bottom: 'knee', over: 'drape', sex: 'm' }),
      P('wool', 'Long dyed wool dress and veil', { top: 'short', bottom: 'long', head: 'headcloth', sex: 'f' }),
      P('linen', 'Long linen dress and fringed shawl', { top: 'short', bottom: 'long', over: 'drape', sex: 'f' }),
    ],
    palette: ['#8f3b2b', '#3e4f6b', '#c9b48a', '#e8e0cc', '#b88a3e'],
    hair: { f: ['tied', 'covered'], m: ['tied', 'loose'] },
    ornaments: ['pin', 'beads', 'earrings'],
    sources: [SRC.kvavadze, SRC.general],
  },
  {
    id: 'nile-town',
    from: FIGURES.firstTowns.value,
    to: -30,
    region: ['nile'],
    way: ['town'],
    era: { status: 'unverified', basis: 'From FIGURES.firstTowns (chosen) to -30, the end of the nile row. The Tarkhan shirt (3482-3102 BC, read) is a fitted linen garment from a cemetery near Memphis; that it is town dress is our reading.' },
    outfits: [
      P('linen', 'Pleated linen kilt and shirt', { top: 'short', bottom: 'knee', sex: 'm' }),
      P('linen', 'Long fine linen robe', { top: 'short', bottom: 'long', sex: 'm' }),
      P('linen', 'Pleated linen dress with sleeves', { top: 'short', bottom: 'long', sex: 'f' }),
      P('linen', 'Linen sheath dress and shawl', { top: 'vest', bottom: 'long', over: 'drape', sex: 'f' }),
    ],
    palette: ['#f1ece0', '#ece4d0', '#e2d6b8', '#3e6b8f'],
    hair: { f: ['braids', 'loose'], m: ['cropped'] },
    ornaments: ['beads', 'earrings', 'headband'],
    sources: [SRC.tarkhan, SRC.vogelsang],
  },
  {
    id: 'south-asia-town',
    from: FIGURES.firstTowns.value,
    to: FIGURES.lastHydeYear.value,
    region: ['south-asia'],
    way: ['town'],
    era: { status: 'unverified', basis: 'From FIGURES.firstTowns (chosen) to FIGURES.lastHydeYear, as the south-asia row. No source read dates town dress there.' },
    outfits: [
      P('cotton', 'Dyed cotton wrap, tunic and shawl', { top: 'short', bottom: 'long', over: 'drape', sex: 'm' }),
      P('cotton', 'Long cotton coat and wrap', { top: 'long', bottom: 'knee', sex: 'm' }),
      P('cotton', 'Long dyed wrap over a fitted bodice', { top: 'vest', bottom: 'long', over: 'drape', sex: 'f' }),
    ],
    palette: ['#8f3b2b', '#b88a3e', '#3e4f6b', '#2f5e57', '#ece4d0'],
    hair: { f: ['braids', 'tied', 'covered'], m: ['tied', 'topknot', 'covered'] },
    ornaments: ['beads', 'earrings', 'torc'],
    sources: [SRC.mehrgarh, SRC.general],
  },
  {
    id: 'east-asia-town',
    from: -2000,
    to: FIGURES.lastHydeYear.value,
    region: ['east-asia'],
    way: ['town'],
    era: { status: 'unverified', basis: 'As the east-asia row: start -2000 chosen. The long robe crossed to the right is attested in a Han tomb (Mawangdui, Wang 2023, read), later than -2000.' },
    outfits: [
      P('silk', 'Long silk robe, collar crossed to the right', { top: 'long', bottom: 'long' }),
      P('silk', 'Silk robe with a sash, over trousers', { top: 'long', bottom: 'trousers', sex: 'm' }),
      P('linen', 'Long hemp robe', { top: 'long', bottom: 'long' }),
    ],
    palette: ['#3e4f6b', '#8f3b2b', '#2f5e57', '#c9b48a', '#5a3d5c'],
    hair: { f: ['topknot', 'tied'], m: ['topknot'] },
    ornaments: ['pin', 'earrings'],
    sources: [SRC.han, SRC.silk],
  },
  {
    id: 'africa-town',
    from: FIGURES.firstTowns.value,
    to: FIGURES.lastHydeYear.value,
    region: ['africa'],
    way: ['town'],
    era: { status: 'unverified', basis: 'From FIGURES.firstTowns (chosen) to FIGURES.lastHydeYear, as the africa-farmers row. No source read dates town dress there.' },
    outfits: [
      P('cotton', 'Wide cotton robe', { top: 'long', bottom: 'long', sex: 'm' }),
      P('cotton', 'Woven cotton wrap and shoulder cloth', { bottom: 'knee', over: 'drape' }),
      P('cotton', 'Dyed cotton wrap dress and head cloth', { top: 'vest', bottom: 'long', head: 'headcloth', sex: 'f' }),
    ],
    palette: ['#3e4f6b', '#e8e0cc', '#b88a3e', '#8f3b2b', '#2f5e57'],
    hair: { f: ['braids', 'covered'], m: ['cropped', 'covered'] },
    ornaments: ['beads', 'earrings'],
    sources: [SRC.general],
  },
  {
    id: 'americas-town',
    from: FIGURES.firstTowns.value,
    to: FIGURES.lastHydeYear.value,
    region: ['americas'],
    way: ['town'],
    era: { status: 'unverified', basis: 'From FIGURES.firstTowns (chosen) to FIGURES.lastHydeYear, as the americas-farmers row. No source read dates town dress there.' },
    outfits: [
      P('cotton', 'Woven cotton tunic and mantle', { top: 'short', bottom: 'knee', over: 'cloak', sex: 'm' }),
      P('cotton', 'Painted cotton kilt and mantle', { bottom: 'knee', over: 'drape', sex: 'm' }),
      P('cotton', 'Long woven wrap dress', { top: 'vest', bottom: 'long', sex: 'f' }),
    ],
    palette: ['#8f3b2b', '#e8e0cc', '#2f5e57', '#b88a3e'],
    hair: { f: ['braids', 'tied'], m: ['tied', 'loose'] },
    ornaments: ['beads', 'shell-beads', 'earrings'],
    sources: [SRC.general],
  },
  {
    id: 'africa-farmers',
    from: -6000,
    to: FIGURES.lastHydeYear.value,
    region: ['africa'],
    way: ['farmer', 'herder'],
    era: { status: 'unverified', basis: 'Start -6000 and end FIGURES.lastHydeYear are chosen; no source read dates African farmers\' dress.' },
    outfits: [P('hide', 'Leather apron skirt and hide cloak', { bottom: 'short', over: 'cloak' }), P('hide', 'Leather apron skirt', { bottom: 'short' }), P('cotton', 'Cotton wrap', { bottom: 'knee', over: 'drape' })],
    hair: { f: ['cropped', 'braids', 'covered'], m: ['cropped'] },
    ornaments: ['beads'],
    sources: [SRC.general],
  },
  {
    id: 'americas-farmers',
    from: -4000,
    to: FIGURES.lastHydeYear.value,
    region: ['americas'],
    way: ['farmer', 'herder'],
    era: { status: 'unverified', basis: 'Start -4000 and end FIGURES.lastHydeYear are chosen; no source read dates the dress of farmers of the Americas outside the Andes and Mesoamerica.' },
    outfits: [P('fibre', 'Woven breechcloth and blanket', { bottom: 'loin', over: 'cape', sex: 'm' }), P('cotton', 'Cotton kilt', { bottom: 'knee', sex: 'm' }), P('cotton', 'Wrap dress', { top: 'vest', bottom: 'knee', sex: 'f' })],
    hair: { f: ['braids', 'tied'], m: ['loose', 'tied'] },
    ornaments: ['beads', 'shell-beads'],
    sources: [SRC.general],
  },
  {
    id: 'tropics-bark',
    from: FIGURES.firstFarming.value,
    to: FIGURES.lastHydeYear.value,
    region: ['oceania', 'africa', 'east-asia'],
    climate: ['hot'],
    era: { status: 'unverified', basis: 'From FIGURES.firstFarming, chosen. Barkcloth probably began in South China and spread to Island Southeast Asia 5000-3500 BP (Nur 2025, read), later than this start; no source read dates it in Africa or Oceania.' },
    outfits: [P('bark', 'Bark-cloth wrap', { bottom: 'knee' }), P('bark', 'Bark-cloth loincloth', { bottom: 'loin' }), P('fibre', 'Fibre skirt', { bottom: 'strings', sex: 'f' })],
    hair: { f: ['cropped', 'loose'], m: ['cropped', 'loose'] },
    ornaments: ['shell-beads'],
    paint: PAINT.tropicsBark.value,
    sources: [SRC.barkcloth],
  },
];

// ---- where and when ------------------------------------------------------------------------------------------------
type Box = [latMin: number, latMax: number, lonMin: number, lonMax: number];
/**
 * First match wins, so the small boxes come before the large ones. Rough culture areas drawn by hand from a general
 * reading, not borders and not from a source: unverified, like every box here.
 */
const REGIONS: [Region, Box[]][] = [
  ['arctic', [[62, 90, -180, 180]]],
  ['nile', [[22, 32, 29, 34]]],
  ['near-east', [[29, 41, 34, 60]]],
  ['mediterranean', [[35, 46, -10, 30]]],
  ['steppe', [[44, 56, 30, 125]]],
  ['europe', [[42, 72, -25, 45]]],
  ['south-asia', [[5, 36, 60, 92]]],
  ['east-asia', [[18, 56, 92, 146]]],
  ['mesoamerica', [[8, 24, -118, -77]]],
  ['andes', [[-35, 5, -82, -60]]],
  ['americas', [[-56, 90, -170, -30]]],
  ['africa', [[-36, 37, -20, 52]]],
  ['oceania', [[-50, 0, 110, 180], [-30, 20, 140, 180], [-30, 20, -180, -120]]],
];

export function regionOf(lat: number, lon: number): Region {
  for (const [id, boxes] of REGIONS) for (const [a, b, c, d] of boxes) if (lat >= a && lat < b && lon >= c && lon < d) return id;
  return 'other';
}

/** Latitude as a stand-in for climate, colder in the last glacial (as lib/footwear.ts does). */
export function climateOf(lat: number, year: number): Climate {
  const a = Math.abs(lat);
  if (a >= FIGURES.coldLatitude.value || (a >= FIGURES.glacialColdLatitude.value && year < FIGURES.glacialEnd.value)) return 'cold';
  return a < FIGURES.hotLatitude.value ? 'hot' : 'mild';
}

export type WardrobeQuery = {
  year: number;
  lat: number;
  lon: number;
  way: Way;
  female: boolean;
  age: number;
  otherHuman: boolean;
  /** A stable per-person number in [0, 1). */
  roll: number;
};

/** Whether a row's way of life fits: town people also fit the farmers' rows (`SCORE.townAsFarmer`, under a town row's). */
const wayFits = (r: WardrobeRow, way: Way) => !r.way || r.way.includes(way) || (way === 'town' && r.way.includes('farmer'));
const score = (r: WardrobeRow, way: Way) =>
  (r.otherHuman ? SCORE.otherHuman : 0) +
  (r.region ? SCORE.region : 0) +
  (r.climate ? SCORE.climate : 0) +
  (r.way ? (way !== 'town' ? SCORE.way : r.way.includes('town') ? SCORE.town : SCORE.townAsFarmer) : 0);

/** The table's row for a person: the most specific match, the narrower era on a tie. Always one (the last resort rows cover all). */
export function rowFor(q: Omit<WardrobeQuery, 'roll' | 'female' | 'age'>): WardrobeRow {
  const region = regionOf(q.lat, q.lon);
  const climate = climateOf(q.lat, q.year);
  let best: WardrobeRow | null = null;
  for (const r of WARDROBE) {
    if (q.year < r.from || q.year >= r.to) continue;
    if (!!r.otherHuman !== q.otherHuman) continue;
    if (r.region && !r.region.includes(region)) continue;
    if (r.climate && !r.climate.includes(climate)) continue;
    if (!wayFits(r, q.way)) continue;
    const a = score(r, q.way);
    const b = best ? score(best, q.way) : -1;
    if (!best || a > b || (a === b && r.to - r.from < best.to - best.from)) best = r;
  }
  return best ?? LAST_RESORT;
}

const LAST_RESORT: WardrobeRow = {
  id: 'last-resort',
  ...ANY_YEAR,
  era: { status: 'unverified', basis: "The table's own bounds: the row that answers when no other does." },
  outfits: [P('hide', 'Hide tunic', { top: 'short', bottom: 'knee' })],
  sources: [SRC.general],
};

const full = (p: Piece): Outfit => ({ top: 'none', bottom: 'none', over: 'none', head: 'none', ...p, label: p.label, material: p.material });

// ---- the atlas over the table --------------------------------------------------------------------------------------
const GARMENT_RULES: [RegExp, Partial<Omit<Outfit, 'label' | 'material'>>][] = [
  [/parka|anorak/i, { top: 'long', head: 'hood' }],
  [/trouser|legging|pants/i, { bottom: 'trousers' }],
  [/toga|mantle|himation|palla|shawl|sari|draped/i, { over: 'drape' }],
  [/cloak|cape|blanket|robe of (fur|hide|skin)/i, { over: 'cloak' }],
  [/string skirt|fringed? skirt|grass skirt/i, { bottom: 'strings' }],
  [/kilt|skirt|wrap(ped)? (cloth|skirt)|sarong/i, { bottom: 'knee' }],
  [/loincloth|breechcloth|apron|loin/i, { bottom: 'loin' }],
  [/coat|caftan|kaftan|jacket/i, { top: 'long' }],
  [/dress|gown|sheath|huipil/i, { top: 'short', bottom: 'long' }],
  [/robe/i, { top: 'long', bottom: 'long' }],
  [/tunic|shirt/i, { top: 'short' }],
  [/hood/i, { head: 'hood' }],
  [/\bcap\b|\bhat\b/i, { head: 'cap' }],
];
const MATERIAL_RULES: [RegExp, Material][] = [
  [/\bfurs?\b|pelt/i, 'fur'],
  [/linen|flax|hemp|ramie/i, 'linen'],
  [/silk/i, 'silk'],
  [/cotton/i, 'cotton'],
  [/felt/i, 'felt'],
  [/wool|camelid|alpaca|llama/i, 'wool'],
  [/bark/i, 'bark'],
  [/hide|skin|leather/i, 'hide'],
  [/grass|fibre|fiber|plant|bast|reed/i, 'fibre'],
];

/** The atlas's garments as outfit pieces (empty when no phrase maps), and its first material the table knows. */
export function atlasPieces(garments: string[], materials: string[]): { pieces: Partial<Omit<Outfit, 'label' | 'material'>>; material: Material | null } {
  const pieces: Partial<Omit<Outfit, 'label' | 'material'>> = {};
  for (const g of garments)
    for (const [re, set] of GARMENT_RULES)
      if (re.test(g)) {
        for (const [k, v] of Object.entries(set) as [keyof typeof set, never][]) if (pieces[k] === undefined) pieces[k] = v;
        break;
      }
  let material: Material | null = null;
  for (const m of materials) {
    const hit = MATERIAL_RULES.find(([re]) => re.test(m));
    if (hit) {
      material = hit[1];
      break;
    }
  }
  return { pieces, material };
}

/** A row resting on at least one checked source, or written for other kinds of human: the atlas's model does not override it. */
export const rowIsFirm = (row: WardrobeRow) => !!row.otherHuman || row.sources.some((s) => s.status === 'checked');

/**
 * The atlas has a say when its clothing comes from a real source, or when the table's row rests only on unverified
 * reading: a modelled gap-fill does not override a checked row.
 */
function atlasOver(outfit: Outfit, row: WardrobeRow, rec: AtlasRecord | null): Outfit {
  const c = rec?.fields.clothing;
  if (!c?.value) return outfit;
  if (c.source === 'model' && rowIsFirm(row)) return outfit;
  const { pieces, material } = atlasPieces(c.value.garments ?? [], c.value.materials ?? []);
  if (!Object.keys(pieces).length && !material) return outfit;
  const label = c.value.garments?.[0];
  return { ...outfit, ...pieces, material: material ?? outfit.material, label: label ? label[0].toUpperCase() + label.slice(1) : outfit.label };
}

export type Dress = {
  outfit: Outfit;
  row: WardrobeRow;
  hair: HairDo[];
  ornaments: Ornament[];
  paint: number;
  /** Cloth colours for this row, or null for the era's. */
  palette: string[] | null;
};

/** What a person wears, with the row it came from. Same query, same record: same dress. */
export function wardrobeFor(q: WardrobeQuery, rec: AtlasRecord | null = null): Dress {
  const row = rowFor(q);
  const sex = q.female ? 'f' : 'm';
  const mine = row.outfits.filter((o) => !o.sex || o.sex === sex);
  const pool = mine.length ? mine : row.outfits;
  let outfit = full(pool[Math.floor(q.roll * pool.length) % pool.length]);
  outfit = atlasOver(outfit, row, rec);
  // Small children in the warmth wore little (a general reading: SRC.general).
  if (q.age < FIGURES.smallChildAge.value && climateOf(q.lat, q.year) !== 'cold' && !q.otherHuman)
    outfit = { ...outfit, top: 'none', bottom: 'loin', over: 'none', head: 'none', label: 'Little or nothing (a small child)' };
  return {
    outfit,
    row,
    hair: row.hair?.[sex] ?? ['loose'],
    ornaments: row.ornaments ?? [],
    paint: row.paint ?? 0,
    palette: row.palette ?? null,
  };
}

/** Garment pieces the build makes, by slot value: the file stem is `piece_<name>_<body>`. */
export const PIECE_FILES: Record<`top:${Top}` | `bottom:${Bottom}` | `over:${Over}` | `head:${Head}`, string | null> = {
  'top:none': null,
  'top:vest': 'vest',
  'top:short': 'shortsleeve',
  'top:long': 'longsleeve',
  'bottom:none': null,
  'bottom:loin': 'loin',
  'bottom:short': 'skirt_short',
  'bottom:knee': 'skirt_knee',
  'bottom:long': 'skirt_long',
  'bottom:strings': 'strings',
  'bottom:trousers': 'trousers',
  'over:none': null,
  'over:cape': 'cape',
  'over:cloak': 'cloak',
  'over:drape': 'drape',
  'head:none': null,
  'head:hood': 'hood',
  'head:cap': null, // a cone built in the viewer
  'head:headcloth': null, // the bun hair mesh in the cloth colour
};

/** The piece files an outfit needs (no body suffix). A long-sleeved top over trousers is a coat or parka: it gets tails. */
export function pieceFiles(o: Outfit): string[] {
  const slots = [`top:${o.top}`, `bottom:${o.bottom}`, `over:${o.over}`, `head:${o.head}`] as const;
  const files = slots.map((k) => PIECE_FILES[k]).filter((x): x is string => !!x);
  if (o.top === 'long' && o.bottom === 'trousers') files.push('skirt_short');
  return files;
}
