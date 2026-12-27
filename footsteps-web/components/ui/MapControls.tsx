'use client';

// The map controls (docs/design/hud.md): a strip of icons, top right, each opening one small panel beside it. On a phone the strip is a
// single button whose panel holds them all.
import type { ReactNode } from 'react';
import type { SkyPhase } from '@/lib/timeOfDay';
import {
  CloseIcon,
  GlobeIcon,
  HelpIcon,
  LayersIcon,
  MapIcon,
  MoonIcon,
  SunIcon,
} from './icons';
import TimeOfDayDial from './TimeOfDayDial';
import ToggleButton, { TOGGLE_CONTAINER_TW } from './ToggleButton';

export type ControlPanel = 'dial' | 'draw' | 'how';

const TITLE: Record<ControlPanel, string> = {
  dial: 'Time of day',
  draw: 'What to draw',
  how: 'How we know this',
};

export default function MapControls({
  phone,
  globe,
  onGlobe,
  dial,
  panel,
  onPanel,
  draw,
  how,
  children,
}: {
  phone: boolean;
  globe: boolean;
  onGlobe: (globe: boolean) => void;
  dial: { hour: number; phase: SkyPhase; onChange: (hour: number) => void };
  /** The open panel, if any. */
  panel: ControlPanel | null;
  onPanel: (panel: ControlPanel | null) => void;
  /** The "What to draw" switches. */
  draw: ReactNode;
  /** What "How we know this" says. */
  how: ReactNode;
  /** More buttons under the strip, there only when they do something. */
  children?: ReactNode;
}) {
  const button = (name: ControlPanel, icon: ReactNode, label = TITLE[name]) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-expanded={panel === name}
      onClick={() => onPanel(panel === name ? null : name)}
      className="ov-rail-btn"
      data-testid={`controls-${name}`}
    >
      {icon}
    </button>
  );
  const dialFace = <TimeOfDayDial {...dial} />;

  return (
    <div
      role="group"
      aria-label="Map controls"
      // An open panel comes over the phone sheet (z-index 35 in globals.css), which it may reach.
      className={`ov-controls absolute ${panel ? 'z-40' : 'z-30'}`}
      style={{
        top: 'var(--ov-top)',
        right: 'var(--ov-clear-right, var(--ov-right))',
      }}
    >
      {panel && (
        <section
          className="ov-panel ov-panel-strong ov-popover"
          aria-label={TITLE[panel]}
          data-panel={panel}
        >
          <header className="flex shrink-0 items-center justify-between gap-3">
            <h2 className="text-[14px] font-semibold text-[var(--ov-text)]">
              {phone && panel === 'draw' ? 'Map options' : TITLE[panel]}
            </h2>
            <button
              type="button"
              aria-label="Close"
              title="Close"
              onClick={() => onPanel(null)}
              className="ov-icon-btn -mr-2"
            >
              <CloseIcon />
            </button>
          </header>
          <div className="ov-popover-body">
            {panel === 'dial' && (
              <div className="flex items-center gap-4">
                {dialFace}
                <p className="ov-note">
                  Drag the sun round. People sleep, work and travel by it.
                </p>
              </div>
            )}
            {panel === 'draw' && phone && (
              <div className="mb-3 flex items-center justify-between gap-3 border-b border-[var(--ov-divider)] pb-3">
                <div
                  className={TOGGLE_CONTAINER_TW}
                  role="group"
                  aria-label="View mode"
                >
                  <ToggleButton
                    pressed={!globe}
                    onClick={() => onGlobe(false)}
                    label="Map view"
                    title="Flat map"
                  >
                    <MapIcon />
                  </ToggleButton>
                  <ToggleButton
                    pressed={globe}
                    onClick={() => onGlobe(true)}
                    label="Globe view"
                    title="3D globe"
                  >
                    <GlobeIcon />
                  </ToggleButton>
                </div>
                {dialFace}
              </div>
            )}
            {panel === 'draw' && draw}
            {panel === 'draw' && phone && (
              <button
                type="button"
                className="ov-how-link ov-tap"
                onClick={() => onPanel('how')}
                data-testid="controls-how"
              >
                <HelpIcon /> {TITLE.how}
              </button>
            )}
            {panel === 'how' && how}
          </div>
        </section>
      )}
      <div className="flex flex-col items-end gap-2">
        <div className="ov-panel ov-rail">
          {phone ? (
            button('draw', <LayersIcon />, 'Map options')
          ) : (
            <>
              <button
                type="button"
                aria-label={globe ? 'Map view' : 'Globe view'}
                title={globe ? 'Flat map' : '3D globe'}
                onClick={() => onGlobe(!globe)}
                className="ov-rail-btn"
              >
                {globe ? <MapIcon /> : <GlobeIcon />}
              </button>
              {button(
                'dial',
                dial.phase === 'night' ? <MoonIcon /> : <SunIcon />,
              )}
              {button('draw', <LayersIcon />)}
              {button('how', <HelpIcon />)}
            </>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
