"""Animals kept to ride and to carry, herded as well: horses, donkeys, camels, llamas, reindeer."""

from __future__ import annotations

from food import regions as R
from food.exchange import CROSBY, old_world_to_americas
from food.model import D, F, H, Taxon, claim
from food.sources import LARSON, NPS_PANIOLO, TE_ARA, TE_ARA_UNREAD

HORSE = Taxon(
    "horse", "Horse", "animal", "livestock", "Western Eurasian steppe (Botai ~5.5 ka; the modern lineage from the Don-Volga ~4.2 ka)", (
        claim(5.5, R.KAZAKH_STEPPE, D, "Outram et al. 2009 Science 323:1332 doi:10.1126/science.1168594 (abstract): horse domestication (metacarpal metrics, bridle wear, mare's milk residues) in the Eneolithic Botai culture of Kazakhstan, about 3500 BCE. These horses are NOT ancestors of modern horses (Gaunitz et al. 2018 Science 360:111 doi:10.1126/science.aao3297, abstract)", origin=True, checked=True),
        claim(1.08, R.ICELAND, H, "horses to Iceland, 874 CE (the Icelandic horse); recalled"),
        claim(3.0, R.SIBERIA_BELT, F, "horse: southern Siberia and the Altai ~3 ka (Pazyryk ~2.5 ka); recalled"),
        claim(3.0, R.MAGHREB, F, "horse: Maghreb ~3 ka (Carthaginian and Numidian horses); recalled"),
        claim(4.2, R.PONTIC_CASPIAN, D, "Librado et al. 2021 Nature 598:634 doi:10.1038/s41586-021-04018-9 (abstract): modern domestic horses come from the Western Eurasian steppes, especially the lower Volga-Don, and replaced almost all other populations as they expanded across Eurasia 'from about 2000 bc'. 4.2 ka (~2200 BCE) is the homeland date as given in news coverage of the paper, within 200 years of the abstract's figure", origin=True, checked=True),
        claim(4.0, R.UKRAINE, F, "horse: Ukraine and the Carpathian basin ~4.2-4 ka; recalled"),
        claim(3.8, R.CENTRAL_EUROPE, F, "horse: Bell Beaker/Corded Ware Europe ~4.5-3.8 ka; Librado 2021 shows the DOM2 spread after ~4 ka; recalled"),
        claim(3.8, R.NEAR_EAST, D, "horse: Near East and Anatolia, chariot era ~4-3.8 ka (Kikkuli, Hittite horse manual ~3.4 ka); recalled", unverified="chariot-era horse dates recalled; no source read"),
        claim(3.5, R.EGYPT_NILE, D, "horse: Egypt via the Hyksos ~3.7-3.5 ka (1650-1550 BCE); recalled", unverified="Hyksos-era dates recalled; no source read"),
        claim(3.5, R.IRAN_TURKMEN, F, "horse: Iran and Central Asia ~3.8-3.5 ka; recalled"),
        claim(3.5, R.W_MEDITERRANEAN, F, "horse: Iberia and Italy ~4-3.5 ka (Bell Beaker horses debated); recalled, low confidence"),
        claim(3.5, R.ATLANTIC_FRANCE, F, "horse: France ~3.5 ka; recalled"),
        claim(3.0, R.BRITAIN_IRELAND, F, "horse: Britain and Ireland ~3.5-3 ka (Bronze Age); recalled"),
        claim(3.5, R.S_SCANDINAVIA, F, "horse: southern Scandinavia ~3.5 ka (Bronze Age); recalled"),
        claim(3.3, R.NORTH_CHINA, D, "horse: Anyang, Shang China ~3.3 ka (1250 BCE), chariot burials; recalled", unverified="Anyang chariot-burial date recalled; no source read"),
        claim(3.5, R.NW_CHINA, F, "horse: northwest China ~3.5 ka; recalled"),
        claim(3.5, R.MONGOLIA, F, "horse: Mongolia ~3.5-3.2 ka (Deer Stone culture); recalled"),
        claim(3.0, R.NW_INDIA, F, "horse: India ~3.5-3 ka (Vedic-era), horses scarce in the monsoon belt; recalled, low confidence"),
        claim(2.7, R.KOREA_JAPAN, F, "horse: Korea ~2.5 ka, Japan ~1.7-1.6 ka (Kofun era); recalled"),
        claim(3.0, R.ETHIOPIA, F, "horse: the Horn of Africa and Nubia ~3.5-3 ka; recalled, low confidence"),
        claim(2.5, R.SAHEL_E, F, "horse: Nubia and Sudan ~2.7 ka (Kushite horses); recalled"),
        claim(1.5, R.SAHEL_W, F, "horse: West African Sahel ~1.5-1 ka (the West African horse trade); recalled, low confidence"),
        claim(0.47, R.CARIBBEAN, H, "horse: Hispaniola, 1493 CE (Columbus's second voyage); recalled"),
        claim(0.43, R.LATIN_AMERICA, H, "horse to the mainland: Cortes brought 16 horses to Mexico in 1519 CE; " + CROSBY),
        claim(0.35, R.SW_US, H, "horse: New Mexico 1598 CE (Onate); Plains peoples adopted horses ~1680-1750 CE after the Pueblo revolt, which dispersed Spanish stock; recalled"),
        claim(0.34, R.NA_EAST, H, "horse to eastern North America (De Soto 1539 CE; English colonies 1607); recalled"),
        claim(0.25, R.NA_WEST, H, "horse: Great Plains and Great Basin ~1700 CE; recalled"),
        claim(0.147, R.HAWAII, H, f"horse to Hawaii: first horses 1803, 'an American merchant ship brought four of them from California as gifts for Kamehameha I' ({NPS_PANIOLO})", checked=True),
        claim(0.136, R.NEW_ZEALAND, H, f"horse to New Zealand: a stallion and two mares from Australia, landed by Samuel Marsden at Rangihoua on 22 December 1814 ({TE_ARA})", unverified=TE_ARA_UNREAD),
        claim(0.16, R.AUSTRALIA, H, "horse to Australia, 1788 CE"),
        claim(0.4, R.SOUTH_CONE, H, "horse: Pampas and Patagonia, feral horses from Buenos Aires 1536/1580 CE; recalled"),
        claim(0.16, R.SOUTH_AFRICA, H, "horse to the Cape, 1653 CE; recalled"),
    ), "Wild horses lived in Eurasia and, until ~12 ka, in the Americas; domestic horses were absent from the Americas until 1493 CE.",
)


DONKEY = Taxon(
    "donkey", "Donkey", "animal", "pack", "Africa (a single domestication ~5000 BCE; the place in Africa is unresolved, northeast Africa here)", (
        claim(7.0, (R.EGYPT_NILE, R.ETHIOPIA), D, "Todd et al. 2022 Science 377:1172 doi:10.1126/science.abo3503 (abstract): modern donkey genomes support a single domestication in Africa ~5000 BCE (7 ka). The abstract does not say where, so the two northeast African boxes (Nile, Horn) stand for it. Rossel et al. 2008 PNAS 105:3715 doi:10.1073/pnas.0709692105 (abstract): ~5,000-year-old ass skeletons at Abydos, Egypt, the earliest evidence of transport use. The table had 6.0 ka and Egypt only", origin=True, checked=True),
        claim(5.0, R.SAHARA, F, "donkey: the Sahara and Sahel ~5-4.5 ka; recalled"),
        claim(5.0, R.NEAR_EAST, F, "donkey: Mesopotamia and the Levant ~5.5-5 ka (Uruk, Maadi); recalled"),
        claim(4.5, R.IRAN_TURKMEN, F, "donkey: Iran ~5 ka (caravan trade); recalled"),
        claim(4.5, R.INDUS, F, "donkey: Indus ~4.5 ka; recalled"),
        claim(3.5, R.W_MEDITERRANEAN, F, "donkey: Iberia and Italy ~3.5 ka (Bronze Age); recalled"),
        claim(3.0, R.GREECE_BALKANS, F, "donkey: Greece ~3.5-3 ka; recalled"),
        claim(2.5, R.ATLANTIC_FRANCE, F, "donkey: France ~2.5 ka; recalled"),
        claim(2.0, R.BRITAIN_IRELAND, F, "donkey: Britain with the Romans ~2 ka; recalled"),
        claim(3.5, R.ETHIOPIA, F, "donkey: Ethiopia and the Horn ~4-3.5 ka; recalled"),
        claim(3.5, R.NORTH_CHINA, F, "donkey: China ~3.5-2.5 ka (Han trade); recalled, low confidence"),
        claim(2.5, R.NW_CHINA, F, "donkey: northwest China ~2.5 ka; recalled"),
        claim(1.0, R.TURKANA, F, "donkey: East Africa ~2 ka; recalled, low confidence"),
        claim(0.46, R.CARIBBEAN, H, "donkey: Hispaniola 1495 CE; recalled"),
        *old_world_to_americas(what="donkeys and mules"),
    ), "",
)


DROMEDARY = Taxon(
    "dromedary", "Dromedary camel", "animal", "pack", "Southeast Arabian Peninsula", (
        claim(3.0, R.ARABIA_SE, D, "Almathen et al. 2016 PNAS 113:6707 doi:10.1073/pnas.1519508113 (abstract): wild dromedaries from the southeast Arabian Peninsula among the founders of the domestic gene pool; text (https://pmc.ncbi.nlm.nih.gov/articles/PMC4914195/): domestication 'likely happened in the late second millennium BCE', with camel bones shrinking ca. 1100-800 BCE; " + LARSON + " (text): from ca. 3000 BP. Camel bones at Ra's al-Hadd dated 2890-2580 BC (Curci 2014, snippet) are not shown to be domestic. The table had 3.5 ka", origin=True, checked=True),
        claim(3.0, R.ARABIA, F, "dromedary: across Arabia, the incense trade ~3.3-3 ka; recalled"),
        claim(3.0, R.NEAR_EAST, F, "dromedary: the Levant ~3 ka (Iron Age; a cause of the biblical anachronism debate, Sapir-Hen & Ben-Yosef 2013); recalled"),
        claim(2.7, R.IRAN_TURKMEN, F, "dromedary: Iran ~2.7 ka; recalled"),
        claim(2.5, R.EGYPT_NILE, F, "dromedary: Egypt ~2.5 ka (Persian conquest 525 BCE); recalled"),
        claim(2.0, R.NW_INDIA, F, "dromedary: Indus and Rajasthan ~2.5-2 ka; recalled, low confidence"),
        claim(2.0, R.SAHARA, F, "dromedary: the Sahara ~2 ka (Roman era), trans-Saharan trade by ~1.5 ka; recalled"),
        claim(2.5, R.ETHIOPIA, F, "dromedary: Horn of Africa; recalled, low confidence"),
        claim(1.2, R.SAHEL_W, F, "dromedary: West African Sahel ~1.3-1 ka; recalled"),
        claim(1.5, R.TURKANA, F, "dromedary: Kenya and the Horn pastoralists ~1.5 ka; recalled, low confidence"),
        claim(1.5, R.ATLANTIC_SAHARA, F, "dromedary: Mauritania and Western Sahara ~1.5 ka (the Sahrawi's camel pastoralism is some 1,500 years old, from a search summary of a pastoralism study); recalled, low confidence"),
        claim(2.5, R.HORN_SOMALIA, F, "dromedary: Somalia ~2.5 ka, as for the Ethiopian box; recalled, low confidence"),
        claim(0.17, R.AUSTRALIA, H, "dromedary to Australia, 1840 CE (imported for the outback); recalled"),
    ), "Camel losses (the Levant and the Sahara dry out) are not modelled.",
)


BACTRIAN = Taxon(
    "bactrian", "Bactrian camel", "animal", "pack", "Central Asia (northern Iran / Turkmenistan, doubted; the region is debated)", (
        claim(4.8, R.IRAN_TURKMEN, D, "Bactrian camel domestication 'in the late fourth and early third millennium before common era' (5.3-4.8 ka), Burger et al. 2019 Anim Genet 50:598 doi:10.1111/age.12858 (text, PMC6899786); 'the regions of domestication, however, are still a matter of debate', and an eastern Iran/Turkmenistan centre is doubted (Peters 1998, via a search summary)", origin=True,
              unverified="the date is supported (Burger 2019) but the place is not: the Iran/Turkmenistan box comes from older literature that later work doubts"),
        claim(4.0, R.KAZAKH_STEPPE, F, "Bactrian: Kazakh steppe and Bactria-Margiana ~4 ka; recalled"),
        claim(3.5, R.NW_CHINA, F, "Bactrian: Xinjiang and Gansu ~3.5-3 ka; recalled"),
        claim(3.0, R.MONGOLIA, F, "Bactrian: Mongolia ~3 ka; recalled"),
        claim(2.5, R.NORTH_CHINA, F, "Bactrian: north China, the Silk Road ~2.2 ka; recalled"),
        claim(2.5, R.NEAR_EAST, F, "Bactrian: Anatolia and the Near East ~2.5 ka (Assyrian reliefs); recalled"),
        claim(2.2, R.PONTIC_CASPIAN, F, "Bactrian: Black Sea steppe ~2 ka; recalled, low confidence"),
    ), "",
)


LLAMA = Taxon(
    "llama", "Llama and alpaca", "animal", "pack", "Central Andes (puna of Peru; llama from guanaco, alpaca from vicuna)", (
        claim(6.0, R.ANDES_C, D, "Kadwell et al. 2001 Proc R Soc B 268:2575 doi:10.1098/rspb.2001.1774 (abstract): alpaca linked to the vicuna, 'dating domestication to 6000-7000 years before present in the Peruvian Andes'; " + LARSON + " (text): llamas and alpacas domesticated from 6,000-5,000 BP (Mengoni Goñalons 2008). Llama date and place less certain", origin=True, checked=True),
        claim(4.0, R.ANDES_S, F, "llama: NW Argentina and N Chile ~4-3 ka; recalled"),
        claim(2.5, R.ANDES_N, F, "llama: Ecuador and Colombia ~2.5-2 ka; recalled, low confidence"),
        claim(1.2, R.CENTRAL_SOUTH_CHILE, F, "llama: central and south Chile (the Mapuche chilihueque); recalled, low confidence"),
    ), "Llamas never reached the lowland tropics or North America before 1492, which is why the Americas had no draught animals.",
)


REINDEER = Taxon(
    "reindeer", "Reindeer", "animal", "livestock", "Arctic Siberia (lower Ob, Yamal); Fennoscandia separately", (
        claim(2.0, (60, 75, 63, 70), D, "Losey et al. 2021 J Archaeol Method Theory 28:197 doi:10.1007/s10816-020-09455-w: reindeer harness parts (bridle cheekpieces) and draught-worn bones at Ust'-Polui on the lower Ob, ~2,000 years old, the earliest firm sign of domestic reindeer", origin=True,
              unverified="the ~2 ka date is read from the University of Alberta's summary of the paper (Folio, June 2020), not the paper's text"),
        claim(1.5, (88, 120, 48, 58), F, "reindeer: riding and pack reindeer among Sayan and Baikal peoples (Tofa, Tuvan Todzha, Evenki ancestors) in the first millennium CE; recalled, low confidence"),
        claim(1.1, R.N_FENNOSCANDIA, H, "reindeer: Ohthere (Ottar) of Halogaland told King Alfred, c. 890 CE, that he kept 600 tame reindeer; small tame herds, not yet large-scale herding; recalled"),
        claim(0.5, R.EAST_KOLA, F, "reindeer: the Sami of the Kola Peninsula kept small herds (17 a household on average) for transport 'for centuries if not millennia' before Komi-Izhma and Nenets herders arrived in 1884 (Istomin 2023 Pastoralism 13:11 doi:10.1186/s13570-023-00273-9, text); the ~1450 CE date is recalled, low confidence",
              unverified="Istomin gives no first date for Kola; ~1450 CE is a cautious round figure for 'centuries', recalled"),
        claim(1.0, (105, 150, 58, 73), F,"reindeer: Tungus (Evenki, Even) riding reindeer across Yakutia and the Okhotsk coast by ~1 ka; recalled, low confidence"),
        claim(0.3, (43, 115, 63, 77), H, "reindeer: large-scale tundra pastoralism among the Nenets and their neighbours, and Dolgan herding on Taymyr, from the 18th century (Krupnik 1993, Arctic Adaptations); recalled"),
        claim(0.3, (150, 180, 58, 70), H, "reindeer: large Chukchi and Koryak herds from the 17th-18th centuries; recalled"),
        claim(0.06, (-170, -140, 59, 72), H, "reindeer brought from Chukotka to Alaska in 1892 (Sheldon Jackson's programme); recalled"),
    ), "Reindeer were kept in small numbers for riding, pack and decoys long before the large herds of the last three centuries; this table says only when they were kept at all.",
)
