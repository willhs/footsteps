"""Sheep, goats and cattle (with zebu and water buffalo): the herds on grazing land."""

from __future__ import annotations

from food import regions as R
from food.animals.fronts import caprine_europe, herd_fillins
from food.exchange import old_world_to_americas
from food.model import D, F, H, Taxon, claim
from food.sources import LARSON, NPS_PANIOLO, TE_ARA, TE_ARA_UNREAD, ZEDER08

SHEEP = Taxon(
    "sheep", "Sheep", "animal", "livestock", "Southeast Anatolia and the Zagros (Ovis orientalis)", (
        claim(10.5, R.NEAR_EAST, D, ZEDER08 + " (text): caprine management in SE Anatolia at ca. 10,500 BP; sheep and goats brought under domestication between the northern Zagros and SE Anatolia ca. 11,000-10,500 BP; possible sheep management in NE Iraq ~12,000 BP", origin=True, checked=True),
        claim(7.0, R.MAGHREB, F, "sheep and goats: Maghreb ~7.5-7 ka (Cardial influence in Morocco); recalled"),
        claim(6.0, R.ARABIA, F, "sheep and goats: Arabia ~6-5.5 ka; recalled"),
        claim(4.5, R.CENTRAL_ASIA_OASES, F, "sheep and goats: Central Asian oases and steppe ~5-4.5 ka; recalled"),
        claim(1.08, R.ICELAND, H, "sheep, goats, cattle, pigs, horses to Iceland with the Norse settlement, 874 CE; recalled"),
        claim(0.51, R.AZORES, H, "sheep to the Azores with the Portuguese settlement, from 1439 CE; recalled"),
        *caprine_europe("sheep"),
        *herd_fillins("sheep"),
        claim(7.5, R.EGYPT_NILE, F, "sheep: Egypt/Nile and the Sahara ~7.5-7 ka; recalled"),
        claim(7.0, R.SAHARA, F, "sheep and goats: green Sahara pastoralism ~7 ka; recalled"),
        claim(8.0, R.IRAN_TURKMEN, F, "sheep: Iranian plateau ~9-8 ka; recalled"),
        claim(8.0, R.INDUS, D, "sheep: Mehrgarh ~8 ka; recalled", unverified="Mehrgarh animal dates (Meadow) are in books; no abstract found"),
        claim(6.0, R.KAZAKH_STEPPE, F, "sheep: Central Asian steppe ~6-5 ka; recalled"),
        claim(5.0, R.NW_CHINA, D, "sheep: Gansu ~5.6-4.5 ka (Dodson; Flad); recalled", unverified="the Dodson and Flad papers found (doi:10.1016/j.quascirev.2013.04.021, doi:10.1177/0959683609358914) are about wheat; no sheep date was read"),
        claim(4.5, R.MONGOLIA, F, "sheep: Mongolia ~4.5 ka (Afanasievo, Chemurchek); recalled"),
        claim(4.0, R.NORTH_CHINA, F, "sheep: north China ~4.5-4 ka; recalled"),
        claim(4.5, R.TURKANA, D, "sheep and goats: Lake Turkana ~4.5 ka with cattle (Gifford-Gonzalez); recalled", unverified="Turkana herder dates (Gifford-Gonzalez, Marshall) recalled; no source read"),
        claim(3.0, R.ETHIOPIA, F, "sheep: Ethiopian highlands ~4-3 ka; recalled"),
        claim(2.2, R.KHOE_CAPE, D, "sheep: Namibia and the Western Cape ~2.1-2 ka, brought by Khoe herders (Sadr 2008); recalled", unverified="Sadr 2008 recalled; no source read"),
        claim(1.7, R.SOUTH_AFRICA, F, "sheep: eastern South Africa ~1.7 ka; recalled"),
        claim(1.5, R.MADAGASCAR, F, "sheep: Madagascar; recalled, low confidence"),
        *old_world_to_americas(what="sheep", australia=0.16),
    ), "",
)


GOAT = Taxon(
    "goat", "Goat", "animal", "livestock", "Zagros mountains (Capra aegagrus)", (
        claim(10.2, R.NEAR_EAST, D, "Zeder & Hesse 2000 Science 287:2254 doi:10.1126/science.287.5461.2254 (abstract): initial goat domestication in the Zagros highlands of western Iran at 10,000 cal BP; " + ZEDER08 + " (text): sheep and goats domesticated ca. 11,000-10,500 BP between the northern Zagros and SE Anatolia. 10.2 ka sits between them", origin=True, checked=True),
        claim(1.08, R.ICELAND, H, "goats to Iceland, 874 CE; recalled"),
        claim(0.51, R.AZORES, H, "goats to the Azores with the Portuguese settlement, from 1439 CE; recalled"),
        *caprine_europe("goat"),
        *herd_fillins("goat"),
        claim(7.5, R.EGYPT_NILE, F, "goat: Nile ~7.5-7 ka; recalled"),
        claim(7.0, R.SAHARA, F, "goat: green Sahara ~7 ka; recalled"),
        claim(8.0, R.IRAN_TURKMEN, F, "goat: Iranian plateau; recalled"),
        claim(8.0, R.INDUS, D, "goat: Mehrgarh ~8-9 ka; recalled", unverified="Mehrgarh animal dates (Meadow) are in books; no abstract found"),
        claim(5.0, R.NW_CHINA, F, "goat: Gansu ~5 ka; recalled"),
        claim(4.0, R.NORTH_CHINA, F, "goat: north China ~4 ka; recalled"),
        claim(4.5, R.TURKANA, F, "goat: Lake Turkana ~4.5 ka; recalled"),
        claim(3.0, R.ETHIOPIA, F, "goat: Ethiopia ~4-3 ka; recalled"),
        claim(2.2, R.KHOE_CAPE, F, "goat: southern Africa ~2 ka; recalled"),
        claim(7.0, R.CENTRAL_SUDAN_NILE, F, "goat: the Khartoum Neolithic ~7-6 ka; recalled"),
        claim(3.8, R.LAKE_CHAD_BASIN, F, "goat: Lake Chad (Gajiganna) ~3.8 ka; recalled"),
        claim(4.0, R.SAHEL_W, F, "goat: West African Sahel ~4 ka; recalled"),
        claim(3.5, R.W_AFRICA_FOREST, F, "goat: West African dwarf goats at Kintampo ~3.6 ka (Stahl 1993); recalled"),
        claim(2.0, R.CONGO_BASIN, F, "goat: the Congo basin with Bantu farmers ~2 ka; recalled, low confidence"),
        claim(1.7, R.SOUTH_AFRICA, F, "goat: South Africa with Bantu farmers ~1.7 ka; recalled"),
        claim(0.172, R.HAWAII, H, f"goats to Hawaii: 'In 1778 Captain James Cook brought both goats and pigs with him to Hawai'i to use as food and gifts' ({NPS_PANIOLO})", checked=True),
        *old_world_to_americas(what="goat", australia=0.16),
    ), "",
)


CATTLE = Taxon(
    "cattle", "Cattle (taurine)", "animal", "livestock", "Upper Euphrates / SE Anatolia (from the aurochs); African taurines contested", (
        claim(10.3, R.NEAR_EAST, D, "Bos taurus: initially domesticated 'somewhere in the upper Euphrates Valley between ca. 11,000 and 10,000 B.P.' (" + ZEDER08 + ", text); " + LARSON + " (text): sheep, goats and cattle between 10,500 and 10,000 BP. The site is unsettled (Cafer Hoyuk, Cayonu): Cayonu has small 'domestic' cattle only in the middle PPNB (Arbuckle & Kassebaum, https://pmc.ncbi.nlm.nih.gov/articles/PMC8214434)", origin=True, checked=True),
        claim(7.0, R.MAGHREB, F, "cattle: Maghreb ~7 ka; recalled"),
        claim(5.5, R.ARABIA, F, "cattle: Arabia ~6-5.5 ka; recalled, low confidence"),
        claim(4.5, R.CENTRAL_ASIA_OASES, F, "cattle: Central Asia ~5-4.5 ka; recalled"),
        claim(1.08, R.ICELAND, H, "cattle to Iceland, 874 CE; recalled"),
        claim(0.51, R.AZORES, H, "cattle to the Azores with the Portuguese settlement, from 1439 CE; recalled"),
        *caprine_europe("cattle"),
        *herd_fillins("cattle"),
        claim(8.0, R.SAHARA, D, "cattle: Nabta Playa and the eastern Sahara ~8-7.5 ka (Wendorf & Schild); contested, perhaps wild Bos in the early dates; Sahara pastoralism ~7 ka is better supported. Recalled, low confidence", origin=True,
              unverified="Wendorf & Schild's Nabta dates are in books; Pitt et al. 2019 Evol Appl 12:123 doi:10.1111/eva.12674 only says an Egyptian Western Desert taurine domestication 'has also been proposed'"),
        claim(7.0, R.EGYPT_NILE, F, "cattle: Egypt/Nile ~7 ka; recalled"),
        claim(8.0, R.IRAN_TURKMEN, F, "cattle: Iranian plateau ~8 ka; recalled"),
        claim(6.0, R.PONTIC_CASPIAN, F, "cattle: Pontic steppe ~6-5.5 ka with Yamnaya-era herds; recalled"),
        claim(5.0, R.NW_CHINA, F, "cattle: Gansu/Henan ~5-4.5 ka; recalled"),
        claim(4.5, R.NORTH_CHINA, F, "cattle: north China ~4.5-5 ka; recalled"),
        claim(4.5, R.TURKANA, D, "cattle: Lake Turkana ~4.5 ka (Gifford-Gonzalez; Marshall); recalled", unverified="Turkana herder dates (Gifford-Gonzalez, Marshall) recalled; no source read"),
        claim(3.0, R.ETHIOPIA, F, "cattle: Ethiopian highlands ~4-3 ka; recalled"),
        claim(2.0, R.GREAT_LAKES, F, "cattle: Great Lakes ~2.5-2 ka, with Bantu and Nilotic herders; recalled"),
        claim(1.8, R.ZAMBEZI, F, "cattle: Zambezi ~1.8 ka; Bantu expansion; recalled"),
        claim(7.0, R.CENTRAL_SUDAN_NILE, F, "cattle: the Khartoum Neolithic (Kadero, Esh Shaheinab) ~7-6 ka (Krzyzaniak); recalled"),
        claim(3.8, R.LAKE_CHAD_BASIN, F, "cattle: Gajiganna, Lake Chad ~3.8 ka (Breunig & Neumann); recalled"),
        claim(4.0, R.SAHEL_W, F, "cattle: Dhar Tichitt and the West African Sahel ~4 ka; recalled"),
        claim(3.5, R.W_AFRICA_FOREST, F, "cattle: Kintampo, Ghana ~3.6 ka, small taurines of the forest-savanna edge (Stahl 1993); recalled"),
        claim(1.65, R.SOUTH_AFRICA, F, "cattle: South Africa ~1.7-1.65 ka with Bantu-speaking farmers (Early Iron Age); recalled"),
        claim(1.5, R.MADAGASCAR, F, "zebu cattle: Madagascar ~1.5-1 ka; recalled"),
        claim(0.157, R.HAWAII, H, f"cattle to Hawaii: 'Cattle first arrived in the islands in 1793 when Captain James Vancouver presented King Kamehameha I with six cows and a bull' ({NPS_PANIOLO})", checked=True),
        claim(0.136, R.NEW_ZEALAND, H, f"cattle to New Zealand: Samuel Marsden landed the first cattle at his Bay of Islands mission in 1814 ({TE_ARA})", unverified=TE_ARA_UNREAD),
        *old_world_to_americas(what="cattle", australia=0.16),
    ), "African cattle may include a local aurochs domestication (Pitt et al. 2019 Evol Appl 12:123 doi:10.1111/eva.12674); the early Sahara dates are the weakest.",
)


ZEBU = Taxon(
    "zebu", "Zebu (humped cattle)", "animal", "livestock", "Indus valley and Baluchistan (Bos indicus, from the Indian aurochs)", (
        claim(8.0, R.INDUS, D, "Bos indicus: the Indus Valley is the most likely centre of the I1 haplogroup and 'a primary center of zebu domestication' (Chen et al. 2010 Mol Biol Evol 27:1 doi:10.1093/molbev/msp213, abstract); domesticated there between 9,000 and 7,000 BP, possibly instead by introgression of wild zebu into taurine cattle (" + LARSON + ", text). Mehrgarh ~8 ka (Meadow) is inside that range", origin=True, checked=True),
        claim(5.0, R.NW_INDIA, F, "zebu: Gujarat and the plains ~5 ka; recalled"),
        claim(4.5, R.GANGES_E, F, "zebu: Ganges ~4.5 ka; recalled"),
        claim(4.0, R.SOUTH_INDIA, F, "zebu: South India ~4 ka; recalled"),
        claim(4.0, R.IRAN_TURKMEN, F, "zebu: Iranian plateau ~4 ka (Bronze Age); recalled"),
        claim(3.5, R.ARABIA, F, "zebu: Arabia and the Gulf ~3.5-3 ka; recalled, low confidence"),
        claim(3.0, R.ETHIOPIA, F, "zebu: Horn of Africa ~3 ka onward, mixing with taurines; recalled, low confidence"),
        claim(1.3, R.EAST_COAST, F, "zebu: East African coast ~1.3-1 ka; recalled"),
        claim(1.2, R.MADAGASCAR, F, "zebu: Madagascar ~1.2 ka; recalled"),
        claim(1.5, R.SE_ASIA_MAINLAND, F, "zebu: mainland SE Asia, first millennium CE; recalled, low confidence"),
        claim(0.08, R.LATIN_AMERICA, H, "zebu to Brazil from the 1870s CE (Indian imports); recalled"),
    ), "",
)


WATER_BUFFALO = Taxon(
    "water_buffalo", "Water buffalo", "animal", "livestock", "Yangtze valley (river buffalo from the Indian subcontinent separately)", (
        claim(4.5, R.INDUS, D, "river buffalo domesticated in the lower Indus Valley and western India by 4,500-4,000 BP (" + LARSON + ", text); the table had 5.0 ka", origin=True, checked=True),
        claim(3.0, R.SE_ASIA_MAINLAND, D, "swamp buffalo likely domesticated between eastern India and peninsular Southeast Asia before 3,000-2,500 BP, with archaeological evidence lacking (" + LARSON + ", text). Hemudu ~7 ka buffalo are not shown to be domestic, and ancient north China buffalo were a wild extinct species (Yang et al. 2008 J Archaeol Sci 35:2778 doi:10.1016/j.jas.2008.05.010, abstract). The table had a 7.0 ka Yangtze origin", origin=True, checked=True),
        claim(3.0, R.YANGTZE, F, "swamp buffalo: Yangtze by ~3-2.5 ka, as for the rest of the swamp buffalo's range; no earlier domestic find"),
        claim(4.5, R.NW_INDIA, F, "river buffalo: northwest India ~4.5 ka; recalled"),
        claim(3.0, R.GANGES_E, F, "buffalo: Ganges plain ~3 ka; recalled"),
        claim(3.0, R.SE_ASIA_MAINLAND, F, "swamp buffalo: mainland SE Asia ~3.5-3 ka; recalled"),
        claim(3.0, R.SOUTH_CHINA, F, "swamp buffalo: South China ~3 ka; recalled"),
        claim(4.5, R.NEAR_EAST, F, "river buffalo: Mesopotamia ~4.5 ka (Akkadian seals); recalled, low confidence"),
        claim(1.3, R.EGYPT_NILE, F, "buffalo: Egypt ~1.3 ka (Arab conquest); recalled"),
        claim(1.2, R.W_MEDITERRANEAN, F, "river buffalo: Italy ~600 CE, low confidence; recalled"),
        claim(2.0, R.ISLAND_SEA, F, "swamp buffalo: Philippines and Island SE Asia ~2 ka; recalled, low confidence"),
        claim(0.16, R.AUSTRALIA, H, "buffalo in northern Australia, 1820s-1840s CE; recalled"),
    ), "",
)
