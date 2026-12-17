// @deprecated: lib/provenance.ts decides whose a year's head counts are and words them. This file only forwards to it, so imports on
// branches written before it keep working; delete it once nothing imports it.
import { provenance, yearSource, type Source } from './provenance';

/** @deprecated Use `Source` (lib/provenance.ts). */
export type CountSource = Exclude<Source, 'adjusted'>;

/** @deprecated Use `yearSource` (lib/provenance.ts). */
export const countSourceAt = (year: number): CountSource => yearSource(year) as CountSource;

type Wording = { headCount: string; counts: string; wayOfLife: string };
const wording = (year: number): Wording => {
  const { headCount, counts, wayOfLife } = provenance(year);
  return { headCount, counts, wayOfLife };
};

/** @deprecated Use `provenance(year)` (lib/provenance.ts). */
export const COUNT_SOURCE: Record<Exclude<CountSource, 'model'>, Wording> = {
  hyde: wording(1900),
  blend: wording(1950),
  ghs: wording(2025),
};
