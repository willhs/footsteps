## [2026-12-13] fix | 3D person dresses herders and town people by their own way of life

`lib/avatarSpec.ts` read the wardrobe's way of life from `Person.groupKind` with its own table (0 forager, 1 farmer, 2 herder),
but the kinds are Band 0, Village 1, Glow 2, Camp 3: herding camps dressed as foragers and town people as herders. It now goes
through the map's `WAY_OF_KIND` (`wardrobeWay`). The wardrobe has no town rows, so town people take the farmers' (woven cloth);
see [avatar](ops/avatar.md). A test covers all four kinds.
