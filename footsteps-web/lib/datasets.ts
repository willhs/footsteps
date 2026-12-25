// Every dataset Footsteps is built on, with its licence and where to get it: the About page's source table (app/about),
// and the one place a new dataset is added. Each ops doc names the ids it uses in its frontmatter (`datasets: [...]`), and
// lib/datasets.test.ts fails when a doc names one that has no row here, or does not say what it uses.
// Licences are as each source stated them when it was brought in (docs/ops/*.md); see docs/ops/first-visit.md.

export type Licence = { name: string; url?: string };

export type Dataset = {
  id: string;
  name: string;
  /** Authors or publisher: the credit the licence asks for. */
  by: string;
  /** What Footsteps takes from it, in a few words. */
  use: string;
  licence: Licence;
  url: string;
};

const CC_BY_4: Licence = { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' };
const CC_BY_3: Licence = { name: 'CC BY 3.0', url: 'https://creativecommons.org/licenses/by/3.0/' };
const CC_BY_3_IGO: Licence = { name: 'CC BY 3.0 IGO', url: 'https://creativecommons.org/licenses/by/3.0/igo/' };
const CC0: Licence = { name: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' };
const PUBLIC_DOMAIN: Licence = { name: 'Public domain' };

export const DATASETS: readonly Dataset[] = [
  // People
  {
    id: 'hyde', name: 'HYDE 3.5', by: 'Klein Goldewijk et al., Utrecht University', use: 'People and land use, 10,000 BCE to 1900',
    licence: { name: 'Open access, cite the authors' }, url: 'https://landuse.sites.uu.nl/hyde-project/',
  },
  {
    id: 'ghs-pop', name: 'GHS-POP R2023A', by: 'European Commission, Joint Research Centre', use: 'People, 1975 to 2025',
    licence: CC_BY_4, url: 'https://human-settlement.emergency.copernicus.eu/',
  },
  {
    id: 'ghs-ucdb', name: 'GHS Urban Centre Database R2024A', by: 'European Commission, Joint Research Centre', use: 'City sizes, 1975 to 2025',
    licence: CC_BY_4, url: 'https://human-settlement.emergency.copernicus.eu/',
  },
  {
    id: 'un-wpp', name: 'World Population Prospects 2024', by: 'United Nations, DESA Population Division', use: 'Regional totals, 1950 to 2025',
    licence: CC_BY_3_IGO, url: 'https://population.un.org/wpp/',
  },
  {
    id: 'reba', name: 'Urban population history, 3700 BC to AD 2000', by: 'Reba, Reitsma & Seto 2016, from Chandler and Modelski', use: 'Named cities to 1900',
    licence: CC_BY_4, url: 'https://doi.org/10.1038/sdata.2016.34',
  },
  {
    id: 'tallavaara', name: 'Forager population density', by: 'Tallavaara et al. 2018', use: 'The modelled people before 10,000 BCE',
    licence: CC_BY_4, url: 'https://doi.org/10.5281/zenodo.1167852',
  },
  // Land, sea, ice and climate
  {
    id: 'krapp', name: 'Late Quaternary biomes', by: 'Krapp et al. 2021', use: 'Land, sea, ice and vegetation of each era',
    licence: CC_BY_4, url: 'https://doi.org/10.5281/zenodo.8415273',
  },
  {
    id: 'beyer', name: 'Late Quaternary climate', by: 'Beyer, Krapp & Manica 2020', use: 'Temperature and rain of each era',
    licence: CC_BY_4, url: 'https://doi.org/10.6084/m9.figshare.12293345.v4',
  },
  {
    id: 'spratt', name: 'Sea level, last 430,000 years', by: 'Spratt & Lisiecki', use: 'Where the coast was',
    licence: CC_BY_3, url: 'https://doi.org/10.1594/PANGAEA.979830',
  },
  {
    id: 'paleomist', name: 'PaleoMIST 1.0 ice sheets', by: 'Gowan et al. 2021', use: 'Ice sheet margins',
    licence: CC_BY_4, url: 'https://doi.org/10.1594/PANGAEA.905800',
  },
  {
    id: 'crc806-lgm', name: 'LGM major inland waters of Europe', by: 'Verheul et al. 2015, CRC806 Database', use: 'Ice Age lakes and rivers',
    licence: { name: 'CC BY (version not stated)' }, url: 'https://doi.org/10.5880/SFB806.14',
  },
  {
    id: 'crc806-core-areas', name: 'Ice age core areas and site lists', by: 'Schmidt et al., University of Cologne, CRC806 Database', use: 'Where ice age camps in Europe were densest',
    licence: { name: 'CC BY (3.0 or 4.0, by file)' }, url: 'https://doi.org/10.1098/rstb.2019.0714',
  },
  {
    id: 'giosan-goodman', name: 'Mesopotamian coastline stages', by: 'Giosan & Goodman 2025, PLOS ONE', use: 'The old head of the Persian Gulf',
    licence: CC_BY_4, url: 'https://doi.org/10.1371/journal.pone.0329084',
  },
  {
    id: 'blue-marble', name: 'Blue Marble Next Generation', by: 'NASA Earth Observatory', use: 'The colours of the ground',
    licence: { name: 'Free to use with credit' }, url: 'https://visibleearth.nasa.gov/collection/1484/blue-marble',
  },
  {
    id: 'terrain-tiles', name: 'Terrain Tiles', by: 'Mapzen, AWS Open Data', use: 'Hills, valleys and seabed',
    licence: { name: 'Open data, credit each source', url: 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md' },
    url: 'https://registry.opendata.aws/terrain-tiles/',
  },
  {
    id: 'etopo1', name: 'ETOPO1 relief', by: 'NOAA NCEI', use: 'Land and seabed height',
    licence: PUBLIC_DOMAIN, url: 'https://www.ncei.noaa.gov/products/etopo-global-relief-model',
  },
  {
    id: 'natural-earth', name: 'Natural Earth', by: 'Natural Earth contributors', use: 'Rivers, lakes and coastlines',
    licence: PUBLIC_DOMAIN, url: 'https://www.naturalearthdata.com/',
  },
  // How people and animals lived
  {
    id: 'dplace', name: 'D-PLACE: Ethnographic Atlas, SCCS, Binford, TEOW, ecoClimate', by: 'Kirby et al. and the source authors',
    use: 'How recorded societies lived, as analogs',
    licence: { name: 'CC BY-NC 4.0 (ecoClimate CC BY-NC-SA 4.0)', url: 'https://creativecommons.org/licenses/by-nc/4.0/' },
    url: 'https://d-place.org/',
  },
  {
    id: 'seshat', name: 'Seshat Equinox 2020', by: 'Seshat: Global History Databank', use: 'States and technology around some places',
    licence: { name: 'CC BY-NC-SA 4.0', url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' }, url: 'https://zenodo.org/records/6629022',
  },
  {
    id: 'glottolog', name: 'Glottolog 5.4', by: 'Hammarström et al.', use: 'Languages recorded around a place',
    licence: CC_BY_4, url: 'https://glottolog.org/',
  },
  {
    id: 'phoible', name: 'PHOIBLE 2.0', by: 'Moran & McCloy (eds.)', use: 'The sounds imagined names are built from',
    licence: { name: 'CC BY-SA 3.0', url: 'https://creativecommons.org/licenses/by-sa/3.0/' }, url: 'https://phoible.org/',
  },
  {
    id: 'wals', name: 'WALS Online: syllable structure (12A)', by: 'Maddieson; Dryer & Haspelmath (eds.)', use: 'The syllables of imagined names',
    licence: CC_BY_4, url: 'https://wals.info/chapter/12',
  },
  {
    id: 'noto', name: 'Noto fonts (subsets)', by: 'The Noto Project Authors', use: 'The scripts imagined names are drawn in',
    licence: { name: 'SIL OFL 1.1', url: 'https://openfontlicense.org/' }, url: 'https://fonts.google.com/noto',
  },
  {
    id: 'phylacine', name: 'PHYLACINE 1.2.1', by: 'Faurby et al. 2018', use: 'Where large animals ranged',
    licence: CC0, url: 'https://github.com/MegaPast2Future/PHYLACINE_1.2',
  },
  {
    id: 'p3k14c', name: 'p3k14c radiocarbon dates', by: 'Bird et al. 2022', use: 'Dated sites near a clicked place',
    licence: CC0, url: 'https://doi.org/10.1038/s41597-022-01118-7',
  },
  {
    id: 'aadr', name: 'Allen Ancient DNA Resource', by: 'Reich Lab', use: 'Checking when people arrived (not drawn)',
    licence: CC0, url: 'https://doi.org/10.7910/DVN/FFIDCW',
  },
  // Figures
  {
    id: 'quaternius', name: 'Universal Base Characters and Animation Library', by: 'Quaternius', use: 'The 3D person',
    licence: CC0, url: 'https://quaternius.com/',
  },
];
