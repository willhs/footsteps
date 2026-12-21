## [2026-12-21] update | AGENTS.md slimmed to the 8 KB budget

Every Manager job loads `AGENTS.md` (`.gent/rules.md`) whole, and Manager warns above 8 KB; it was 24.7 KB. The per-subsystem
architecture detail and the data-coverage paragraph moved, unchanged, to [architecture](ops/architecture.md); `AGENTS.md`
keeps a short map and a pointer. The local setup commands and HYDE download notes it repeated from the README are gone
from it (the README keeps them). It is now 6.1 KB.
