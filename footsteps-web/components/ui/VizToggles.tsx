'use client';

import type { ReactNode } from 'react';
import ToggleButton, { TOGGLE_CONTAINER_TW } from './ToggleButton';
import ControlRow from './ControlRow';
import { GlobeIcon, MapIcon } from './icons';

interface VizTogglesProps {
  is3DMode: boolean;
  onModeChange: (is3D: boolean) => void;
  className?: string;
  /** Extra rows (use ControlRow) appended to the panel. */
  children?: ReactNode;
}

/** The map controls panel (top right): one surface, one labelled row per setting. */
export default function VizToggles({
  is3DMode,
  onModeChange,
  className,
  children,
}: VizTogglesProps) {
  return (
    <div
      role="group"
      aria-label="Map controls"
      className={`ov-panel flex flex-col gap-2 p-2 sm:min-w-[232px] sm:p-3 ${className || ''}`}
    >
      <ControlRow label="View">
        <div className={TOGGLE_CONTAINER_TW} role="group" aria-label="View mode">
          <ToggleButton pressed={!is3DMode} onClick={() => onModeChange(false)} label="Map view" title="Flat map">
            <MapIcon />
          </ToggleButton>
          <ToggleButton pressed={is3DMode} onClick={() => onModeChange(true)} label="Globe view" title="3D globe">
            <GlobeIcon />
          </ToggleButton>
        </div>
      </ControlRow>

      {children}
    </div>
  );
}
