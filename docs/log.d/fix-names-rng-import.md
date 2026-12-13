## [2026-12-13] fix | Main CI green again: names.ts imports rng from ./rng

The /simplify job moved `rng` from lib/avatar.ts to lib/rng.ts, but lib/names.ts still imported it from ./avatar, so CI's type check failed on main from be3e7b8 and every deploy since was skipped. names.ts now imports from ./rng. Steady task b0c3641a.
