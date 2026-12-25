"""Crops: domestication centres, first dates, and spread fronts, each with a source.

Dates are calibrated ka BP (thousands of years before 1950). Where a source gave a range the
claim uses a round figure inside it and the range is in the text.

Audit of 2026-11-19 (docs/ops/food.md, "Verification pass"): every origin and every other dated
claim was looked up. A `checked=True` claim has its figure read in the source's abstract or text,
with the DOI or URL in `source`; a dated claim that is not checked says why in `unverified=`
(test_food.py enforces both). Spread fronts (Basis.FRONT) are estimates for a region, not site
dates, and historic arrivals are well-known written-record dates; both carry a default reason
(model.NOT_VERIFIED_DEFAULT) instead of a per-claim one. Where the literature disputes a date the
note says so, and a claim the audit changed says what the table had before.

One file per group of crops that share fronts or a homeland; CROPS below lists every one.
"""

from __future__ import annotations

from food.crops.americas import CASSAVA, COMMON_BEAN, MAIZE, POTATO, SQUASH, SWEET_POTATO
from food.crops.asia_africa import AFRICAN_RICE, MILLETS_NE_ASIA, PEARL_MILLET, RICE, SORGHUM, SOYBEAN
from food.crops.near_east import BARLEY, NE_PULSES, WHEAT
from food.crops.tropics import BANANA, SUGARCANE, TARO, YAM
from food.model import Taxon

# The order of the taxa in food.json, claims.csv and the web export (tests/test_food_tables.py).
CROPS: tuple[Taxon, ...] = (
    WHEAT, BARLEY, NE_PULSES, RICE, MILLETS_NE_ASIA, SORGHUM, PEARL_MILLET, AFRICAN_RICE, MAIZE, POTATO, CASSAVA,
    SQUASH, COMMON_BEAN, SWEET_POTATO, TARO, BANANA, YAM, SUGARCANE, SOYBEAN,
)
