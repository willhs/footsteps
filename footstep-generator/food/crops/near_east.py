"""The Near Eastern founder crops, and the Neolithic front that carried them across Europe together."""

from __future__ import annotations

from food import regions as R
from food.exchange import old_world_to_americas
from food.model import D, F, H, Taxon, claim
from food.sources import ZEDER08

EUR = f"Neolithic spread: Pinhasi et al. 2005 PLoS Biol 3:e410 doi:10.1371/journal.pbio.0030410 (0.6-1.3 km/yr), {ZEDER08}; regional date recalled"
ZEDER11 = "Zeder 2011 Curr Anthropol 52:S221 doi:10.1086/659307; Fuller, Willcox & Allaby 2012 J Exp Bot 63:617 doi:10.1093/jxb/err307"
ARRANZ = "Arranz-Otaegui et al. 2016 PNAS 113:14001 doi:10.1073/pnas.1612797113"


def _neolithic_europe(crop: str) -> tuple:
    """The Near Eastern package's Neolithic fronts across Europe, shared by wheat, barley and pulses."""
    return (
        claim(9.5, R.ANATOLIA_C, F, f"{crop}: central Anatolia (Catalhoyuk ~9.4 ka); recalled"),
        claim(8.5, R.GREECE_BALKANS, D, f"{crop}: Greece ~8.5 ka: AMS dates on domestic seeds at Franchthi Cave put cereal cultivation 'during the first half of the seventh millennium BC' (Perles, Quiles & Valladas 2013 Antiquity 87:1001 doi:10.1017/s0003598x00049826, abstract); {EUR}", checked=True),
        claim(7.5, R.W_MEDITERRANEAN, D, f"{crop}: Italy, S France, Iberia ~5500-5400 BC (7.5 ka): short-lived samples put the Neolithic package 'around 5400 calendar B.C.' from central Italy to Portugal (Zilhao 2001 PNAS 98:14180 doi:10.1073/pnas.241522898, abstract), Iberia 'ca. 5500 Cal BC' (Martins et al. 2015 J Mediterr Archaeol 28:105 doi:10.1558/jmea.v28i1.27503, abstract). The table had 7.8 ka; both fall in the same gate era. Southern Italy's earlier Impressed Ware dates were not checked", checked=True),
        claim(7.5, R.CENTRAL_EUROPE, D, f"{crop}: LBK 'from about 5500 cal BC to soon after 5000 cal BC' (Whittle & Bickle 2013, The First Farmers of Central Europe, Proc Brit Acad 198, introduction abstract, openalex W1582383990, no DOI); {EUR}", checked=True),
        claim(7.0, R.ATLANTIC_FRANCE, F, f"{crop}: Atlantic France/Low Countries ~5000 BCE; {EUR}"),
        claim(7.0, R.UKRAINE, F, f"{crop}: Cucuteni-Trypillia and Bug-Dniester farmers ~7-6.5 ka; recalled"),
        claim(6.0, R.BRITAIN_IRELAND, D, f"{crop}: 'the cultivation of cereals arrived there in about 4000 cal BC' (Stevens & Fuller 2012 Antiquity 86:707 doi:10.1017/s0003598x00047864, abstract); Ireland is held to Britain's date, no Irish paper read; {EUR}", checked=True),
        claim(5.9, R.S_SCANDINAVIA, D, f"{crop}: first farmers of S Scandinavia, Early Neolithic I Funnel Beaker 3950-3500 cal BC (Gron & Rowley-Conwy 2017 Holocene 27:98 doi:10.1177/0959683616652705, abstract; Gron & Sorensen 2018 Antiquity 92:958 doi:10.15184/aqy.2018.71, c. 4000-3500 cal BC); {EUR}", checked=True),
        claim(4.8, R.BALTIC_E, F, f"{crop}: eastern Baltic, Corded Ware ~4.8 ka; recalled"),
        claim(4.0, R.N_FENNOSCANDIA, F, f"{crop}: northern Fennoscandia, barley only in practice ~4 ka; recalled, low confidence"),
    )


WHEAT = Taxon(
    "wheat", "Wheat (einkorn, emmer, then durum and bread wheat)", "crop", "cereal",
    "Fertile Crescent (Levant, upper Tigris-Euphrates, SE Anatolia)", (
        claim(10.5, R.NEAR_EAST, D, ARRANZ + " (abstract): domesticated-type cereal chaff in the southern-central Levant 'around 10.7-10.2 ka cal BP (early PPNB)', not until the middle and late PPNB on the Euphrates and in the east Fertile Crescent. Wider picture: " + ZEDER11 + " (abstract: origins began earlier than assumed; slow, not rapid, fixing of traits)", origin=True, checked=True),
        claim(8.0, R.CAUCASUS, F, "wheat: South Caucasus (Shulaveri-Shomu culture) ~8 ka; recalled"),
        claim(2.5, R.STEPPE_BELT_E, F, "wheat: steppe-edge farming in Kazakhstan and Mongolia (Xiongnu-era millet and barley fields ~2.2 ka); recalled, low confidence"),
        claim(7.0, R.MAGHREB, F, "wheat: Maghreb Neolithic ~7.5-7 ka (Morocco, Cyrenaica); recalled"),
        claim(3.0, R.SAHARA, F, "wheat: Saharan oases (Garamantes, Fezzan) ~3-2.5 ka; recalled, low confidence"),
        claim(6.0, R.ARABIA, F, "wheat and barley: Arabia, Neolithic oasis farming ~6-5 ka; recalled, low confidence"),
        claim(4.5, R.CENTRAL_ASIA_OASES, F, "wheat: Bactria-Margiana and Fergana oases ~4.5-4 ka; recalled"),
        claim(3.0, R.RUSSIA_VOLGA_URALS, F, "wheat and barley: Volga-Urals forest-steppe, Bronze Age ~3 ka; recalled, low confidence"),
        claim(0.35, R.SIBERIA_BELT, H, "wheat: Siberia with Russian colonisation from the 1580s CE (farming along the Trans-Siberian belt mostly 1700s-1800s); recalled"),
        claim(1.08, R.ICELAND, H, "barley and little wheat in Iceland from the Norse settlement, 874 CE; recalled"),
        claim(0.51, R.AZORES, H, "wheat to the Azores with the Portuguese settlement, from 1439 CE (an early export crop); recalled"),
        *_neolithic_europe("wheat"),
        claim(7.0, R.EGYPT_NILE, F, "wheat: Fayum and Nile valley ~7.2-7.0 ka; recalled"),
        claim(8.5, R.IRAN_TURKMEN, F, "wheat: Iranian plateau and Jeitun (Turkmenistan) ~8.5-8 ka; recalled"),
        claim(8.5, R.INDUS, D, "wheat: Mehrgarh, Baluchistan, 9-8.5 ka (Jarrige); recalled", unverified="Mehrgarh crop dates (Jarrige, Costantini) are in books and excavation reports; no abstract found to check them"),
        claim(4.5, R.NW_INDIA, F, "wheat: Harappan Gujarat and the Punjab plain ~4.5 ka (Fuller 2011); recalled"),
        claim(3.5, R.GANGES_E, F, "wheat: Ganges valley ~3.5 ka; recalled, low confidence"),
        claim(3.9, R.NW_CHINA, D, "wheat: Gansu and Xinjiang around 1900 BCE (3.85 ka), Long et al. 2018 Nature Plants 4:272 doi:10.1038/s41477-018-0141-x (abstract); earliest direct dates in East Asia at Donghuishan, Gansu, early 2nd millennium BC, Flad et al. 2010 Holocene 20:955 doi:10.1177/0959683609358914 (abstract). The earlier table value, 4.5 ka, was the lower Yellow River date, not Gansu", checked=True),
        claim(4.6, R.NORTH_CHINA, D, "wheat: lower Yellow River (Shandong) around 2600 BCE (4.6 ka), Long et al. 2018 Nature Plants 4:272 doi:10.1038/s41477-018-0141-x (abstract); the authors read it as an exotic good arriving by steppe routes", checked=True),
        claim(3.0, R.ETHIOPIA, F, "wheat and barley: Ethiopian highlands, pre-Aksumite ~3 ka; recalled, low confidence"),
        claim(2.8, R.KOREA_JAPAN, F, "wheat and barley: Korea and Japan ~2.8-2.4 ka; recalled"),
        *old_world_to_americas(what="wheat"),
    ), "Plant-domestication timing is contested: Fuller's 'protracted' model has traits evolving over 2-3 ka after first cultivation.",
)


BARLEY = Taxon(
    "barley", "Barley", "crop", "cereal", "Fertile Crescent (also a possible second centre in Tibet, disputed)", (
        claim(10.5, R.NEAR_EAST, D, ARRANZ + " (abstract): domesticated-type cereal chaff (wheat and barley) in the southern-central Levant 'around 10.7-10.2 ka cal BP (early PPNB)'. Wider picture: " + ZEDER11, origin=True, checked=True),
        claim(8.0, R.CAUCASUS, F, "barley: South Caucasus (Shulaveri-Shomu culture) ~8 ka; recalled"),
        claim(2.5, R.STEPPE_BELT_E, F, "barley: steppe-edge farming in Kazakhstan and Mongolia (Xiongnu-era millet and barley fields ~2.2 ka); recalled, low confidence"),
        claim(7.0, R.MAGHREB, F, "barley: Maghreb Neolithic ~7.5-7 ka; recalled"),
        claim(3.0, R.SAHARA, F, "barley: Saharan oases ~3 ka; recalled, low confidence"),
        claim(6.0, R.ARABIA, F, "barley: Arabia ~6-5 ka; recalled, low confidence"),
        claim(4.5, R.CENTRAL_ASIA_OASES, F, "barley: Central Asian oases ~4.5 ka; recalled"),
        claim(3.0, R.RUSSIA_VOLGA_URALS, F, "barley: Volga-Urals ~3 ka; recalled, low confidence"),
        claim(0.35, R.SIBERIA_BELT, H, "barley: Siberia with Russian colonisation, 1600s CE; recalled"),
        claim(1.08, R.ICELAND, H, "barley in Iceland from the Norse settlement, 874 CE; recalled"),
        *_neolithic_europe("barley"),
        claim(7.0, R.EGYPT_NILE, F, "barley: Fayum ~7 ka; recalled"),
        claim(8.5, R.IRAN_TURKMEN, F, "barley: Iranian plateau, Jeitun ~8.5-8 ka; recalled"),
        claim(8.5, R.INDUS, D, "barley: Mehrgarh ~9-8.5 ka (the earliest crop there); recalled", unverified="Mehrgarh crop dates (Jarrige, Costantini) are in books and excavation reports; no abstract found to check them"),
        claim(4.5, R.NW_INDIA, F, "barley: Harappan ~4.5 ka; recalled"),
        claim(4.0, R.NW_CHINA, F, "barley: Gansu ~4 ka; recalled"),
        claim(3.6, R.TIBET, D, "barley: Tibetan plateau, permanent settlement from ~3.6 ka once suitable crops such as barley arrived, Chen et al. 2015 Science 347:248 doi:10.1126/science.1259172 (abstract); the earliest directly dated barley and wheat there are ~1400 cal BC (3.35 ka), d'Alpoim Guedes et al. 2015 PNAS 112:5625 doi:10.1073/pnas.1423708112 (snippet); Guedes et al. 2015 Science 348:872 comment that barley cannot grow as high as claimed", checked=True),
        claim(3.0, R.ETHIOPIA, F, "barley: Ethiopian highlands ~3 ka; recalled, low confidence"),
        claim(2.8, R.KOREA_JAPAN, F, "barley: Korea ~3 ka, Japan ~2.5 ka; recalled"),
        *old_world_to_americas(what="barley"),
    ), "Tibetan 'six-row naked' barley may have an independent origin (Dai et al. 2012 PNAS 109:16969 doi:10.1073/pnas.1215265109: Tibet 'one of the centers of domestication'); not modelled as a second centre.",
)


NE_PULSES = Taxon(
    "ne_pulses", "Lentil, pea, chickpea, bitter vetch (Near Eastern pulses)", "crop", "pulse", "Fertile Crescent", (
        claim(10.5, R.NEAR_EAST, D, ZEDER11 + ": founder pulses in the PPNB crop package ~10.5 ka. Recalled", origin=True,
              unverified=ARRANZ + " dates cereal chaff only, and Zeder 2011 is paywalled; no abstract found dating domestic lentil, pea, chickpea or bitter vetch"),
        claim(8.0, R.CAUCASUS, F, "pulses: South Caucasus (Shulaveri-Shomu culture) ~8 ka; recalled"),
        claim(7.0, R.MAGHREB, F, "pulses: Maghreb ~7 ka; recalled"),
        claim(6.0, R.ARABIA, F, "pulses: Arabia; recalled, low confidence"),
        claim(4.5, R.CENTRAL_ASIA_OASES, F, "pulses: Central Asian oases; recalled"),
        claim(0.35, R.SIBERIA_BELT, H, "pulses: Siberia with Russian colonisation; recalled, low confidence"),
        *_neolithic_europe("pulses"),
        claim(7.0, R.EGYPT_NILE, F, "pulses: Nile valley with the Fayum package; recalled"),
        claim(8.5, R.IRAN_TURKMEN, F, "pulses: Iranian plateau; recalled"),
        claim(8.5, R.INDUS, F, "pulses: Mehrgarh (lentil, pea); recalled"),
        claim(4.5, R.NW_INDIA, F, "pulses: Harappan; recalled"),
        claim(4.0, R.NORTH_CHINA, F, "pulses: pea and lentil reach China as part of the wheat-barley package; recalled, low confidence"),
        claim(3.0, R.ETHIOPIA, F, "pulses: Ethiopian highlands; recalled, low confidence"),
        *old_world_to_americas(what="pulses"),
    ), "",
)
