import {
  ADJUSTED_SPREAD_LABEL, ADJUSTED_SPREAD_YEARS, HYDE_LAST, HYDE_MIN, SOURCE_TIER, TIERS, TIER_LABEL,
  hasLandUse, provenance, tierAt, yearSource, type Source,
} from './provenance';
import { GHS_POP_FROM, MODELLED_YEARS, MODERN_YEARS, PEOPLE_YEARS, TARGET_YEARS } from './constants';
import { COUNT_SOURCE, countSourceAt } from './countSource';
import { evidenceAt } from './time';

describe('yearSource: whose people a year shows', () => {
  it('pins the edges of the data', () => {
    expect(HYDE_MIN).toBe(-10000);
    expect(HYDE_LAST).toBe(1900);
    expect(GHS_POP_FROM).toBe(1980);
    expect(TARGET_YEARS[0]).toBe(HYDE_MIN);
  });

  it.each<[number, Source, Source]>([
    // year, flag off, flag on (`spread`)
    [-100000, 'model', 'model'],
    [-50000, 'model', 'model'],
    [-14000, 'model', 'model'], // the model blends toward HYDE from here, and is still the model's
    [-11000, 'model', 'model'],
    [-10000.5, 'model', 'model'],
    [-10001, 'model', 'model'],
    [-10000, 'hyde', 'adjusted'],
    [-9999, 'hyde', 'hyde'], // a slider year between images: no adjusted image of its own
    [-9000, 'hyde', 'adjusted'],
    [-4000, 'hyde', 'adjusted'],
    [-3999, 'hyde', 'hyde'],
    [-3000, 'hyde', 'hyde'],
    [0, 'hyde', 'hyde'],
    [1900, 'hyde', 'hyde'],
    [1900.5, 'blend', 'blend'],
    [1950, 'blend', 'blend'],
    [1970, 'blend', 'blend'],
    [1979, 'blend', 'blend'],
    [1980, 'ghs', 'ghs'],
    [2025, 'ghs', 'ghs'],
  ])('%p: %s, with the spread flag %s', (year, plain, spread) => {
    expect(yearSource(year)).toBe(plain);
    expect(yearSource(year, { spread: true })).toBe(spread);
    expect(yearSource(year, { spread: false })).toBe(plain);
  });

  it('follows what is drawn: an adjusted grid on screen is the adjusted spread, whatever the year', () => {
    for (const year of [-11000, -8000, -3000, 1950]) expect(yearSource(year, { adjusted: true })).toBe('adjusted');
    expect(yearSource(-8000, { adjusted: false })).toBe('hyde');
  });

  it('gives every people image year a source: the model, then HYDE, then the modern years', () => {
    for (const y of MODELLED_YEARS) expect(yearSource(y)).toBe('model');
    for (const y of TARGET_YEARS) expect(yearSource(y)).toBe('hyde');
    for (const y of MODERN_YEARS) expect(yearSource(y)).toBe(y < GHS_POP_FROM ? 'blend' : 'ghs');
    expect(PEOPLE_YEARS.filter((y) => yearSource(y, { spread: true }) === 'adjusted')).toEqual(ADJUSTED_SPREAD_YEARS);
  });

  it('keeps the deprecated names in step', () => {
    for (const y of [-20000, -10001, -10000, 1900, 1950, 1980, 2025]) {
      expect(countSourceAt(y)).toBe(yearSource(y));
      expect(evidenceAt(y)).toBe(tierAt(y));
    }
  });
});

describe('tiers', () => {
  it('has three kinds of claim, in the vision’s order', () => {
    expect(TIERS).toEqual(['measured', 'modelled', 'imagined']);
    expect(TIERS.map((t) => TIER_LABEL[t])).toEqual(['Measured', 'Modelled', 'Imagined']);
  });

  it.each<[Source, string]>([
    ['model', 'modelled'], ['hyde', 'measured'], ['adjusted', 'modelled'], ['blend', 'measured'], ['ghs', 'measured'],
  ])('%s people are %s', (source, tier) => expect(SOURCE_TIER[source]).toBe(tier));

  it.each<[number, string]>([[-100000, 'modelled'], [-10000.5, 'modelled'], [-10001, 'modelled'], [-10000, 'measured'], [1950, 'measured'], [2025, 'measured']])(
    'tierAt(%p) is %s, as the timeline and counter have always said', (t, tier) => expect(tierAt(t)).toBe(tier),
  );

  it('calls the adjusted spread modelled only where it is drawn', () => {
    expect(tierAt(-8000)).toBe('measured');
    expect(tierAt(-8000, { spread: true })).toBe('modelled');
    expect(tierAt(-8000, { adjusted: true })).toBe('modelled');
  });

  it('has land use from HYDE on, never in the model', () => {
    expect(hasLandUse(-10001)).toBe(false);
    expect(hasLandUse(-10000)).toBe(true);
    expect(hasLandUse(2025)).toBe(true);
  });
});

describe('provenance: what each badge and note says', () => {
  it('labels each source as the estimate panel cites it', () => {
    expect(provenance(-50000).label).toBe('Footsteps’ forager model');
    expect(provenance(-5000).label).toBe('HYDE 3.5');
    expect(provenance(-5000, { adjusted: true }).label).toBe('Adjusted spread (modelled on HYDE)');
    expect(provenance(-5000, { adjusted: true }).label).toBe(ADJUSTED_SPREAD_LABEL);
    expect(provenance(1950).label).toBe('HYDE ↔ GHS-POP');
    expect(provenance(2025).label).toBe('GHS-POP');
  });

  it.each<[number, boolean, string]>([
    [-50000, false, 'Modelled, not measured: this count is a model output (plant productivity, climate and when people arrived, scaled to a published world total). No one has seen people here.'],
    [-10001, false, 'Modelled, not measured: this count is a model output (plant productivity, climate and when people arrived, scaled to a published world total). No one has seen people here.'],
    [-10000, false, 'Before 1 CE, HYDE population values are modelled from sparse evidence; local counts are especially uncertain.'],
    [-1, false, 'Before 1 CE, HYDE population values are modelled from sparse evidence; local counts are especially uncertain.'],
    [1, false, 'Historical HYDE population estimates are modelled; local counts are uncertain, not a census of this cell.'],
    [1799, false, 'Historical HYDE population estimates are modelled; local counts are uncertain, not a census of this cell.'],
    [1800, false, 'HYDE estimates use more recent demographic evidence, but local counts remain modelled estimates.'],
    [1900, false, 'HYDE estimates use more recent demographic evidence, but local counts remain modelled estimates.'],
    [1950, false, 'A rough blend: this count mixes HYDE 3.5 for 1900 with GHS-POP for 1975, scaled to UN totals. The totals are right; where people lived is only rough.'],
    [1980, false, 'GHS-POP (JRC): census counts shared over the ground by built-up area, scaled to UN totals. An estimate, not a census of this cell.'],
    [-8000, true, "Adjusted spread (modelled on HYDE): HYDE's people for this year moved within a continent-scale region toward where the climate then let people live, keeping the region's total. Moved people are spread evenly over ~55 km blocks; this cell's count is a model output, not HYDE's estimate."],
  ])('note at %p (adjusted %p)', (year, adjusted, note) => {
    expect(provenance(year, { adjusted }).note).toBe(note);
  });

  it('words the counting notes exactly as before', () => {
    expect(provenance(1000)).toMatchObject({
      tier: 'measured', source: 'hyde',
      headCount: 'a HYDE estimate',
      counts: 'Counts are decoded HYDE estimates.',
      wayOfLife: 'Way of life is read from HYDE cropland and grazing in the cell, not recorded for any one group.',
    });
    expect(provenance(1960)).toMatchObject({
      tier: 'measured', source: 'blend',
      headCount: 'a rough blend of HYDE (1900) and GHS-POP (1975)',
      counts: 'Counts are a rough blend of HYDE (1900) and GHS-POP (1975), scaled to UN totals.',
      wayOfLife: 'Way of life is read from HYDE cropland and grazing in 1900, its last year, not recorded for any one group.',
    });
    expect(provenance(2010)).toMatchObject({
      tier: 'measured', source: 'ghs',
      headCount: 'a GHS-POP estimate',
      counts: 'Counts are decoded GHS-POP estimates.',
      wayOfLife: 'Way of life is read from HYDE cropland and grazing in 1900, its last year, not recorded for any one group.',
    });
    expect(provenance(-6000, { adjusted: true })).toMatchObject({
      tier: 'modelled', source: 'adjusted',
      counts:
        "Head counts are HYDE's, moved within continent-scale regions toward where the climate then let people live (the Green Sahara, the dry shelves), each region keeping HYDE's total; moved people sit in ~55 km blocks.",
      wayOfLife: 'Way of life is read from HYDE cropland and grazing in the cell, not recorded for any one group.',
    });
    expect(provenance(-20000)).toMatchObject({ tier: 'modelled', source: 'model', headCount: 'modelled' });
    expect(COUNT_SOURCE.hyde.counts).toBe('Counts are decoded HYDE estimates.');
  });

  it('never calls a count after 1900 HYDE’s own', () => {
    for (const year of [1950, 1970, 1980, 2025]) {
      const p = provenance(year);
      expect(p.headCount).not.toMatch(/HYDE estimate/);
      expect(p.counts).not.toMatch(/HYDE estimates/);
    }
    expect(provenance(2025).note).not.toMatch(/HYDE/);
  });
});
