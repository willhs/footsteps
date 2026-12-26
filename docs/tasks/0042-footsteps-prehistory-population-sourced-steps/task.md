---
id: task-0042
type: spec
purpose: "Make prehistory_population.py readable as named steps from evidence to number, with a source or an admitted guess behind every number"
tags: [population, prehistory, provenance]
related: ["../../ops/prehistory-population.md", "../../research/0002-pre-hyde-population-model/research.md"]
created: 2026-12-27
updated: 2026-12-27
---

# Prehistory population: clear steps, and a source for each number

## Goal

A reader can follow `footstep-generator/prehistory_population.py` from published evidence to the people on the map, one named
step at a time, and a test fails when a number has neither a source nor an admission that it is our guess.

## Context

The file decides how many people the map shows for 100,000-11,000 BCE. Today the steps are listed in its docstring, but the code
runs several of them inside `Model.step`. Some numbers sit bare in formulas, and the notes on the world curve do not say which
of its 18 figures are published and which we chose.

Vision alignment: `docs/philosophy/vision.md` (measured vs modelled vs imagined).

## Scope

### Must Do
- Each step a named function that states its input, output and source.
- Every number in the file, and every number the model reads from `prehistory/arrivals.yaml`, names a source or is marked a guess.
- A check that fails when one has neither, itself tested on bad examples.
- The output compared with the published estimates the repo already cites, with every miss listed for Will.

### Won't Do
- Change any number, image or total. Rebuild or upload the published data.
- Look for new estimates. Only those already cited in the repo are used.
- Touch files owned by specs marked `offload: work`, or `AGENTS.md`, `CLAUDE.md`, `.claude`, `.github/workflows`.

## Constraints

- Output byte for byte the same: all 90 images and `totals.json`, plus the `early` and `late` date columns.
- `hyde_climate_spread.py`, `other_humans_bands.py`, `compare_timmermann2016.py` and research scripts import this module; what they use keeps its name.

## References

- Steady task: fb056ec2-0876-4af2-99e2-3495dcc0c29e
- `docs/ops/prehistory-population.md`; research 0002, 0005, 0009, 0016, 0017, 0034

## Success Criteria

- [ ] Named steps from evidence to number
- [ ] A check that every constant has a source or is marked as a guess
- [ ] Output identical, and gaps from published ranges listed
