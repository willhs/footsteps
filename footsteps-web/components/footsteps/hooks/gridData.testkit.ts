import { prepareYearGrid, readYearGrid, type DecodedYearGrid, type GridOptions } from './gridData';

/** One year read and built whole, as gridWorker.ts does it over several messages. */
export async function decodeYearGrid(year: number, options: GridOptions = {}): Promise<DecodedYearGrid> {
  const reading = readYearGrid(year, options);
  reading.ready.catch(() => {}); // awaited below; a failed grid image rejects both
  const { data, settlement } = await reading.inputs();
  return prepareYearGrid(year, data, settlement);
}
