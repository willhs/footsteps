import { addressSearch } from './address';
import { FLAGS } from './flagRegistry';

type Definition = (typeof FLAGS)[number];
export type FlagName = Definition['name'];
export type BooleanFlagName = Extract<Definition, { on: string }>['name'];
export type Alias = Extract<Definition, { aliases: readonly string[] }>['aliases'][number];

/** Immutable answers for one page address. Raw values retain null, empty and first-value semantics. */
export type FlagSnapshot = {
  enabled(name: BooleanFlagName): boolean;
  value(name: FlagName | Alias): string | null;
};

/** The parts of the page's record of flags (lib/pageFlags.ts). */
type Recorded<Part extends string = string> = Extract<Definition, { record: Part }>;
type Part = Recorded['record'];
export type RecordedFlagName = Recorded['name'];
/** On or off, for every flag of one part. */
export type RecordOf<P extends Part> = Readonly<Record<Recorded<P>['name'], boolean>>;

/** One part of the page's record, each flag answered by `on`. */
export function recordOf<P extends Part>(part: P, on: (flag: Recorded<P>) => boolean): RecordOf<P> {
  const flags = FLAGS.filter((flag): flag is Recorded<P> => 'record' in flag && flag.record === part);
  return Object.fromEntries(flags.map((flag) => [flag.name, on(flag)])) as RecordOf<P>;
}

/** What the parser reads of a flag. */
type Parsed = { name: string; kind: Definition['kind']; on?: string; aliases?: readonly string[] };

/** The registry as the page-head script needs it, without the words: they would be sent with every page. */
export const PARSED_FLAGS: readonly Parsed[] = FLAGS.map((flag) => ({
  name: flag.name,
  kind: flag.kind,
  ...('on' in flag && { on: flag.on }),
  ...('aliases' in flag && { aliases: flag.aliases }),
}));

/** Self-contained because the preload head script inlines it before the application loads. */
export function parseFlags(search: string, registry: readonly Parsed[] = PARSED_FLAGS): FlagSnapshot {
  const params = new URLSearchParams(search);
  const values: Record<string, string | null> = {};
  const enabled: Record<string, boolean> = {};
  for (const flag of registry) {
    values[flag.name] = params.get(flag.name);
    for (const alias of flag.aliases ?? []) values[alias] = params.get(alias);
    if (flag.on !== undefined) enabled[flag.name] = flag.kind === 'off-switch'
      ? values[flag.name] !== flag.on
      : values[flag.name] === flag.on;
  }
  return Object.freeze({
    enabled: (name: BooleanFlagName) => enabled[name],
    value: (name: FlagName | Alias) => values[name],
  });
}

declare global {
  interface Window { __footstepsFlags?: FlagSnapshot }
}

let explicit: { search: string; snapshot: FlagSnapshot } | undefined;

/** Read the browser address once, after saved choices apply. SSR never populates the browser cache.
 * Explicit strings support pure view/clock helpers and tests, with a bounded one-entry cache. */
export function flags(search?: string): FlagSnapshot {
  if (search === undefined && typeof window !== 'undefined') {
    return window.__footstepsFlags ??= parseFlags(addressSearch());
  }
  const query = search ?? '';
  if (explicit?.search !== query) explicit = { search: query, snapshot: parseFlags(query) };
  return explicit.snapshot;
}

/** Forget page state between tests that simulate separate browser loads. */
export function resetFlags(): void {
  explicit = undefined;
  if (typeof window !== 'undefined') delete window.__footstepsFlags;
}
