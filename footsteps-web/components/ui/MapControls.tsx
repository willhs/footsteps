'use client';

// The map controls (docs/design/hud.md): a strip of icons, top right, each opening one small panel beside it. On a phone the strip is a
// single button whose panel holds them all. Which panels and buttons there are: components/footsteps/mapControls.tsx.
import { Fragment, useRef, type ReactNode } from 'react';
import Dismissable from './Dismissable';
import { CloseIcon, GlobeIcon, MapIcon } from './icons';
import ToggleButton, { TOGGLE_CONTAINER_TW } from './ToggleButton';

/** A panel behind an icon of the strip. */
export interface ControlPanel<Name extends string> {
  name: Name;
  title: string;
  icon: ReactNode;
  body: ReactNode;
  /** How wide the panel opens (a Tailwind width class), but on a phone, where it spans the screen. */
  width: string;
  /** On a phone, the panel the one button opens; the others show in it, as their `phoneFace` or a link. */
  phoneMenu?: boolean;
  phoneFace?: ReactNode;
}

const PHONE_MENU_TITLE = 'Map options';

/** The open panel. It scrolls inside, above the time bar (on a phone, under the one button), so its Close is always on screen. */
const POPOVER =
  'flex flex-col gap-[8px] px-[16px] pt-[8px] pb-[14px] max-h-[calc(100dvh-var(--ov-top)-var(--ov-timeline-h)-8px)] ' +
  'phone:max-h-[calc(100dvh-var(--ov-top)-var(--ov-bottom)-var(--ov-phone-controls))] phone:w-[min(320px,calc(100vw-var(--ov-left)-var(--ov-right)))]';

const POPOVER_BODY =
  'min-h-0 -mr-[8px] pr-[8px] overflow-y-auto overscroll-contain [scrollbar-width:thin] [scrollbar-color:var(--ov-scroll-thumb)_transparent]';

export default function MapControls<Name extends string>({
  phone,
  globe,
  onGlobe,
  panel,
  onPanel,
  panels,
  children,
}: {
  phone: boolean;
  globe: boolean;
  onGlobe: (globe: boolean) => void;
  /** The open panel, if any. */
  panel: Name | null;
  onPanel: (panel: Name | null) => void;
  /** Every panel, in the strip's order. */
  panels: readonly ControlPanel<Name>[];
  /** More buttons under the strip, there only when they do something. */
  children?: ReactNode;
}) {
  const open = panels.find(({ name }) => name === panel);
  const menu = phone && open?.phoneMenu;
  const box = useRef<HTMLElement>(null);
  const button = ({ name, icon }: ControlPanel<Name>, label: string) => (
    <button
      key={name}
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

  return (
    <div
      role="group"
      aria-label="Map controls"
      // An open panel comes over the phone sheet (z-index 35 in PhoneSheet.css), which it may reach.
      // On a phone the panel hangs under the one button. `ov-controls` is a name for proof scripts, not a style.
      className={`ov-controls absolute flex items-start gap-[8px] phone:flex-col-reverse phone:items-end ${open ? 'z-40' : 'z-30'}`}
      style={{
        top: 'var(--ov-top)',
        right: 'var(--ov-clear-right, var(--ov-right))',
      }}
    >
      {open && (
        <section
          ref={box}
          tabIndex={-1}
          className={`ov-panel ov-panel-strong outline-none ${POPOVER} ${open.width}`}
          aria-label={open.title}
          data-panel={open.name}
        >
          <Dismissable onClose={() => onPanel(null)} box={() => box.current} at={open.name} />
          <header className="flex shrink-0 items-center justify-between gap-3">
            <h2 className="text-[14px] font-semibold text-[var(--ov-text)]">
              {menu ? PHONE_MENU_TITLE : open.title}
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
          <div className={POPOVER_BODY}>
            {menu && (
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
                {panels.map(({ name, phoneFace }) => (
                  <Fragment key={name}>{phoneFace}</Fragment>
                ))}
              </div>
            )}
            <Fragment key={open.name}>{open.body}</Fragment>
            {menu &&
              panels
                .filter((other) => !other.phoneMenu && !other.phoneFace)
                .map(({ name, icon, title }) => (
                  <button
                    key={name}
                    type="button"
                    className="ov-how-link ov-tap"
                    onClick={() => onPanel(name)}
                    data-testid={`controls-${name}`}
                  >
                    {icon} {title}
                  </button>
                ))}
          </div>
        </section>
      )}
      <div className="flex flex-col items-end gap-2">
        <div className="ov-panel ov-rail">
          {phone ? (
            panels
              .filter((it) => it.phoneMenu)
              .map((it) => button(it, PHONE_MENU_TITLE))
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
              {panels.map((it) => button(it, it.title))}
            </>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
