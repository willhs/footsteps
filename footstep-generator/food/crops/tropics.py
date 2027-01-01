"""Planted (not sown) crops of New Guinea, the wet tropics and the Pacific."""

from __future__ import annotations

from food import regions as R
from food.exchange import CROSBY
from food.model import D, F, H, Taxon, claim

TARO = Taxon(
    "taro", "Taro", "crop", "root", "New Guinea highlands and mainland/island Southeast Asia (likely several centres)", (
        claim(10.0, R.NEW_GUINEA, D, "Denham et al. 2003 Science 301:189 doi:10.1126/science.1085255: taro used at Kuk Swamp by 10.2-9.9 ka, cultivation by ~6.9-6.4 ka (checked, abstract); Fullagar et al. 2006: taro starch on stone tools from ~28 ka (not domestication)", origin=True, checked=True),
        claim(4.5, R.SE_ASIA_MAINLAND, F, "taro: mainland Southeast Asia with the first farmers ~4.5-4 ka (Higham, Ban Non Wat); before that Hoabinhian foragers. Domestication here is poorly dated (Matthews 1995); recalled, low confidence"),
        claim(5.0, R.ISLAND_SEA, F, "taro: Island SE Asia ~5 ka with early food production; recalled, low confidence"),
        claim(3.0, R.MELANESIA_W, D, "taro: Lapita ~3.3-3 ka (Kirch); recalled", unverified="Lapita plant dates (Kirch) are in books; no abstract found"),
        claim(2.8, R.FIJI_SAMOA, D, "taro: Fiji/Samoa ~2.9-2.7 ka with the Lapita expansion; recalled", unverified="Lapita plant dates (Kirch) are in books; no abstract found"),
        claim(1.2, R.POLYNESIA_E, F, "taro: eastern Polynesia ~1.2-1.0 ka; recalled"),
        claim(0.9, R.HAWAII, F, "taro: Hawaii ~0.8-1.0 ka (wet-field kalo); recalled"),
        claim(0.7, R.NEW_ZEALAND, F, "taro: New Zealand, limited by cold, ~0.7 ka; recalled"),
        claim(2.5, R.SOUTH_INDIA, F, "taro: India ~2.5 ka; recalled, low confidence"),
        claim(2.5, R.SOUTH_CHINA, F, "taro: South China ~2.5 ka; recalled, low confidence"),
        claim(2.5, R.EGYPT_NILE, F, "taro: Egypt/Mediterranean ~2.3 ka (Greek and Roman writers); recalled, low confidence"),
        claim(1.5, R.W_AFRICA_FOREST, F, "taro: West Africa ~1.5 ka via the Indian Ocean or the Nile; recalled, low confidence"),
        claim(1.5, R.MADAGASCAR, F, "taro: Madagascar ~1.5 ka with Austronesian-speaking settlers; recalled"),
    ), "Taro's domestication was multi-centre and its timing is among the weakest in this table.",
)


BANANA = Taxon(
    "banana", "Banana and plantain", "crop", "fruit", "New Guinea highlands (Musa acuminata hybrids), Island SE Asia", (
        claim(6.7, R.NEW_GUINEA, D, "Denham et al. 2003 Science 301:189 doi:10.1126/science.1085255: intensively cultivated Musa at Kuk Swamp by 6.95-6.44 ka (checked, abstract); the seed-phytolith record at Kuk goes to ~10 ka", origin=True, checked=True),
        claim(5.0, R.ISLAND_SEA, F, "banana: Island SE Asia; recalled, low confidence"),
        claim(3.0, R.SOUTH_INDIA, F, "banana: South India ~3 ka; recalled, low confidence"),
        claim(3.0, R.SE_ASIA_MAINLAND, F, "banana: mainland SE Asia ~3-2.5 ka; recalled, low confidence"),
        claim(3.0, R.MELANESIA_W, F, "banana: Lapita region ~3 ka; recalled"),
        claim(2.8, R.FIJI_SAMOA, F, "banana: Fiji/Samoa with Lapita; recalled"),
        claim(1.2, R.POLYNESIA_E, F, "banana: eastern Polynesia; recalled"),
        claim(2.5, R.CAMEROON_NIGERIA, D, "banana (Musa) phytoliths at Nkang, Cameroon, 'first millennium BC': Mbida et al. 2000 J Archaeol Sci 27:151 doi:10.1006/jasc.1999.0447 (title); dated 800-400 cal BC (2.75-2.35 ka) and the Musa identification is 'preliminary' (Neumann & Hildebrand 2009 Ethnobot Res Appl 7:353). Lejju et al. 2006 J Archaeol Sci 33:102 doi:10.1016/j.jas.2005.06.015 claim Musa at Munsa, Uganda, in the 4th millennium BC, which Neumann & Hildebrand do not accept. Contested", checked=True),
        claim(2.0, R.GREAT_LAKES, F, "banana: Great Lakes ~2 ka -> the highland banana region; recalled, low confidence"),
        claim(1.5, R.EAST_COAST, F, "banana: East African coast ~1.5 ka (Indian Ocean trade); recalled, low confidence"),
        claim(1.5, R.MADAGASCAR, F, "banana: Madagascar ~1.5 ka; recalled"),
        claim(0.45, R.LATIN_AMERICA, H, "banana to Santo Domingo in 1516 CE (Berlanga); recalled"),
        claim(0.4, R.CARIBBEAN, H, "banana to the Caribbean, 1516 CE; recalled"),
    ), "Banana is a hybrid and sterile crop, so there is little genetic or archaeological trail beyond phytoliths.",
)


YAM = Taxon(
    "yam", "Yams (Dioscorea)", "crop", "root", "West Africa (D. rotundata), Southeast Asia and New Guinea (D. alata, D. esculenta)", (
        claim(5.0, R.W_AFRICA_FOREST, D, "Dioscorea rotundata: West African forest-savanna yam, cultivated by ~5-3 ka; Scarcelli et al. 2019 Sci Adv 5:eaaw1947 doi:10.1126/sciadv.aaw1947: West Africa as a cradle of domestication, but 'the lack of archaeological remains precludes dating' it. 5.0 ka is a guess", origin=True,
              unverified="no archaeological date exists (Scarcelli 2019); the figure is a guess"),
        claim(5.0, R.NEW_GUINEA, D, "D. alata and D. nummularia in Melanesia ~5-4 ka; Lebot; recalled, low confidence", origin=True,
              unverified="Lebot's yam dates are in books; no source found"),
        claim(5.0, R.ISLAND_SEA, F, "yam: Island SE Asia (D. alata); recalled, low confidence"),
        claim(3.0, R.MELANESIA_W, F, "yam: Lapita ~3 ka; recalled"),
        claim(2.8, R.FIJI_SAMOA, F, "yam: Fiji/Samoa with Lapita; recalled"),
        claim(1.2, R.POLYNESIA_E, F, "yam: eastern Polynesia; recalled"),
        claim(3.0, R.CAMEROON_NIGERIA, F, "yam: Nigeria and Cameroon; recalled, low confidence"),
        claim(2.0, R.CONGO_BASIN, F, "yam: Congo basin with Bantu farmers; recalled, low confidence"),
        claim(1.5, R.SOUTH_INDIA, F, "yam: India (D. alata) ~2 ka; recalled, low confidence"),
        claim(1.5, R.MADAGASCAR, F, "D. alata to Madagascar ~1.5 ka; recalled"),
        claim(0.4, R.LATIN_AMERICA, H, "yam to Americas with the slave trade, 1500s CE; recalled"),
    ), "Yam dates are among the weakest here; treat them as ranges, not years.",
)


SUGARCANE = Taxon(
    "sugarcane", "Sugarcane", "crop", "sweet", "New Guinea (Saccharum officinarum)", (
        claim(6.0, R.NEW_GUINEA, D, "Saccharum officinarum domesticated in New Guinea, c. 6-8 ka (Daniels & Daniels; Grivet; recalled, low confidence). Garsmeur et al. 2025 Cell 188:7252 doi:10.1016/j.cell.2025.09.017: domesticated from S. robustum in the New Guinea region, ~8,000 years ago per the CIRAD press release (the abstract gives no date)", origin=True,
              unverified="the ~8 ka date is genomic inference from a press release; no archaeological date was found, and 6.0 ka is the conservative end"),
        claim(3.0, R.MELANESIA_W, F, "sugarcane: Lapita region and Island SE Asia; recalled, low confidence"),
        claim(3.0, R.ISLAND_SEA, F, "sugarcane: Island SE Asia ~3 ka; recalled, low confidence"),
        claim(2.5, R.SOUTH_INDIA, F, "sugarcane: India (sugar refining by ~2.4 ka); recalled, low confidence"),
        claim(2.0, R.NW_INDIA, F, "sugarcane: northern India ~2 ka; recalled, low confidence"),
        claim(1.5, R.SOUTH_CHINA, F, "sugarcane: South China ~1.5 ka (Tang sugar from ~660 CE); recalled, low confidence"),
        claim(1.3, R.NEAR_EAST, F, "sugarcane: Persia and Mesopotamia ~1.3 ka (Arab agricultural revolution); recalled"),
        claim(1.0, R.EGYPT_NILE, F, "sugarcane: Egypt ~1.2 ka; recalled"),
        claim(0.5, R.W_MEDITERRANEAN, F, "sugarcane: Sicily, Andalusia and Madeira 1000-1450 CE; recalled"),
        claim(0.45, R.CARIBBEAN, H, "sugarcane to Hispaniola 1493-1500s CE; " + CROSBY),
        claim(0.43, R.LATIN_AMERICA, H, "sugarcane to Brazil and Spanish America 1500s CE; " + CROSBY),
    ), "",
)
