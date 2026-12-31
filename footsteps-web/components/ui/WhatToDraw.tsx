'use client';

// "What to draw": a few switches in plain words, each for one or more features (lib/flagChoices.ts QUICK_SWITCHES), and the whole
// list of features behind "All options".
import { Fragment, useState } from 'react';
import type { SharedView } from '@/lib/address';
import { MENU_FLAGS, QUICK_SWITCHES, type MenuFlag } from '@/lib/flagChoices';
import Switch from './Switch';
import useFeatureChoices, {
  type FeatureChoices,
  type LiveFlags,
} from './useFeatureChoices';

const GROUPS: MenuFlag['group'][] = ['Close-up', 'People', 'Data', 'Extras'];
const flagOf = (name: MenuFlag['name']) =>
  MENU_FLAGS.find((f) => f.name === name)!;

export default function WhatToDraw({
  live,
  view,
}: {
  live: LiveFlags;
  view: () => SharedView;
}) {
  const choices = useFeatureChoices(live, view);
  const [all, setAll] = useState(false);
  return (
    <div id="what-to-draw">
      {all ? (
        <AllOptions choices={choices} />
      ) : (
        <QuickOptions choices={choices} />
      )}
      <button
        type="button"
        className="ov-more ov-tap mt-2 w-full border-t border-[var(--ov-divider)] pt-2.5"
        aria-expanded={all}
        onClick={() => setAll((a) => !a)}
      >
        {all ? 'Fewer options' : `All ${MENU_FLAGS.length} options`}
      </button>
      {choices.pending && (
        <button
          type="button"
          className="ov-btn sticky bottom-0 mt-2 w-full justify-center bg-[var(--ov-surface-strong)]"
          onClick={choices.reload}
        >
          Reload to apply
        </button>
      )}
    </div>
  );
}

function QuickOptions({
  choices: { isOn, waits, choose },
}: {
  choices: FeatureChoices;
}) {
  return (
    <>
      {QUICK_SWITCHES.map(({ label, hint, names }) => {
        const features = names.map(flagOf);
        const on = features.some(isOn);
        return (
          <Switch
            key={label}
            on={on}
            label={label}
            hint={hint}
            note={features.some(waits) ? 'on reload' : undefined}
            onChange={() => features.forEach((f) => choose(f, !on))}
          />
        );
      })}
    </>
  );
}

function AllOptions({
  choices: { isOn, waits, choose },
}: {
  choices: FeatureChoices;
}) {
  // Touch screens have no hover for the descriptions: a button writes them under each feature.
  const [described, setDescribed] = useState(false);
  return (
    <>
      <button
        type="button"
        className="ov-more ov-tap hidden pointer-coarse:block"
        aria-pressed={described}
        onClick={() => setDescribed((d) => !d)}
      >
        {described ? 'Hide descriptions' : 'What are these?'}
      </button>
      {GROUPS.map((group) => (
        <Fragment key={group}>
          <h3 className="ov-eyebrow mb-1 mt-3 first:mt-0">{group}</h3>
          {MENU_FLAGS.filter((f) => f.group === group).map((f) => (
            <Fragment key={f.name}>
              <Switch
                on={isOn(f)}
                label={f.label}
                hint={f.hint}
                note={waits(f) ? 'on reload' : undefined}
                onChange={() => choose(f, !isOn(f))}
              />
              {described && <p className="ov-note pb-2">{f.hint}</p>}
            </Fragment>
          ))}
        </Fragment>
      ))}
    </>
  );
}
