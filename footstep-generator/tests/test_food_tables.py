"""The claim tables (food/crops, food/animals) as wholes: what a few places hold, and in what order.

A characterisation pin, taken before the tables were split into packages. A claim edit that moves one of these values is fine:
change the line, and say why in the claim's `source`. A change that only moves code must not touch them.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from food import build  # noqa: E402
from food.model import ERAS  # noqa: E402

FOOD = Path(build.__file__).parent
# The same limit footsteps-web/lib/guards/fileSize.test.ts sets for app source (that check does not read Python).
MAX_SOURCE_BYTES = 25 * 1024

# The order the taxa are written to food.json, claims.csv and the web export.
TAXON_ORDER = """
wheat barley ne_pulses rice millets_ne_asia sorghum pearl_millet african_rice maize potato cassava squash common_bean
sweet_potato taro banana yam sugarcane soybean dog sheep goat cattle zebu pig horse donkey dromedary bactrian llama
guinea_pig chicken water_buffalo turkey reindeer
""".split()

# place: ((lon, lat), "taxon:first era year + confidence (h, m, l)", for every taxon that reaches it by 1900, in table order).
# Presence never retreats, so the first era fixes all 30.
PINNED = {
    "Levant": ((37.5, 32.5), """
        wheat:-8000h barley:-8000h ne_pulses:-8000m sugarcane:700l dog:-10000l sheep:-8000h goat:-8000h cattle:-8000h
        pig:-8000h horse:-1000m donkey:-3000l dromedary:-1000l bactrian:0l chicken:-1000h water_buffalo:-2000l"""),
    "Britain": ((-2.5, 52.5), """
        wheat:-4000h barley:-4000h ne_pulses:-4000h millets_ne_asia:-1000h maize:1600h potato:1600h squash:1600h
        common_bean:1600h soybean:1700h dog:-10000h sheep:-4000l goat:-4000l cattle:-4000l pig:-4000l horse:-1000l
        donkey:0l guinea_pig:1700h chicken:0h turkey:1500h"""),
    "Yangtze": ((112.5, 32.5), """
        wheat:-2000h ne_pulses:-2000l rice:-4000h millets_ne_asia:-8000h sorghum:0l maize:1600h potato:1700h squash:1600h
        common_bean:1600h soybean:-1000h dog:-10000l sheep:-2000l goat:-2000l cattle:-2000l pig:-6000h horse:-1000m
        donkey:-1000l bactrian:0l chicken:-1000h water_buffalo:-1000l"""),
    "central Mexico": ((-97.5, 17.5), """
        wheat:1600h barley:1600h ne_pulses:1600h rice:1600h sorghum:1700h pearl_millet:1700h african_rice:1600h
        maize:-4000h cassava:-4000h squash:-8000h common_bean:0h banana:1500h yam:1600h sugarcane:1600h dog:-8000l
        sheep:1600h goat:1600h cattle:1600h zebu:1900h pig:1600h horse:1600h donkey:1600h chicken:1600h turkey:0h"""),
    "Peru": ((-72.5, -12.5), """
        wheat:1600h barley:1600h ne_pulses:1600h rice:1600h sorghum:1700h pearl_millet:1700h african_rice:1600h
        maize:-4000l potato:-3000h cassava:-5000l squash:-1000l common_bean:-3000h sweet_potato:-2000m banana:1500h
        yam:1600h sugarcane:1600h dog:-8000l sheep:1600h goat:1600h cattle:1600h zebu:1900h pig:1600h horse:1600h
        donkey:1600h llama:-4000h guinea_pig:-3000h chicken:1600h"""),
    "Somalia": ((47.5, 7.5), """
        wheat:-1000l barley:-1000l ne_pulses:-1000l sorghum:-1000l pearl_millet:-1000l maize:1600h potato:1800h
        squash:1600h common_bean:1600h sweet_potato:1600h dog:-4000l sheep:-1000l goat:-1000l cattle:-1000l zebu:-1000l
        pig:500l horse:-1000l donkey:-5000h dromedary:0l chicken:0h"""),
    "south-east Australia": ((147.5, -32.5), """
        wheat:1800h barley:1800h ne_pulses:1800h maize:1800h potato:1800h dog:-1000h sheep:1800h goat:1800h cattle:1800h
        pig:1800h horse:1800h donkey:1800h dromedary:1800h chicken:1800h water_buffalo:1800h"""),
    "New Zealand": ((172.5, -42.5), """
        sweet_potato:1200l taro:1300l dog:1200l cattle:1900h horse:1900h"""),
}


def held(lon: float, lat: float) -> str:
    """Every taxon that reaches the point by the last era, as PINNED writes it."""
    out = []
    for t in build.TAXA:
        i = build.first_era(t.arrival_ka(lon, lat))
        if i is not None:
            out.append(f"{t.id}:{ERAS[i]}{str(t.confidence_at(lon, lat))[0]}")
    return " ".join(out)


def test_no_food_module_grows_past_the_source_size_limit():
    """The claim tables were two files of 44 KB. Past the limit, split by what changes together (food/crops, food/animals)."""
    sizes = {str(p.relative_to(FOOD)): p.stat().st_size for p in FOOD.rglob("*.py")}
    assert len(sizes) > 15  # the walk found the package and its tables
    assert {name: size for name, size in sizes.items() if size > MAX_SOURCE_BYTES} == {}


def test_the_taxa_are_written_in_the_same_order():
    assert [t.id for t in build.TAXA] == TAXON_ORDER


def test_pinned_places_hold_the_same_domesticates_from_the_same_years():
    for place, ((lon, lat), expected) in PINNED.items():
        assert held(lon, lat) == " ".join(expected.split()), place
