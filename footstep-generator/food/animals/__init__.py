"""Domestic animals: centres, first dates and spread fronts, each with a source.

Same conventions as food/crops. Sources: Larson & Fuller 2014 Annu Rev Ecol Evol Syst 45:115; Larson et al.
2014 PNAS 111:6139; Zeder 2008 PNAS 105:11597; Zeder et al. 2006 (eds.) Documenting Domestication.
Audit of 2026-11-19 (docs/ops/food.md, "Verification pass"): "checked" claims have their figure read in
the source's abstract or text, with a DOI or URL in `source`; a dated claim that is not checked says why
in `unverified=`; fronts and historic arrivals carry the default reason (model.NOT_VERIFIED_DEFAULT).
Animals reach islands and the Americas with people, so many fronts follow the human dispersals
(Austronesian, Bantu, Columbian exchange). Presence means the animal was kept, not that it was common.

One file per way of keeping them; ANIMALS below lists every one. Fronts shared by several are in fronts.py.
"""

from __future__ import annotations

from food.animals.herds import CATTLE, GOAT, SHEEP, WATER_BUFFALO, ZEBU
from food.animals.household import CHICKEN, DOG, GUINEA_PIG, PIG, TURKEY
from food.animals.pack import BACTRIAN, DONKEY, DROMEDARY, HORSE, LLAMA, REINDEER
from food.model import Taxon

# The order of the taxa in food.json, claims.csv and the web export (tests/test_food_tables.py).
ANIMALS: tuple[Taxon, ...] = (
    DOG, SHEEP, GOAT, CATTLE, ZEBU, PIG, HORSE, DONKEY, DROMEDARY, BACTRIAN, LLAMA, GUINEA_PIG, CHICKEN, WATER_BUFFALO,
    TURKEY, REINDEER,
)
