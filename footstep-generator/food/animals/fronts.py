"""Spread fronts that sheep, goats and cattle travel on together."""

from __future__ import annotations

from food import regions as R
from food.model import D, F, claim
from food.sources import ZEDER08

HOLL09 = "Holl 2009 C R Geoscience 341:703 doi:10.1016/j.crte.2009.04.005"
HJELLE06 = "Hjelle, Hufthammer & Bergsvik 2006 Environ Archaeol 11:147 doi:10.1179/174963106x123188"
NORDQVIST20 = "Nordqvist & Heyd 2020 Proc Prehist Soc 86:65 doi:10.1017/ppr.2020.9"


def caprine_europe(what: str) -> tuple:
    """Sheep and goats travel with the Neolithic package into Europe (a little ahead of crops on the Mediterranean)."""
    return (
        claim(9.5, R.ANATOLIA_C, F, f"{what}: central Anatolia ~9.5 ka; recalled"),
        claim(8.7, R.GREECE_BALKANS, F, f"{what}: Greece and the Balkans ~8.7-8.5 ka; recalled"),
        claim(8.0, R.W_MEDITERRANEAN, F, f"{what}: Italy, S France, Iberia (Impressed/Cardial Ware) ~8-7.5 ka; {ZEDER08}, recalled"),
        claim(7.5, R.CENTRAL_EUROPE, F, f"{what}: LBK ~7.5 ka; recalled"),
        claim(7.0, R.ATLANTIC_FRANCE, F, f"{what}: Atlantic France ~7 ka; recalled"),
        claim(6.0, R.BRITAIN_IRELAND, F, f"{what}: Britain and Ireland ~6 ka; recalled"),
        claim(5.9, R.S_SCANDINAVIA, F, f"{what}: southern Scandinavia ~5.9 ka; recalled"),
        claim(4.0, R.N_FENNOSCANDIA, F, f"{what}: northern Fennoscandia, low confidence; recalled"),
    )


def herd_fillins(what: str) -> tuple:
    """Sheep, goats and cattle where the table had no herd animal although herding is attested (research 0027): the Atlantic
    Sahara, the Somali Horn, the Caucasus, the Volga forest zone and the Russian north, western Norway, the Low Countries."""
    return (
        claim(3.5, R.ATLANTIC_SAHARA, F, f"{what}: Mauritanian Adrar and Western Sahara ~3.5 ka, a little after the sheep-goat and cattle herders of Dhar Tichitt (~4-2.3 ka BP; {HOLL09}, abstract); the Adrar date itself recalled"),
        claim(3.0, R.HORN_SOMALIA, F, f"{what}: Somalia ~3 ka, with the herders of the Ethiopian highlands and Turkana to the west; recalled, low confidence"),
        claim(8.0, R.SOUTH_CAUCASUS, F, f"{what}: South Caucasus (Shulaveri-Shomu culture) ~8 ka, as for its crops; recalled"),
        claim(6.5, R.CAUCASUS, F, f"{what}: north of the Caucasus and round the north Caspian ~6.5 ka, later than to the south; recalled, low confidence"),
        claim(4.5, R.FATYANOVO_VOLGA, F, f"{what}: the Volga-Oka forest zone ~4.5 ka with the Fatyanovo-Balanovo culture (c. 2900-2050 BC), which 'introduced animal husbandry' to the Upper and Middle Volga ({NORDQVIST20}, abstract; the animals are named in secondary summaries only)"),
        claim(4.8, R.NW_RUSSIA_BALTIC, F, f"{what}: the Baltic states, Pskov and Novgorod ~4.8 ka with Corded Ware, whose roots lie in the southern Baltic, Belarus and northern Ukraine and which carried 'animal husbandry' east ({NORDQVIST20}, abstract); recalled for the date"),
        claim(0.8, R.RUSSIA_NORTH, F, f"{what}: Vologda, the Northern Dvina and the Komi lands ~1150 CE onward, with Novgorod's settlers; recalled, low confidence"),
        claim(4.5, R.WEST_NORWAY, D, f"{what}: western Norway, the earliest domestic animal bones (cattle, sheep and goats in rock-shelters) in the Middle Neolithic B, 2600-2200 cal BC ({HJELLE06}, abstract: 'bones of cattle, sheep and goats in three rock-shelters'); the abstract does not name the sites, so the Bergen coast is inferred", checked=True),
        claim(6.0, R.LOW_COUNTRIES, F, f"{what}: the Dutch and Flemish coast ~6-5.5 ka (Swifterbant and the Funnel Beaker edge); recalled"),
    )
