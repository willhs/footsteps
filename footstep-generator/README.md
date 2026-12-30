# Footstep Generator

The Python data pipeline behind Footsteps. Each script builds one dataset the web app reads (people images, Earth images,
habitat lookups, past water, ice, food, fauna, the anthropology atlas...). [`docs/architecture.md`](../docs/architecture.md)
describes each one and names its ops doc in `docs/ops/`.

## People and the map

- `grid_image.py`: one HYDE 3.5 population-density grid per year → a small lossless WebP (`data/tiles/grid/`).
- `prehistory_population.py`: the modelled population before HYDE, 100,000–11,000 BCE, in the same encoding.
- `compare_published_totals.py`: that model against the published estimates the repo cites (prints a table, changes nothing).
- `provenance.py`: `Source` and `Guess`, the basis declared beside each number of the model.
- `claims_check.py` (+ `claim_checks/`): sources, dates, places and contradictions in the hand-written fact files
  (`claims_baseline.json`). Its `CHECKS` table lists each check and what it is for; each is a module in `claim_checks/`
  with its own `tests/test_claim_<name>.py`.
- `script_glyphs.py` (+ `glyphs/`): the sign tables and fonts that write names in old scripts.
- `input_errors.py`: the shape of an error about an input: file, entry, what is wrong, the fix.
- `modern_population.py`: people after 1900 from GHS-POP, scaled to UN WPP.
- `hyde_climate_spread.py`, `holocene_shares.py`, `world_corrections.py`: cited corrections and the climate-adjusted spread.
- `terrain_image.py`, `terrain_tiles.py`: the Earth image per era and the close-in photo pyramid.
- `habitat_lookup.py`, `climate_series.py`, `water_distance.py`, `site_terrain.py`, `rivers_asset.py`: model inputs for the hover
  card and for placing groups.
- `ice_sheets.py`, `past_water*.py`: dated ice margins and past-water scenarios.
- `other_humans_bands.py`, `ground_images.py`, and the packages `anthropology/`, `fauna/`, `food/`, `evidence/`, `avatar/`,
  `other_humans/`, `prehistory/`.

## Tests

```bash
poetry run pytest footstep-generator -q   # from the repository root
```

The old Dots pipeline (MBTiles/PMTiles vector tiles with levels of detail) was retired on 2026-12-10.
