// Every data file's address and version, from lib/dataFiles.json. The app builds its addresses here; scripts/smoke.sh,
// scripts/check_data_drift.py and the anthropology build read the same table (footstep-generator/data_files.py).
// A dataset is what gets regenerated together, so it has one `?v=`: bump it in the table after republishing, because
// Cloudflare caches the data for a day. A dataset with no `version` is asked for by its bare address.
import table from './dataFiles.json';

type Table = typeof table;
export type Dataset = keyof Table;
export type FileOf<D extends Dataset> = keyof Table[D]['files'] & string;

/** The address of a file with its `?v=`, `{placeholders}` not yet filled. */
export function dataTemplate<D extends Dataset>(dataset: D, file: FileOf<D>): string {
  const { version, files } = table[dataset] as { version?: number; files: Record<string, string> };
  return version === undefined ? files[file] : `${files[file]}?v=${version}`;
}

/** The address of one file: its `{placeholders}` filled from `values`. */
export function dataUrl<D extends Dataset>(dataset: D, file: FileOf<D>, values: Record<string, string | number> = {}): string {
  return dataTemplate(dataset, file).replace(/\{(\w+)\}/g, (_, name: string) => {
    if (!(name in values)) throw new Error(`${dataset}.${file}: no value for {${name}}`);
    return String(values[name]);
  });
}
