"""Animals kept round the house: dogs, pigs, guinea pigs and poultry."""

from __future__ import annotations

from food import regions as R
from food.exchange import CROSBY
from food.model import D, F, H, Taxon, claim
from food.sources import LARSON, ZEDER08

DOG = Taxon(
    "dog", "Dog", "animal", "companion", "Eurasia (uncertain; one or two centres)", (
        claim(14.5, R.EUROPE_ALL, D, "Bonn-Oberkassel dog burial 14,223 +- 58 years old (Janssens et al. 2018 J Archaeol Sci 92:126 doi:10.1016/j.jas.2018.01.004), ~15 ka in Perri et al. 2021 PNAS 118:e2010083118 doi:10.1073/pnas.2010083118; Frantz et al. 2016 Science 352:1228 doi:10.1126/science.aaf3161 (abstract): dogs may have been domesticated independently in East and West Eurasia; Bergstrom et al. 2020 Science 370:557 doi:10.1126/science.aba9572 (abstract): one origin from an extinct wolf population. The true date is probably older and the place is unknown; 14.5 ka is a round figure between the burial dates", origin=True, checked=True),
        claim(14.5, R.MONGOLIA, F, "dog: Siberia and Mongolia, an early dog lineage ~15-14 ka (assumed: Bergstrom et al. 2020 Science 370:557 doi:10.1126/science.aba9572 has ancient Siberian dog genomes, but its abstract gives no date for them; the table once cited it as Nature 579:92)"),
        claim(14.0, R.NORTH_CHINA, F, "dog: East Asia, Zhokhov/Jomon dogs ~9.5 ka but East Asian lineages older; recalled"),
        claim(14.0, R.NEAR_EAST, F, "dog: Natufian Levant dog burials ~12-14 ka; recalled"),
        claim(10.0, R.NA_WEST, D, "dog: Alaska and the west. Perri et al. 2021 PNAS doi:10.1073/pnas.2010083118 (text): the earliest confirmed dogs in the Americas are ~10 ka (Koster and Stilwell II, Illinois). Alaska: a Swan Point tibia ~12 ka (Lanoe et al. 2024, press only, domestic status unresolved) and a SE Alaska dog 10,150 cal BP (Lindqvist et al. 2021, snippet). The table had 11.0 ka",
              unverified="Alaskan dog dates come from press and snippets only; 10 ka is Perri 2021's earliest confirmed date, from eastern sites"),
        claim(10.0, R.NA_EAST, D, "dog: Koster and Stilwell II, Illinois, ~10 ka, 'the earliest confirmed archaeological dog remains' in the Americas, Perri et al. 2021 PNAS 118:e2010083118 doi:10.1073/pnas.2010083118 (text)", checked=True),
        claim(10.0, R.SW_US, D, "dog: Danger Cave and the Great Basin ~11-10 ka; recalled", unverified="Great Basin dog dates recalled; Perri 2021's earliest confirmed Americas date is ~10 ka at eastern sites"),
        claim(10.0, R.ANDES_C, F, "dog: South America ~9-10 ka (Peruvian Andes, Patagonia); recalled, low confidence"),
        claim(10.0, R.AMAZON, F, "dog: South America ~9-8 ka; recalled, low confidence"),
        claim(10.0, R.MESOAMERICA, F, "dog: Mesoamerica; recalled"),
        claim(8.0, R.EGYPT_NILE, F, "dog: Nile valley early Holocene; recalled, low confidence"),
        claim(6.0, R.AFRICA_ALL, F, "dog: Africa by ~6 ka (Sahara pastoralists); recalled, low confidence"),
        claim(4.0, R.SE_ASIA_MAINLAND, F, "dog: mainland SE Asia ~4 ka; recalled"),
        claim(4.0, R.ISLAND_SEA, F, "dog: Island SE Asia ~4 ka; recalled"),
        claim(3.35, R.AUSTRALIA, D, "dingo: directly dated bones from Madura Cave, Nullarbor, show dingoes in southern Australia 'by between 3348 and 3081 years ago', Balme et al. 2018 Sci Rep 8:9933 doi:10.1038/s41598-018-28324-x (abstract; the table cited it as Aust Archaeol and had 3.5 ka)", checked=True),
        claim(3.0, R.MELANESIA_W, F, "dog: Lapita ~3 ka; recalled"),
        claim(2.8, R.FIJI_SAMOA, F, "dog: Fiji/Samoa ~2.8 ka; recalled"),
        claim(1.2, R.POLYNESIA_E, F, "dog: eastern Polynesia; recalled"),
        claim(0.9, R.HAWAII, F, "dog: Hawaii; recalled"),
        claim(0.8, R.NEW_ZEALAND, F, "dog: New Zealand, with Polynesian settlers ~1300 CE; recalled"),
        claim(2.0, R.SOUTH_AFRICA, F, "dog: southern Africa ~2 ka with herders; recalled, low confidence"),
    ), "The dog's date and place are the least settled of any domesticate; dogs also spread with hunter-gatherers, not just farmers.",
)


PIG = Taxon(
    "pig", "Pig", "animal", "livestock", "Southeast Anatolia (Cayonu) and, separately, China", (
        claim(10.3, R.NEAR_EAST, D, "Sus scrofa: 'first domesticated somewhere in southeastern Anatolia by 10,500-10,000 B.P.' (" + ZEDER08 + ", text); the Cayonu pigs sit between wild and domestic (Ervynck et al. 2001 Paleorient 27:47, abstract as read by a research agent)", origin=True, checked=True),
        claim(7.0, R.MAGHREB, F, "pig: North Africa (little; Muslim-era decline); recalled, low confidence"),
        claim(1.08, R.ICELAND, H, "pigs to Iceland, 874 CE; recalled"),
        claim(8.5, R.NORTH_CHINA, D, "pig: domestic pigs at Jiahu, Henan, 'from at least 6600 BC cal' (8.6 ka), Cucchi et al. 2011 J Archaeol Sci 38:11 doi:10.1016/j.jas.2010.07.024 (abstract as quoted at https://abdn.elsevierpure.com/en/publications/early-neolithic-pig-domestication-at-jiahu-henan-province-china-c/; the table cited it as PNAS); Larson et al. 2005 Science 307:1618 doi:10.1126/science.1106927 (abstract): multiple centres of pig domestication across Eurasia", origin=True, checked=True),
        claim(8.5, R.YANGTZE, F, "pig: Yangtze ~8-7 ka; recalled"),
        claim(8.7, R.GREECE_BALKANS, F, "pig: Greece and the Balkans ~8.7 ka; recalled"),
        claim(8.0, R.W_MEDITERRANEAN, F, "pig: western Mediterranean ~8-7.5 ka; recalled"),
        claim(7.5, R.CENTRAL_EUROPE, F, "pig: LBK; a local wild-boar domestication took over European pigs by ~4-3 ka (Larson et al. 2007 PNAS 104:15276 doi:10.1073/pnas.0703411104, abstract: Near Eastern pigs reached the Paris Basin by the early 4th millennium BC and European wild boar were domesticated by then); recalled"),
        claim(7.0, R.ATLANTIC_FRANCE, F, "pig: Atlantic France; recalled"),
        claim(6.0, R.BRITAIN_IRELAND, F, "pig: Britain and Ireland ~6 ka; recalled"),
        claim(5.9, R.S_SCANDINAVIA, F, "pig: southern Scandinavia ~5.9 ka; recalled"),
        claim(8.0, R.IRAN_TURKMEN, F, "pig: Iran and Central Asia; recalled, low confidence"),
        claim(4.5, R.SOUTH_CHINA, F, "pig: South China ~5 ka; recalled"),
        claim(4.5, R.SE_ASIA_MAINLAND, F, "pig: mainland SE Asia ~4.5-4 ka; recalled"),
        claim(4.0, R.ISLAND_SEA, F, "pig: Island SE Asia ~4 ka (Wallacea, Flores); recalled"),
        claim(3.2, R.MELANESIA_W, D, "pig: Lapita ~3.2-3 ka; Larson et al. 2007 Pacific pigs from a Vietnam/Southeast Asian source; recalled", unverified="Lapita pig dates and the Larson 2007 Pacific paper were not read"),
        claim(3.0, R.NEW_GUINEA, D, "pig: New Guinea ~3.5-3 ka (earlier claims at Kuk ~10 ka are not accepted); recalled, low confidence", unverified="New Guinea pig dates recalled; no source read"),
        claim(2.8, R.FIJI_SAMOA, F, "pig: Fiji/Samoa ~2.8 ka; recalled"),
        claim(1.2, R.POLYNESIA_E, F, "pig: eastern Polynesia ~1.2 ka; recalled"),
        claim(0.9, R.HAWAII, F, "pig: Hawaii; recalled"),
        claim(1.5, R.AFRICA_ALL, F, "pig: North Africa and the Mediterranean coast only in practice (Muslim areas limited), Congo basin by ~2 ka; recalled, low confidence"),
        claim(0.47, R.CARIBBEAN, H, "pig: Hispaniola, 1493 CE (Columbus's second voyage); recalled"),
        claim(0.43, R.LATIN_AMERICA, H, "pig to mainland Spanish America by ~1520 CE; " + CROSBY),
        claim(0.34, R.NA_EAST, H, "pig to eastern North America (De Soto 1539 CE in the southeast; English colonies 1607); recalled"),
        claim(0.16, R.AUSTRALIA, H, "pig to Australia, 1788 CE"),
        claim(0.2, R.NA_WEST, H, "pig to western North America with the Spanish missions and settlers, 1700s CE; recalled"),
    ), "Pigs reached New Zealand only with Cook (1769 CE), so there is no pre-contact claim there.",
)


GUINEA_PIG = Taxon(
    "guinea_pig", "Guinea pig (cuy)", "animal", "livestock", "Andes (probably southern Peru / northern Chile; Colombia a possible second centre)", (
        claim(5.0, R.ANDES_C, D, LARSON + " (text): guinea pigs followed a commensal pathway 'associated with early sedentism ~5 kya'; Lord et al. 2020 Sci Rep 10:8901 doi:10.1038/s41598-020-65784-6 (text): domestication 'between 6000 and 2000 BC', probably in southern Peru/northern Chile (Spotorno), from Cavia tschudii, with a possible second centre in eastern Colombia. The table had 6.0 ka (from a museum web page) and central Peru", origin=True, checked=True),
        claim(5.0, R.ANDES_N, F, "guinea pig: Ecuador and Colombia ~5-4 ka (Pearsall); recalled, low confidence"),
        claim(2.0, R.ANDES_S, F, "guinea pig: northern Chile and NW Argentina ~2 ka; recalled, low confidence"),
        claim(0.3, R.EUROPE_ALL, H, "guinea pig to Europe by the 1500s-1600s CE (pets); recalled"),
    ), "",
)


CHICKEN = Taxon(
    "chicken", "Chicken", "animal", "poultry", "Southeast Asia (red junglefowl; mainland SE Asia)", (
        claim(3.5, R.SE_ASIA_MAINLAND, D, "Peters et al. 2022 PNAS 119:e2121978119 doi:10.1073/pnas.2121978119 (abstract): the first unambiguous domestic chicken bones are at Neolithic Ban Non Wat, central Thailand, ~1650-1250 BCE (3.6-3.2 ka); chickens were not domesticated in the Indian subcontinent; domestication linked to rice and millet cultivation", origin=True, checked=True),
        claim(3.0, R.NORTH_CHINA, D, "chicken: 'did not arrive in Central China, South Asia, or Mesopotamia until the late second millennium BCE' (3.5-3.0 ka), Peters et al. 2022 PNAS doi:10.1073/pnas.2121978119 (abstract)", checked=True),
        claim(3.0, R.SOUTH_CHINA, F, "chicken: south China ~3 ka; recalled"),
        claim(3.0, R.NEAR_EAST, D, "chicken: Mesopotamia in the late second millennium BCE (3.5-3.0 ka), Peters et al. 2022 PNAS doi:10.1073/pnas.2121978119 (abstract)", checked=True),
        claim(3.2, R.ISLAND_SEA, F, "chicken: Island SE Asia and the Philippines ~3.5-3 ka with the Austronesian dispersal; recalled"),
        claim(3.0, R.MELANESIA_W, D, "chicken: Lapita ~3.0 ka; Storey et al. 2012 PNAS: Lapita chickens; recalled", unverified="Lapita chicken dates and the Storey paper were not read"),
        claim(2.8, R.FIJI_SAMOA, F, "chicken: Fiji/Samoa ~2.8 ka; recalled"),
        claim(1.2, R.POLYNESIA_E, F, "chicken: eastern Polynesia ~1.2 ka; recalled"),
        claim(0.9, R.HAWAII, F, "chicken: Hawaii; recalled"),
        claim(2.8, R.EUROPE_ALL, D, "Peters et al. 2022 PNAS doi:10.1073/pnas.2121978119 (abstract): chickens in Mediterranean Europe by ~800 BCE (2.75 ka); the abstract says nothing of the rest of Europe, which was later", checked=True),
        claim(2.75, R.ETHIOPIA, D, "chicken: Ethiopia by ~800 BCE (2.75 ka), Peters et al. 2022 PNAS doi:10.1073/pnas.2121978119 (abstract)", checked=True),
        claim(3.0, R.NW_INDIA, F, "chicken: Indus (Mohenjo-daro) chickens were long dated ~4.5 ka; Peters 2022 doubts the early dates, so ~3 ka here; low confidence"),
        claim(1.0, R.AFRICA_ALL, D, "Peters et al. 2022: chickens in sub-Saharan Africa ~1.1-0.8 ka; North Africa and the Nile earlier (Greek/Roman era ~2.5 ka)",
              unverified="the sub-Saharan 1.1-0.8 ka figure came from an earlier search summary that could not be re-read; the abstract gives only Ethiopia and Mediterranean Europe (~800 BCE)"),
        claim(2.5, R.EGYPT_NILE, F, "chicken: Egypt ~2.5 ka (Persian/Ptolemaic); recalled"),
        claim(0.47, R.CARIBBEAN, H, "chicken: Hispaniola 1493 CE; recalled"),
        claim(0.43, R.LATIN_AMERICA, H, "chicken to the Americas with the Spanish ~1500 CE (a debated pre-Columbian Chilean find at El Arenal is contested; Storey et al. 2007); " + CROSBY),
        claim(0.34, R.NA_EAST, H, "chicken to eastern North America 1500s-1600s CE; recalled"),
        claim(0.2, R.NA_WEST, H, "chicken to western North America 1700s CE; recalled"),
        claim(0.16, R.AUSTRALIA, H, "chicken to Australia, 1788 CE"),
    ), "The chicken's date moved from ~10 ka to ~3.5 ka in 2022; any date here may move again.",
)


TURKEY = Taxon(
    "turkey", "Turkey", "animal", "poultry", "Mexico (Meleagris gallopavo) and the US Southwest (independent)", (
        claim(2.0, R.MESOAMERICA, D, "Thornton et al. 2012 PLoS ONE 7:e42630 doi:10.1371/journal.pone.0042630 (abstract): Mexican turkeys raised in captivity at El Mirador, Guatemala, in the Late Preclassic (300 BC-AD 100; radiocarbon cal 327 BC-AD 54); when turkeys were domesticated in Mexico itself is unclear", origin=True, checked=True),
        claim(2.0, R.SW_US, D, "Lipe et al. 2016 Am Antiq 81:97 doi:10.7183/0002-7316.81.1.97 (abstract): turkey independently domesticated in Mesoamerica and the Southwest; domestic (H1) mtDNA lineages in the upland Southwest from ca. 1 AD (Basketmaker II); Speller et al. 2010 PNAS 107:2807 doi:10.1073/pnas.0909724107 (abstract): a domestic breed in the precontact Southwest (samples 200 BC-AD 1800), not descended from the South Mexican turkey", origin=True, checked=True),
        claim(0.5, R.EASTERN_NA, F, "turkey: Eastern Woodlands, wild turkeys used; domestic only locally ~0.5 ka; recalled, low confidence"),
        claim(0.45, R.EUROPE_ALL, H, "turkey to Spain in the 1520s CE, widespread in Europe by 1550s; recalled"),
    ), "",
)
