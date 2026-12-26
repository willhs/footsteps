// The 3D figure in the person card (`?avatar=3d`, docs/ops/avatar.md): three.js, loaded only with the flag (never in the
// first load: overlays/avatarLazy.ts). One small WebGL canvas per open card, which gives its GPU context back when the card
// closes.
//
// This joins three parts: building the person (avatarBuild.ts), moving them (avatarMove.ts) and drawing them
// (avatarStage.ts). Each registers what it makes on one list (avatarRelease.ts), which closing the card gives back.
import type { AvatarSpec } from '@/lib/avatarSpec';
import { STILL_SECONDS } from '@/lib/still';
import { buildPerson, loadParts } from './avatarBuild';
import { movePerson } from './avatarMove';
import { releaseList } from './avatarRelease';
import { createStage } from './avatarStage';

export const AVATAR_REQUESTED = 'footsteps:avatar-requested';
export const AVATAR_FIRST_FRAME = 'footsteps:avatar-first-frame';

export type AvatarView = {
  /** Resolves with ms from mount to the first drawn frame. */
  firstFrame: Promise<number>;
  dispose: () => void;
};

/** Draws `spec` into `canvas` until disposed. `still`: one fixed frame (no idle, no glances), redrawn only on input. */
export function mountAvatar(canvas: HTMLCanvasElement, spec: AvatarSpec, { still, stillAt = STILL_SECONDS }: { still: boolean; stillAt?: number }): AvatarView {
  const t0 = performance.now();
  performance.mark(AVATAR_REQUESTED);
  const releases = releaseList();
  const stage = createStage(canvas, { still, figureHeight: spec.height }, releases);

  const firstFrame = new Promise<number>((resolve, reject) => {
    loadParts(spec)
      .then((parts) => {
        if (releases.released) return; // closed while the files were on their way: build nothing
        const person = buildPerson(parts, spec, releases);
        stage.show(person.figure, movePerson(person, spec, { still, stillAt }, releases));
        performance.mark(AVATAR_FIRST_FRAME);
        resolve(performance.now() - t0);
      })
      .catch((e) => {
        if (!releases.released) reject(e);
      });
  });

  return { firstFrame, dispose: releases.release };
}
