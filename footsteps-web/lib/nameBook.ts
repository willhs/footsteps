// What the map and the cards show as a name (docs/ops/names.md "On the map"): the imagined name (lib/names.ts), its script
// form once that can really be drawn (lib/scripts.ts, lib/scriptFonts.ts) and the words saying what is claimed. Loaded on
// first use (hooks/useNameBook.ts), so none of this is in the first load.
import { imaginedName, soundBasis, type ImaginedName, type NameData, type ScriptRow } from './names';
import { nameId, type Named } from './nameId';
import { writeName, type ScriptCode, type WrittenName } from './scripts';
import { loadScriptForm } from './scriptFonts';

export type ScriptForm = { code: ScriptCode; text: string };

export type ShownName = {
  roman: string;
  /** The name in its script: only once the font is in and this browser draws every sign; else null (Latin letters only). */
  script: ScriptForm | null;
  /** The few words under a name on a card. */
  claim: string;
  /** What is imagined, modelled and sourced, for a card's ⓘ. */
  notes: string[];
};

type Entry = { name: ImaginedName; written: WrittenName; row: ScriptRow | undefined };

/** The script table's horizon: after it, a place with no row is a gap in the table, not a place without writing. */
const TABLE_COMPLETE_TO = 1900;

/** Past this many the cache is dropped and refilled from what is on screen (one name costs ~0.1 ms). */
const CACHE_SIZE = 5_000;

function claimOf({ written, row }: Entry, year: number): string {
  if (!row) return year > TABLE_COMPLETE_TO ? 'script not in our table' : 'no writing known here then';
  if (written.why) return `${row.name} used here then; not drawn yet`;
  return written.script === 'Latn' ? 'Latin letters in use here then' : `${row.name} in use here then`;
}

function notesOf({ name, written, row }: Entry, year: number, drawn: boolean | null): string[] {
  const sounds = `Name imagined. Its sounds are modelled: ${soundBasis(name.source)}.`;
  if (!row) {
    return year > TABLE_COMPLETE_TO
      ? [sounds, `Our script table does not cover this place after ${TABLE_COMPLETE_TO}, so the name is only in Latin letters.`]
      : [sounds, 'No writing is known here then, so the name is only in Latin letters. No script is invented.'];
  }
  const inUse = `${row.name} was in use somewhere around here then (${row.source}). Not everyone could write; the spelling is our rule.`;
  if (written.why) return [sounds, inUse, `Not drawn: ${written.why}.`];
  return [sounds, inUse, ...(drawn === false ? ['This browser cannot draw it, so only Latin letters show.'] : [])];
}

export class NameBook {
  private names = new Map<string, Entry>();
  /** `script|text` → whether this browser draws it; null while the font is on its way. */
  private forms = new Map<string, boolean | null>();
  private listeners = new Set<() => void>();
  private changes = 0;
  private telling = false;

  constructor(
    private readonly data: NameData,
    private readonly load: (written: WrittenName) => Promise<string | null> = loadScriptForm,
  ) {}

  /** The name as it can be shown now. Looks up only: no font is fetched (`show` does that). */
  name(who: Named, year: number): ShownName {
    const entry = this.entry(who, year);
    const { written } = entry;
    const { script, inScript } = written;
    const drawn = script && inScript ? (this.forms.get(`${script}|${inScript}`) ?? null) : null;
    return {
      roman: written.romanised,
      script: drawn && script && inScript ? { code: script, text: inScript } : null,
      claim: claimOf(entry, year),
      notes: notesOf(entry, year, drawn),
    };
  }

  /** This name is going on screen: fetch its script's font (once per script); listeners hear when it can be drawn. */
  show(who: Named, year: number): void {
    const { written } = this.entry(who, year);
    if (!written.script || !written.inScript) return;
    const key = `${written.script}|${written.inScript}`;
    if (this.forms.has(key)) return;
    this.forms.set(key, null);
    void this.load(written).then((line) => {
      this.forms.set(key, line !== null);
      this.tell();
    });
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  /** Goes up when a script form has been settled: what `name` returns may have changed. */
  version = () => this.changes;

  /** A font arriving settles many names at once: tell the listeners once. */
  private tell() {
    if (this.telling) return;
    this.telling = true;
    setTimeout(() => {
      this.telling = false;
      this.changes++;
      this.listeners.forEach((listener) => listener());
    }, 0);
  }

  private entry(who: Named, year: number): Entry {
    const id = nameId(who);
    const key = `${year}|${who.kind}|${id}`;
    let entry = this.names.get(key);
    if (!entry) {
      const [lon, lat] = who.home;
      const name = imaginedName(this.data, { lat, lon, year, id, kind: who.kind });
      entry = { name, written: writeName(name, who.kind), row: this.data.sounds.rows.find((r) => r.id === name.rowId) };
      if (this.names.size >= CACHE_SIZE) this.names.clear();
      this.names.set(key, entry);
    }
    return entry;
  }
}
