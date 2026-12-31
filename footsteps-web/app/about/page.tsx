import type { Metadata } from 'next';
import { ABOUT_LINES, KINDS, KINDS_NOTE, SOURCES_NOTE } from '@/lib/aboutText';
import { DATASETS, type Licence } from '@/lib/datasets';

export const metadata: Metadata = {
  title: 'About · Footsteps of Time',
  description: 'What Footsteps of Time shows, what is measured, modelled and imagined, and the data it is built on.',
};

const linkClass = 'underline decoration-white/30 underline-offset-2 hover:decoration-white';

function LicenceName({ licence }: { licence: Licence }) {
  if (!licence.url) return <>{licence.name}</>;
  return (
    <a href={licence.url} rel="license noreferrer" target="_blank" className={linkClass}>
      {licence.name}
    </a>
  );
}

/** A static page: no client code of its own. The body never scrolls (globals.css), so this does. */
export default function About() {
  return (
    <main className="overflow-y-auto bg-[var(--background)] text-[var(--ov-text-2)]">
      <div className="mx-auto flex max-w-2xl flex-col gap-8 px-5 py-8">
        <header className="flex flex-col gap-3">
          {/* A plain link, so the map is a page load and reads its address afresh (lib/flags.ts); nothing of it loads with the sources. */}
          <a href="/" className={`ov-note ov-tap self-start ${linkClass}`}>
            ← Back to the map
          </a>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ov-text)]">Footsteps of Time</h1>
          <div className="flex flex-col gap-1.5 text-[15px] leading-relaxed">
            {ABOUT_LINES.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </header>

        <section aria-labelledby="kinds" className="flex flex-col gap-3">
          <h2 id="kinds" className="ov-eyebrow">Measured, modelled, imagined</h2>
          <dl className="flex flex-col divide-y divide-white/10 border-y border-white/10">
            {KINDS.map((k) => (
              <div key={k.kind} className="grid gap-1 py-3 sm:grid-cols-[7rem_1fr]">
                <dt className="font-semibold text-[var(--ov-warm)]">{k.kind}</dt>
                <dd className="text-[14px] leading-relaxed">
                  <p className="text-[var(--ov-text)]">{k.examples}</p>
                  <p className="text-[var(--ov-text-3)]">{k.looks}</p>
                </dd>
              </div>
            ))}
          </dl>
          <p className="ov-note">{KINDS_NOTE}</p>
        </section>

        <section aria-labelledby="sources" className="flex flex-col gap-3">
          <h2 id="sources" className="ov-eyebrow">Data and sources</h2>
          <ul className="flex flex-col divide-y divide-white/10 border-y border-white/10">
            {DATASETS.map((d) => (
              <li key={d.id} data-dataset={d.id} className="flex flex-col gap-0.5 py-3 text-[14px] leading-relaxed">
                <a href={d.url} target="_blank" rel="noreferrer" className={`self-start font-medium text-[var(--ov-text)] ${linkClass}`}>
                  {d.name}
                </a>
                <span>{d.use}</span>
                <span className="ov-note">
                  {d.by} · <LicenceName licence={d.licence} />
                </span>
              </li>
            ))}
          </ul>
          <p className="ov-note">{SOURCES_NOTE}</p>
        </section>
      </div>
    </main>
  );
}
