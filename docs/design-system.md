---
id: design-system
type: reference
purpose: "Practical UI rules for building screens that match the design philosophy (data-driven minimalism, time-first); last revised 2025-09, text and icon rules added 2026-11-28, so check against the app before relying on it"
---

# Footsteps of Time: Design System (Practical Guide)

Simple, action-oriented rules for building UI that matches our philosophy. Use this as the source of truth for agents and contributors.

See also: docs/philosophy/design-philosophy.md

---

## Principles (build by these)

- **Data ink in every data viz**: Wherever data is shown (counter, legends, panels, charts), every mark communicates data (Tufte). Remove decoration that doesn't explain human presence.
- **Realism up close**: The map looks like the real place as you zoom in; people can stay symbols far out. No invented overlays without a source.
- **Short text, icons for imagery**: A word or two plus an icon; sources, methods and caveats behind ⓘ.
- **Time-first**: Dragging should feel like controlling time itself; the slider is the hero interaction.
- **Anti-duck principle**: Interface becomes invisible; users see humanity spreading, not UI elements.
- **Immediate impact**: First 3 seconds should convey the scale of human expansion across deep time.
- **Performance-first**: Maintain 60fps on target hardware (MacBook M3, iPhone 12+).
- **Progressive disclosure**: Show what's ready, load the rest; zoom reveals more detail.
- **Historical empathy**: Each dot represents real people living their lives.

---

## Design Tokens (minimal set)

Define or reference these tokens. Prefer Tailwind utilities on the part's own elements. When several parts share a style, or utilities cannot say it, write it under `@layer components` in a `.css` file beside its owner (`components/ui/panel.css`, `components/ui/PhoneSheet.css`) and `@import` that from `footsteps-web/app/globals.css`, which holds only page defaults and shared colours and sizes. `lib/guards/styles.test.ts` fails on a class rule in `globals.css`, a `.css` file it does not import, or a rule nothing uses. The shared values in use are the `--ov-*` variables there; the lists below are older.

Colors

```css
:root {
  /* Core */
  --background: #0a0a0a;     /* Space/time backdrop */
  --foreground: #ededed;     /* Default text */

  /* Semantic colors */
  --color-time: #0ea5e9;     /* Time slider, active states, current year */
  --color-accent: #38bdf8;   /* Highlights, selected, secondary time elements */
  --color-human: #f97316;    /* Population dots (warmth = life) */

  /* States */
  --color-muted: #94a3b8;    /* Labels, tertiary text */
  --color-success: #10b981;
  --color-warn: #f59e0b;
  --color-error: #ef4444;

  /* Surfaces */
  --glass-bg: rgba(0, 0, 0, 0.4);
  --glass-border: rgba(148, 163, 184, 0.3);
}
```

Type & spacing

```css
:root {
  --font-stack: Arial, Helvetica, sans-serif;
  --text-lg: 18px;     /* headings */
  --text-md: 14px;     /* body */
  --text-sm: 12px;     /* secondary */
  --text-xs: 10px;     /* dense labels */

  --radius-md: 8px;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 16px;
  --space-4: 24px;
  --space-5: 32px;
}
```

Layers

```css
:root {
  --z-base: 0;        /* globe + viz */
  --z-secondary: 10;  /* minor controls */
  --z-controls: 20;   /* view toggles */
  --z-overlay: 30;    /* data overlays */
  --z-slider: 40;     /* time slider */
  --z-critical: 50;   /* toasts/errors */
}
```

Breakpoints

- Mobile: < 640px
- Tablet: 640–1024px
- Desktop: > 1024px

---

## Patterns (copy these)

Panel (everything floating over the map): the `ov-panel` class, `footsteps-web/components/ui/panel.css`.

Text hierarchy

```css
@layer components {
  .text-body { font-size: var(--text-md); font-weight: 400; color: var(--foreground); }
  .text-dim  { font-size: var(--text-sm); font-weight: 400; color: var(--color-muted); }
}
```

Time slider (hero control)

- Keep visible, fixed bottom, `z-index: var(--z-slider)`.
- Track: 8px height; rail muted; track gradient `--color-time → --color-accent`.
- Handle: 28px circular, high-contrast ring, hover scale ≤ 1.1.
- Labels: 12px default; 10px on mobile; use accent for milestones/current.

The bar is drawn by `footsteps-web/components/ui/TimeBar.tsx`.

---

## Text and Icons

- Labels: a word or two plus an icon, not a sentence.
- Sources, methods and caveats go behind ⓘ, not inline.
- Icons: always `<Icon name>` / `iconGlyph(name)` with a name in `ICON_GLYPHS` (`footsteps-web/lib/icons.ts`); no raw emoji in UI code (a guard test fails on it). See `docs/design/icons.md`.
- Uncertainty: no ranges or caveats in the default view; the "How we know this" panel (the **?**) explains it.
- Culture and language: for now, only where a cited source supports it.

---

## Interaction Rules

- Time-first: Scrubbing is instant; precompute/cache where possible.
- Progressive disclosure: show more detail with zoom/hover; avoid clutter at rest.
- Gentle feedback: use transform/opacity; prefer subtle glow over heavy shadows.
- No spinners for scrubbing: use skeletons/opacity fades; never block the slider.
- Pointer + keyboard: arrow keys nudge year; Home/End jump to bounds.

---

## Accessibility

- Contrast: meet WCAG AA for text and critical UI.
- Focus: visible focus ring on interactive elements (including slider handle).
- Touch targets: min 40×40px for primary controls.
- Motion: respect reduced-motion; disable non-essential animations.
- Labels: aria labels for slider, overlays, and toggles.

---

## Performance (non‑negotiables)

- **60fps target**: Maintain smooth interaction on MacBook M3 and iPhone 12+; throttle updates using `requestAnimationFrame`.
- **Layer optimization**: Memoize expensive layer creation; use stable references to prevent deck.gl recreation.
- **LOD system**: Automatic Level-of-Detail based on zoom (4 tiers: Regional→Subregional→Local→Detailed).
- **Progressive rendering**: Hard limit of 35k dots for target hardware; use viewport culling.
- **Cache-first data**: Map-based request deduplication; aggressive HTTP caching with ETag support.
- **Minimal assets**: Arial font stack only; no custom fonts to avoid loading delays.
- **GPU-optimized animations**: Only `transform`/`opacity`; avoid layout thrash.

---

## Implementation Rules (for agents)

- Tailwind-first: prefer utilities; custom CSS only in `@layer components`.
- Tokens-only: use variables above; do not invent new colors without discussion.
- Components: functional, typed props, stable keys; no inline style duplication.
- Names: `PascalCase.tsx` for components; colocate tests as `*.test.tsx`.
- Slider: do not change size/position without a strong reason.

---

## Do / Don’t

Do

- Use `ov-panel` for overlays and the time bar.
- Keep tooltips concise: name, year, population; defer detail to overlays.
- Gate complexity behind zoom/hover; keep default view clean.

Don’t

- Add decorative gradients, borders, or fonts.
- Animate properties that cause layout (width/height/top/left).
- Obscure the slider or move it behind other UI.
- Introduce new colors or sizes ad hoc.
- Add symbolic overlays or invented elements with no source behind them.

---

## Quick Checklist (before PR)

- Uses tokens and `@layer components` only; Tailwind elsewhere.
- Slider remains smooth at 60fps while scrubbing.
- Keyboard accessible and visible focus on all controls.
- Contrast checks pass; mobile labels readable.
- No new colors/fonts; z-index follows the strategy above.

---

This design system is intentionally small: it aligns with our philosophy and gives agents just enough to build consistent, fast UIs without ornament. When in doubt, remove UI and show the data.
