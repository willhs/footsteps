"""Crops first grown in the Americas, and their arrivals elsewhere."""

from __future__ import annotations

from food import regions as R
from food.exchange import CROSBY
from food.model import D, F, H, Taxon, claim

MAIZE = Taxon(
    "maize", "Maize", "crop", "cereal", "Balsas River valley, southwest Mexico (from teosinte)", (
        claim(8.7, R.BALSAS, D, "Piperno et al. 2009 PNAS 106:5019 doi:10.1073/pnas.0812525106 (abstract): maize starch and phytoliths at Xihuatoxtla shelter, Central Balsas, present by 8,700 cal BP; Kistler et al. 2018 Science 362:1309 doi:10.1126/science.aav0207 (abstract): domesticated maize evolved from teosinte in Mexico beginning around 9000 yr BP", origin=True, checked=True),
        claim(3.5, R.NORTH_MEXICO, F, "maize: Sonora and northern Mexico ~4-3.5 ka (the northern route to the Southwest); recalled"),
        claim(3.0, R.LOWLAND_SOUTH_AMERICA, F, "maize: lowland South America (Orinoco, Gran Chaco, Parana), ~4-2 ka, with Tupi-Guarani and Arawak farmers; recalled, low confidence"),
        claim(6.2, R.OAXACA, D, "maize: Guila Naquitz cobs, 5,400 14C BP (about 6,250 cal BP), Piperno & Flannery 2001 PNAS 98:2101 doi:10.1073/pnas.98.4.2101 (abstract)", checked=True),
        claim(6.8, R.AMAZON_SW, D, "Lombardo et al. 2020 Nature 581:190 doi:10.1038/s41586-020-2162-7 (abstract): maize ~6.85 ka cal BP in SW Amazonia (checked)", checked=True),
        claim(6.0, R.MESOAMERICA, F, "maize: across Mesoamerica ~6 ka; recalled"),
        claim(6.0, R.CENTRAL_AMERICA_S, F, "maize: Panama and Costa Rica ~6-7 ka (Piperno, phytoliths); recalled"),
        claim(6.5, R.ANDES_N, F, "maize: Ecuador (Real Alto, Las Vegas) ~7-6 ka; recalled"),
        claim(6.5, R.ANDES_C, F, "maize: Peru (Paredones, Huaca Prieta) ~6.7-5 ka; recalled"),
        claim(4.05, R.SW_FARMING, D, "Merrill et al. 2009 PNAS 106:21019 doi:10.1073/pnas.0906075106 (abstract): maize in Arizona and western New Mexico by 2100 cal BCE (~4.05 ka) (checked)", checked=True),
        claim(3.0, R.CARIBBEAN, F, "maize: Caribbean ~3-2.5 ka; recalled, low confidence"),
        claim(3.5, R.ANDES_S, F, "maize: NW Argentina and N Chile ~3.5 ka; recalled"),
        claim(2.5, R.BRAZIL_E, F, "maize: eastern Brazil ~3 ka; recalled"),
        claim(2.1, R.EASTERN_WOODLANDS_FARMING, D, "maize: Eastern Woodlands ~2.2-1.8 ka (Hopewell), only widely staple after ~1.1 ka (Smith; Hart); recalled", unverified="Hopewell-era maize dates (Smith, Hart) recalled; no source read"),
        claim(1.0, R.UPPER_MIDWEST, F, "maize: Upper Midwest (Oneota, Late Woodland) ~1 ka; recalled"),
        claim(1.1, R.CENTRAL_PLAINS, F, "maize: Central Plains tradition and Plains Village farmers from ~900 CE (1.05 ka); recalled"),
        claim(1.0, R.NE_WOODLANDS, D, "maize: northern Iroquoia and the Great Lakes ~1.3-1 ka (Hart & Scarry); recalled", unverified="Hart & Scarry dates recalled; no source read"),
        claim(0.4, R.EUROPE_ALL, H, "maize to Spain/Portugal after 1493 CE, a field crop in Iberia by the 1500s; " + CROSBY),
        claim(0.4, R.AFRICA_ALL, H, "maize to West and Central Africa via Portuguese traders, 1500s CE; " + CROSBY),
        claim(0.4, R.NORTH_CHINA, H, "maize to China by the mid-1500s CE; " + CROSBY),
        claim(0.4, R.SOUTH_CHINA, H, "maize to China by the mid-1500s CE; " + CROSBY),
        claim(0.4, R.SE_ASIA_MAINLAND, H, "maize to Southeast Asia in the 1500s CE; " + CROSBY),
        claim(0.35, R.SOUTH_INDIA, H, "maize to India in the 1500s-1600s CE; " + CROSBY),
        claim(0.16, R.AUSTRALIA, H, "maize to Australia, 1788 CE"),
    ), "Dates are for the earliest dated finds; Kistler 2018 (abstract) has maize crossing Central America by ~7500 yr BP and reaching South America by ~6500 yr BP, a long southward spread of a partly domesticated crop.",
)


POTATO = Taxon(
    "potato", "Potato", "crop", "root", "Andes of Peru (one domestication from the northern Solanum brevicaule complex; earliest dated starch at Lake Titicaca)", (
        claim(5.0, R.ANDES_C, D, "Rumold & Aldenderfer 2016 PNAS 113:13672 doi:10.1073/pnas.1604265113 (abstract): starch consistent with cultivated potato at Jiskairumoko, Titicaca basin, Peru, site dated ~3400-1600 cal BC (5.4-3.6 ka); Ugent et al. 1982 Econ Bot 36:182 doi:10.1007/BF02858715 (abstract): preserved tubers from Casma Valley sites, Preceramic ~2000 BC (4.0 ka); Spooner et al. 2005 PNAS 102:14694 doi:10.1073/pnas.0507400102 (abstract): one domestication, from the northern (Peruvian) component of the S. brevicaule complex. 5.0 ka is a date by which potato was grown; the table once had 8.0 ka, which no directly dated find supports", origin=True, checked=True),
        claim(4.0, R.ANDES_N, F, "potato: northern Andes ~4 ka; recalled, low confidence"),
        claim(4.0, R.ANDES_S, F, "potato: NW Argentina and N Chile; recalled, low confidence"),
        claim(1.5, R.CENTRAL_SOUTH_CHILE, D, "potato: southern Chile (Chiloe) land races, date a guess ~1.5 ka; recalled, low confidence", unverified="the date is a guess; no source found"),
        claim(0.38, R.EUROPE_ALL, H, "potato in Spain by 1570s CE, widespread in Europe 1600s-1700s; " + CROSBY),
        claim(0.3, R.NORTH_CHINA, H, "potato to China in the 1600s CE; recalled"),
        claim(0.3, R.NW_INDIA, H, "potato to India in the 1600s CE; recalled"),
        claim(0.3, R.NA_EAST, H, "potato to North America (Londonderry, NH, 1719 CE); recalled"),
        claim(0.2, R.AFRICA_ALL, H, "potato to Africa through colonial gardens, 1800s CE; recalled, low confidence"),
        claim(0.16, R.AUSTRALIA, H, "potato to Australia, 1788 CE"),
    ), "The potato's Andean timeline is poorly dated: starch and tubers survive badly in the highlands.",
)


CASSAVA = Taxon(
    "cassava", "Cassava (manioc)", "crop", "root", "Southwestern Amazon (Rondonia, Llanos de Moxos)", (
        claim(10.35, R.AMAZON_SW, D, "Lombardo et al. 2020 Nature 581:190 doi:10.1038/s41586-020-2162-7 (abstract): manioc phytoliths at ~10,350 cal BP, Llanos de Moxos, Bolivia (checked); the authors' claim of a fifth centre is debated", origin=True, checked=True),
        claim(3.0, R.LOWLAND_SOUTH_AMERICA, F, "cassava: lowland South America ~3-2 ka, Arawak and Tupi-Guarani; recalled, low confidence"),
        claim(7.0, R.AMAZON, F, "cassava: across the Amazon basin; recalled, low confidence"),
        claim(5.8, R.CENTRAL_AMERICA_S, D, "cassava: Panama (Aguadulce) ~7-5 ka (Piperno); recalled, low confidence", unverified="Aguadulce dates (Piperno) recalled; no source read"),
        claim(6.5, R.MESOAMERICA, D, "cassava: a Manihot pollen grain at San Andres, Tabasco, dated 4600 cal BC (6.55 ka) 'may be from domesticated manioc', Pope et al. 2001 Science 292:1370 doi:10.1126/science.292.5520.1370 (abstract). A single pollen grain, so tentative. The table had 4.6 ka, reading 4600 BC as 4.6 ka", checked=True),
        claim(4.0, R.CARIBBEAN, F, "cassava: Caribbean (a staple by ~2 ka; Arawak/Taino); recalled, low confidence"),
        claim(3.0, R.BRAZIL_E, F, "cassava: coastal Brazil, Tupi-Guarani; recalled, low confidence"),
        claim(0.45, R.W_AFRICA_FOREST, H, "cassava to West Africa via Portuguese Sao Tome/Congo, 1500s CE; " + CROSBY),
        claim(0.45, R.CONGO_BASIN, H, "cassava to the Congo, 1500s CE; " + CROSBY),
        claim(0.3, R.GREAT_LAKES, H, "cassava to East Africa, 1700s-1800s CE; recalled"),
        claim(0.3, R.SE_ASIA_MAINLAND, H, "cassava to Southeast Asia 1700s-1800s CE; recalled"),
    ), "",
)


SQUASH = Taxon(
    "squash", "Squash and pumpkin (Cucurbita)", "crop", "vegetable", "Several: Oaxaca (C. pepo), Ecuador, SW Amazon, eastern North America", (
        claim(10.0, R.OAXACA, D, "Smith 1997 Science 276:932 doi:10.1126/science.276.5314.932 (abstract): domesticated Cucurbita pepo seeds and peduncles at Guila Naquitz, nine AMS dates between 10,000 and 8000 cal BP (10.0 ka is the oldest edge)", origin=True, checked=True),
        claim(3.5, R.NORTH_MEXICO, F, "squash: northern Mexico ~4-3.5 ka; recalled"),
        claim(3.0, R.LOWLAND_SOUTH_AMERICA, F, "squash: lowland South America ~3 ka; recalled, low confidence"),
        claim(10.25, R.AMAZON_SW, D, "Lombardo et al. 2020 Nature 581:190 doi:10.1038/s41586-020-2162-7 (abstract): Cucurbita phytoliths ~10,250 cal BP (checked)", origin=True, checked=True),
        claim(10.0, R.ANDES_N, D, "squash: domesticated-size Cucurbita phytoliths in SW Ecuador (Las Vegas) dated 10,130-9320 14C BP, 'about 12,000 to 10,000 calendar years ago', Piperno & Stothert 2003 Science 299:1054 doi:10.1126/science.1080365 (abstract); 10.0 ka is the conservative end", origin=True, checked=True),
        claim(8.0, R.MESOAMERICA, F, "squash: Mesoamerica; recalled"),
        claim(5.0, R.EASTERN_WOODLANDS_FARMING, D, "squash: C. pepo ssp. ovifera in the Eastern Woodlands ~5 ka, an independent domestication (Smith 2006 PNAS 103:12223 doi:10.1073/pnas.0604335103: abstract supports independent domestication of four species, with no dates)", origin=True,
              unverified="the ~5 ka figure (Phillips Spring, 5025 cal BP) comes from a secondary snippet of Smith 2011 Curr Anthropol, not read; the 2006 abstract has no dates"),
        claim(4.0, R.SW_FARMING, F, "squash: with maize ~4 ka; recalled"),
        claim(1.1, R.CENTRAL_PLAINS, F, "squash: Central Plains villages from ~900 CE; recalled"),
        claim(3.0, R.ANDES_C, F, "squash: Peru, C. maxima/moschata; recalled"),
        claim(0.4, R.EUROPE_ALL, H, "squash/pumpkin to Europe in the 1500s CE; " + CROSBY),
        claim(0.4, R.AFRICA_ALL, H, "squash/pumpkin to Africa in the 1500s-1600s CE; " + CROSBY),
        claim(0.4, R.SOUTH_CHINA, H, "squash to China by the 1500s CE; " + CROSBY),
        claim(0.4, R.NORTH_CHINA, H, "squash to China by the 1500s CE; " + CROSBY),
    ), "",
)


COMMON_BEAN = Taxon(
    "common_bean", "Common bean (Phaseolus vulgaris)", "crop", "pulse", "Mesoamerica and the Andes (two separate domestications)", (
        claim(2.5, R.MESOAMERICA, D, "Kaplan & Lynch 1999 Econ Bot 53:261 doi:10.1007/BF02866636 (abstract): AMS dates show no cultivated common bean in Mexico before about 2500 BP (2100 BP in Oaxaca, 1300 BP in Tamaulipas); cultivation probably earlier. Two domestications: Bitocchi et al. 2013 New Phytol 197:300 doi:10.1111/j.1469-8137.2012.04377.x; Mesoamerican beans from the Lerma-Santiago basin: Kwak et al. 2009 Crop Sci 49:554 doi:10.2135/cropsci2008.07.0421 (the table had these as PNAS and J Ethnobiol)", origin=True, checked=True),
        claim(2.0, R.NORTH_MEXICO, F, "beans: northern Mexico ~2 ka; recalled"),
        claim(2.0, R.LOWLAND_SOUTH_AMERICA, F, "beans: lowland South America ~2 ka; recalled, low confidence"),
        claim(5.0, R.ANDES_C, D, "common bean: AMS dates support domesticated common beans in the Peruvian Andes 'by about 4400 B.P.' (14C; about 5.0 cal ka), Kaplan & Lynch 1999 Econ Bot 53:261 doi:10.1007/BF02866636 (abstract). The earlier 8 ka Guitarrero claim was revised; the table had 2.5 ka, which was too young", origin=True, checked=True),
        claim(2.0, R.SW_FARMING, F, "beans: Southwest US ~2 ka; recalled"),
        claim(1.0, R.EASTERN_WOODLANDS_FARMING, F, "beans: Eastern Woodlands ~1 ka (the Three Sisters); recalled"),
        claim(1.0, R.CENTRAL_PLAINS, F, "beans: Central Plains villages ~1 ka; recalled"),
        claim(1.0, R.NE_WOODLANDS, F, "beans: Iroquoia ~0.7 ka; recalled, low confidence"),
        claim(2.0, R.ANDES_N, F, "beans: northern Andes; recalled, low confidence"),
        claim(2.0, R.ANDES_S, F, "beans: NW Argentina; recalled, low confidence"),
        claim(0.4, R.EUROPE_ALL, H, "common bean to Europe in the 1500s CE; " + CROSBY),
        claim(0.4, R.AFRICA_ALL, H, "common bean to Africa in the 1500s CE; " + CROSBY),
        claim(0.4, R.NORTH_CHINA, H, "common bean to China in the 1500s-1600s CE; " + CROSBY),
    ), "Beans were probably in cultivation well before the earliest dated seeds; Lombardo found no beans in the Amazon.",
)


SWEET_POTATO = Taxon(
    "sweet_potato", "Sweet potato", "crop", "root", "Tropical America (Andes/Mesoamerica; wild relatives in both)", (
        claim(4.0, R.ANDES_C, D, "Ipomoea batatas: the oldest known roots are from Chilca Canyon caves, Peru, but they are not directly dated (the caves were first occupied ~8000 BC on associated dates, Engel 1970); roots from Casma Valley sites are Preceramic, ~2000 BC (4.0 ka), Ugent, Pozorski & Pozorski 1981 Phytologia 49:401 (read by a research agent). The table had 5.0 ka from '8-4.5 ka'", origin=True,
              unverified="Ugent et al. 1981 (Phytologia 49:401) has no DOI or stable link and was read only by a research agent; the Chilca roots are undated"),
        claim(3.0, R.CENTRAL_AMERICA_S, F, "sweet potato: Central America ~3 ka; recalled, low confidence"),
        claim(1.0, R.POLYNESIA_E, D, "Roullier et al. 2013 PNAS 110:2205 doi:10.1073/pnas.1211049110 (abstract): strong support for prehistoric transfer from the Peru-Ecuador region, collected by Polynesians ~1000-1100 CE; Ioannidis et al. 2020 Nature 583:572 doi:10.1038/s41586-020-2487-2 (abstract): Native American-Polynesian contact around 1200 CE; Hather & Kirch 1991 Antiquity 65:887 doi:10.1017/S0003598X00080613 (Mangaia, not Atiu), ~1000-1100 CE", checked=True),
        claim(0.8, R.HAWAII, F, "sweet potato: Hawaii ~1100-1200 CE, with Polynesian settlement; recalled"),
        claim(0.8, R.NEW_ZEALAND, F, "sweet potato: New Zealand, kumara, ~1300 CE; recalled"),
        claim(0.4, R.NEW_GUINEA, H, "sweet potato to New Guinea highlands ~1600s CE (the 'sweet potato revolution'; Golson); recalled"),
        claim(0.4, R.SOUTH_CHINA, H, "sweet potato to China, 1590s CE (Fujian); recalled"),
        claim(0.4, R.ISLAND_SEA, H, "sweet potato to Southeast Asia, 1500s CE (Spanish/Portuguese); recalled"),
        claim(0.4, R.AFRICA_ALL, H, "sweet potato to Africa, 1500s CE; recalled"),
    ), "Polynesian sweet potato is a lasting puzzle: pre-Columbian transfer is debated; the 2020 genome study supports Native American contact.",
)
