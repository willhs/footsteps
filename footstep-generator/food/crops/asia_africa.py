"""Cereals and pulses first grown in East Asia and in Africa south of the Sahara."""

from __future__ import annotations

from food import regions as R
from food.exchange import CROSBY, old_world_to_americas
from food.model import D, F, H, Taxon, claim

RICE = Taxon(
    "rice", "Asian rice (japonica, then indica)", "crop", "cereal",
    "Lower and middle Yangtze (japonica); Ganges plain and South Asia contribute indica", (
        claim(6.9, R.YANGTZE, D, "Fuller et al. 2009 Science 323:1607 doi:10.1126/science.1166605: domestication process at Tianluoshan 6.9-6.6 ka; non-shattering bases rise 27%->39% (checked). Wild-rice use and cultivation earlier: Shangshan ~10-9 ka (recalled); Middle Yangtze largely non-shattering by ~8.3 ka (secondary summary)", origin=True, checked=True),
        claim(4.5, R.SW_CHINA, F, "rice: Chengdu plain (Baodun) and Yunnan ~4.5 ka; recalled"),
        claim(4.0, R.EAST_INDIA, F, "rice: Odisha and the east coast of India ~4 ka; recalled"),
        claim(5.0, R.SOUTH_CHINA, F, "rice: south China ~5 ka; recalled"),
        claim(5.0, R.TAIWAN, F, "rice: Taiwan ~5 ka (Austronesian farmers, secondary summary)"),
        claim(4.2, R.PHILIPPINES, F, "rice: Philippines ~4.2 ka, Austronesian farmers from Taiwan (Nagsabaran, Cagayan valley); secondary summary"),
        claim(4.5, R.SE_ASIA_MAINLAND, F, "rice: mainland SE Asia (Ban Non Wat, Thailand) ~4.5-4 ka; recalled"),
        claim(4.0, R.ISLAND_SEA, F, "rice: Island SE Asia ~4 ka with Austronesian dispersal (Bellwood); recalled"),
        claim(4.5, R.GANGES_E, D, "rice: Ganges plain, Senuwar from 2500 BCE and rice 'well established' from ~2000 BCE, Fuller 2011 Rice 4:78 doi:10.1007/s12284-011-9078-7. Indica and aus are japonica rice hybridised with wild rice (Choi et al. 2017 Mol Biol Evol doi:10.1093/molbev/msx049, abstract: 'multiple origins but single domestication'), so this is the spread of rice, not a second origin (the table once listed it as one); the 7th-millennium BCE Lahuradewa/Koldihwa dates are contested and not used", checked=True),
        claim(4.0, R.SOUTH_INDIA, F, "rice: peninsular India ~4 ka; recalled"),
        claim(3.0, R.KOREA_JAPAN, D, "rice: Korea ~3.5 ka, Japan (Yayoi) ~3 ka; recalled", unverified="Korean Mumun and Japanese Yayoi rice dates recalled; no source read"),
        claim(3.0, R.NORTH_CHINA, F, "rice: north China, limited by cold ~3 ka; recalled, low confidence"),
        claim(2.0, R.MADAGASCAR, F, "rice: Madagascar, with Austronesian-speaking settlers ~1.5-1.2 ka; recalled"),
        claim(0.43, R.LATIN_AMERICA, H, "rice to Spanish America; " + CROSBY),
        claim(0.3, R.NA_EAST, H, "rice: South Carolina rice plantations from ~1690s CE; recalled"),
    ), "Oryza sativa is a single domesticated species with a contested single-versus-multiple origin; indica carries japonica genes via introgression.",
)


MILLETS_NE_ASIA = Taxon(
    "millets_ne_asia", "Foxtail and broomcorn millet", "crop", "cereal", "Northern China (Yellow River, Cishan), broomcorn also reached Europe early", (
        claim(10.0, R.NORTH_CHINA, D, "Lu et al. 2009 PNAS 106:7367 doi:10.1073/pnas.0900158106 (abstract): common (broomcorn) millet husk phytoliths and biomarkers in storage pits at Cishan dated ca. 10,300 to 8,700 cal BP, 'extended to 10,000 years ago'; foxtail millet only after ca. 8,700. The table had 8.7 ka, the young end of that range", origin=True, checked=True),
        claim(2.5, R.STEPPE_BELT_E, F, "millet: steppe-edge farming in Kazakhstan and Mongolia ~3-2 ka; recalled, low confidence"),
        claim(4.5, R.SW_CHINA, F, "millets: Sichuan and Yunnan (Baodun, Haimenkou) ~4.5 ka; recalled"),
        claim(4.4, R.CENTRAL_ASIA_OASES, F, "millets: earliest millet in Central Eurasia at Begash, Kazakhstan, ca. 2450-2100 cal BC (4.4-4.05 ka), Spengler et al. 2014 Proc R Soc B 281:20133382 doi:10.1098/rspb.2013.3382", checked=True),
        claim(3.5, R.RUSSIA_VOLGA_URALS, F, "broomcorn millet: Bronze Age steppe (Srubnaya) ~3.5 ka; recalled, low confidence"),
        claim(0.35, R.SIBERIA_BELT, H, "millet: Siberia with Russian colonisation; recalled, low confidence"),
        claim(3.0, R.EAST_INDIA, F, "millets: eastern India ~3.5-3 ka; recalled, low confidence"),
        claim(7.5, R.MANCHURIA, F, "millets: Manchuria and Inner Mongolia (Xinglongwa) ~8-7 ka; recalled"),
        claim(6.0, R.NW_CHINA, F, "millets: Gansu (Dadiwan) ~7-6 ka; recalled"),
        claim(4.5, R.KOREA_JAPAN, F, "millets: Korea ~5.5 ka, Japan ~3.5-3 ka; recalled"),
        claim(3.6, R.EUROPE_ALL, D, "broomcorn millet in Europe: cultivation began 'at the earliest during the sixteenth century bc' (3.6 ka), Filipovic et al. 2020 Sci Rep 10:13698 doi:10.1038/s41598-020-70495-z (abstract); directly dated grains from the supposed 6th-millennium BC contexts were much younger, Motuzaite-Matuzeviciute et al. 2013 Antiquity 87:1073 doi:10.1017/s0003598x00049875 (abstract). The table once had 6.0 ka", checked=True),
        claim(4.5, R.SE_ASIA_MAINLAND, F, "foxtail millet: mainland SE Asia ~4.5 ka (Taiwan Nankuanli ~5 ka); recalled"),
        claim(4.0, R.INDUS, F, "millets: Indus and Gujarat ~4.5 ka; recalled"),
    ), "",
)


SORGHUM = Taxon(
    "sorghum", "Sorghum", "crop", "cereal", "Sudan, Butana and the Ethiopian margin (African savanna belt)", (
        claim(5.0, R.SAHEL_E, D, "Winchell et al. 2018 Afr Archaeol Rev 35:483 doi:10.1007/s10437-018-9314-2 (abstract): sorghum seed impressions on Butana Group pottery of the 4th millennium BC (5.95-4.95 ka) at Kassala 'displaying some domestication traits'; Winchell et al. 2017 Curr Anthropol 58:673 doi:10.1086/693898 reads them as domestication under way; Beldados et al. 2018 doi:10.1007/978-3-319-89839-1_22: still a wild/domestic mixture in the early 2nd millennium BC. 5.0 ka is the end of the 4th millennium BC; the table had 4.5 ka", origin=True, checked=True),
        claim(3.0, R.ARABIA, F, "sorghum: Yemen and Arabia ~3 ka (Fuller; Sabaean terraces); recalled, low confidence"),
        claim(3.0, R.CHAD_BASIN, F, "sorghum: Lake Chad basin ~3.5-3 ka (Gajiganna, Nigeria); recalled"),
        claim(3.0, R.EAST_INDIA, F, "sorghum: eastern India; recalled, low confidence"),
        claim(4.0, R.NW_INDIA, D, "sorghum: arrives in India by ~4-3.5 ka (Fuller; Rojdi, Gujarat); recalled", unverified="Rojdi date recalled from Fuller; Winchell 2018 (doi:10.1007/s10437-018-9314-2) covers the spread to India but its abstract gives no date"),
        claim(3.0, R.ETHIOPIA, F, "sorghum: Ethiopian highlands ~3 ka; recalled"),
        claim(3.0, R.SAHEL_W, F, "sorghum: West Africa ~3 ka with pearl millet; recalled"),
        claim(2.5, R.W_AFRICA_FOREST, F, "sorghum: West African savanna and forest margin ~2.5 ka; recalled, low confidence"),
        claim(2.0, R.GREAT_LAKES, F, "sorghum: Great Lakes with the Bantu iron/farming package ~2.5-2 ka; recalled"),
        claim(1.9, R.EAST_COAST, F, "sorghum: East African coast ~2 ka; recalled"),
        claim(1.8, R.ZAMBEZI, F, "sorghum: Zambezi, with Bantu-speaking farmers ~1.8 ka; recalled"),
        claim(1.65, R.SOUTH_AFRICA_FARMING, F, "sorghum: South Africa ~300 CE (1.65 ka) with Bantu-speaking farmers (Early Iron Age), the summer-rainfall east only; recalled; web summaries (mirror sites) only"),
        claim(2.0, R.NORTH_CHINA, F, "sorghum: China, late (first millennium CE) -- recalled, low confidence"),
        *old_world_to_americas(what="sorghum", latin=0.3, australia=None),
    ), "The Bantu expansion carried sorghum, pearl millet, cattle and iron south and east; the dates are those of Early Iron Age sites.",
)


PEARL_MILLET = Taxon(
    "pearl_millet", "Pearl millet", "crop", "cereal", "Sahel (Mali-Mauritania)", (
        claim(4.5, R.SAHEL_W, D, "Manning et al. 2011 J Archaeol Sci 38:312 doi:10.1016/j.jas.2010.09.007 (title): 4500-year-old domesticated pearl millet, Tilemsi Valley, Mali (the dated pottery temper may be too old); Winchell et al. 2018 doi:10.1007/s10437-018-9314-2 (abstract): fully domesticated pearl millet in southeastern Mali by the second half of the 3rd millennium BC", origin=True, checked=True),
        claim(3.0, R.CHAD_BASIN, F, "pearl millet: Lake Chad basin ~3 ka; recalled"),
        claim(4.0, R.SAHEL_E, F, "pearl millet at Kassala: 'possible pearl millet' in the 2nd millennium BC, mixed wild and domesticated (Beldados et al. 2018 doi:10.1007/978-3-319-89839-1_22, title and abstract as read by a research agent)", checked=True),
        claim(4.0, R.NW_INDIA, D, "pearl millet in Gujarat ~4 ka (Rojdi; Fuller); recalled", unverified="Rojdi date recalled from Fuller; no abstract found giving it"),
        claim(3.0, R.ETHIOPIA, F, "pearl millet: Ethiopian highlands ~3 ka; recalled"),
        claim(2.0, R.GREAT_LAKES, F, "pearl millet: Great Lakes ~2 ka; recalled"),
        claim(1.8, R.ZAMBEZI, F, "pearl millet: Zambezi with Bantu farmers ~1.8 ka; recalled"),
        claim(1.65, R.SOUTH_AFRICA_FARMING, F, "pearl millet: South Africa ~1.65 ka, the summer-rainfall east only; recalled"),
        *old_world_to_americas(what="pearl millet", latin=0.3, australia=None),
    ), "",
)


AFRICAN_RICE = Taxon(
    "african_rice", "African rice", "crop", "cereal", "Inland Niger Delta, Mali", (
        claim(2.5, R.NIGER_DELTA_INLAND, D, "Wang et al. 2014 Nat Genet 46:982 doi:10.1038/ng.3044 (abstract): cultivation in Africa dates back more than 3,000 years, one domestication along the Niger river; earliest archaeological grains at Dia, Inland Niger Delta, AMS 800-400 cal BC (2.75-2.35 ka), Champion et al. 2021 https://pmc.ncbi.nlm.nih.gov/articles/PMC7937602/ (citing Murray). 2.5 ka is the archaeological date; the genetic one is older", origin=True, checked=True),
        claim(1.5, R.W_AFRICA_FOREST, F, "African rice: Guinea coast ~1.5 ka; recalled"),
        claim(0.4, R.LATIN_AMERICA, H, "African rice to Americas with enslaved Africans, 1500s-1600s CE (Carney 2001 Black Rice); recalled"),
    ), "",
)


SOYBEAN = Taxon(
    "soybean", "Soybean", "crop", "pulse", "Northern and central China (disputed: Korea, Japan)", (
        claim(3.5, R.NORTH_CHINA, D, "Glycine max: small-seeded soybean as old as 9000-8600 cal BP in northern China, but large (selected) seeds in China only from the Shang through Han periods (3.6-2 ka), Lee et al. 2011 PLoS ONE 6:e26720 doi:10.1371/journal.pone.0026720 (abstract; the table cited this as Plant Physiol)", origin=True, checked=True),
        claim(5.0, R.KOREA_JAPAN, D, "soybean: directly AMS-dated seeds show selection for large size in Japan by 5000 cal BP (Middle Jomon) and in Korea by 3000 cal BP (Early Mumun), Lee et al. 2011 PLoS ONE 6:e26720 doi:10.1371/journal.pone.0026720 (abstract); whether Jomon soybean was domesticated is debated", origin=True, checked=True),
        claim(2.5, R.MANCHURIA, F, "soybean: Manchuria; recalled"),
        claim(2.0, R.SOUTH_CHINA, F, "soybean: south China; recalled, low confidence"),
        claim(1.5, R.SE_ASIA_MAINLAND, F, "soybean: Southeast Asia ~1.5 ka; recalled, low confidence"),
        claim(0.25, R.EUROPE_ALL, H, "soybean to Europe in the 1700s CE; recalled"),
        claim(0.25, R.NA_EAST, H, "soybean to North America in the 1760s CE (Franklin); recalled"),
    ), "",
)
