"""Every past-water place, one entry each: when it holds, where its water stands, what that rests on and how sure we are.

`past_water_build.py` turns an entry into its committed files (public/pastwater/); docs/ops/past-water.md explains each place. An entry
is data only. What differs in the modelling is its `shape`:

  Flood     everything joined to a seed at or below a level, on the Terrarium relief (Mega-Chad, the Basin of Mexico, and the usual
            way to add an old lake); `Shore` adds a finer shore for the close-up
  Polygons  published lake and river outlines, a level per lake (past_water_lgm.py)
  Figure    coast stages traced from a published figure (past_water_mesopotamia.py)

Dates are calendar years BP from 1950: 11,500 BP is app year -9550, not -11500.
"""

from __future__ import annotations

from dataclasses import dataclass

BP_ZERO = 1950  # calendar year of 0 BP


@dataclass(frozen=True)
class Epoch:
    """A span of years in which a place's water holds, both ends inclusive. The id is unique across places; 0 means no epoch."""
    id: int
    name: str
    from_bp: int  # calendar years BP, the older end
    to_bp: int  # the younger end

    @property
    def from_year(self) -> int:
        return BP_ZERO - self.from_bp

    @property
    def to_year(self) -> int:
        return BP_ZERO - self.to_bp


@dataclass(frozen=True)
class Stage:
    """One epoch of a place, with the words its manifest says about it."""
    epoch: Epoch
    state: str
    water: str


@dataclass(frozen=True)
class Shore:
    """A finer shore for the close-up only: Terrarium at `zoom` on a grid `scale` times finer than 2.5′, smoothed, flooded from the
    lake's seed at `level_m`, the lake's islands carved as discs of `island_km` radius. Every lake in `lakes` must come out wet."""
    zoom: int
    scale: int
    window: tuple[float, float, float, float]  # south, north, west, east (degrees)
    floor_m: float  # pits below this (quarries, DEM holes) are raised to it before smoothing
    smooth_px: int  # box radius, three passes
    level_m: float
    area_range_km2: tuple[int, int]
    island_km: dict[str, float]
    lakes: dict[str, tuple[float, float]]  # name -> (lat, lon)


@dataclass(frozen=True)
class Flood:
    """Water is every 2.5′ pixel joined to `seed` through pixels at or below `level_m`; `window` is the lid on the flood, which must
    not reach its edge."""
    level_m: float
    seed: tuple[float, float]  # lat, lon
    window: tuple[float, float, float, float]  # south, north, west, east (degrees)
    islands: tuple[tuple[float, float, str], ...] = ()  # lat, lon, name: carved out of the lake
    area_range_km2: tuple[int, int] | None = None  # the build fails outside it
    fresh_south_of: float | None = None  # only the lake south of this latitude is fresh water; None: all of it
    shore: Shore | None = None


@dataclass(frozen=True)
class Polygons:
    """Published lake polygons and river lines, as zipped shapefiles pinned by sha256."""
    base_url: str
    files: dict[str, str]  # name -> sha256
    not_fresh: tuple[str, ...]  # names of the brackish to hypersaline lakes
    stated_level_m: dict[int, int]  # lake index -> the altitude its source states: a check on the computed level, not an input
    distance_to: str  # in words: what the freshwater distance is measured to


@dataclass(frozen=True)
class Figure:
    """Coast stages traced from a figure of map panels on a graticule, one panel per stage."""
    file: str
    url: str
    sha256: str
    region: tuple[float, float, float, float]  # south, north, west, east: the only part of the panels used
    region_why: str
    ticks_x: tuple[tuple[int, int], ...]  # graticule ticks (figure pixel, degrees), shared by the panels
    ticks_y: tuple[tuple[int, int], ...]  # the first panel's
    panel_offset_px: dict[str, int]  # panel -> how far below the first it sits; in the order of the place's stages


@dataclass(frozen=True)
class Place:
    id: str  # names the files
    label: str
    short: str
    summary: str
    evidence: str  # how the water is known: modelled, published, interpreted
    datum: str
    shape: Flood | Polygons | Figure
    stages: tuple[Stage, ...]
    sources: dict[str, object]  # what it rests on, by what it is for
    uncertainty: tuple[str, ...]  # how sure we are
    dates_from: tuple[str, ...]  # the publications named in `sources` that give its dates; empty if none does
    licence: str | None = None
    area_reference_km2: dict[str, object] | None = None
    unknown_is_not: str = "dry"  # outside its epochs: "unknown, which is not the same as ..."
    between_epochs: str | None = None
    repaints_earth: bool = True  # False: too small to see on the globe's Earth image
    replaces_old_lake: bool = False  # Mega-Chad: the flag also takes away terrain_image.py's old faded lake
    first_format: bool = False  # Mega-Chad was built first, in a slightly different file format, kept so its bytes do not change

    def __post_init__(self) -> None:
        for name in ("sources", "uncertainty", "evidence"):
            if not getattr(self, name):
                raise ValueError(f"{self.id}: a place names its {name}")
        said = " ".join(map(str, self.sources.values()))
        if any(not str(v).strip() for v in [*self.sources.values(), *self.uncertainty]):
            raise ValueError(f"{self.id}: a source or uncertainty is blank")
        missing = [who for who in self.dates_from if who not in said]
        if missing:
            raise ValueError(f"{self.id}: dates_from {missing} is not in its sources")
        panels = len(self.shape.panel_offset_px) if isinstance(self.shape, Figure) else 1
        if len(self.stages) != panels:
            raise ValueError(f"{self.id}: {type(self.shape).__name__} takes {panels} stage(s), not {len(self.stages)}")


# --- the places ------------------------------------------------------------------------------------------------------------

MEGA_CHAD = Place(
    id="mega_chad",
    label="Mega-Chad highstand (modelled, experimental)",
    short="Mega-Chad lake",
    summary="Lake Mega-Chad: the basin-connected 329 m contour of a modern DEM (metres above the geoid, not the year's ocean), "
            "highstand 11.5–5 ka BP (calendar years BP from 1950), modelled; its water is assumed fresh.",
    evidence="modelled",
    datum="metres above the geoid (mean sea level) as in Terrarium and ETOPO1 heights; not relative to the year's global ocean level",
    # 329 m is the height terrain_image.py already used (Drake & Bristow 2006); the seed is inside today's Lake Chad.
    shape=Flood(level_m=329.0, seed=(13.0, 14.3), window=(5.0, 26.0, 6.0, 27.0)),
    stages=(Stage(Epoch(1, "highstand", 11_500, 5_000), "highstand at level_m, no fade or partial stage", "fresh (assumed)"),),
    sources={
        "level": "Drake & Bristow 2006, The Holocene 16: 901-911 (shorelines of palaeolake Chad; spill to the Benue at ~330 m); "
                 "329 m is the level terrain_image.py already used",
        "chronology": "Armitage, Bristow & Drake 2015, PNAS 112 (28): highstand by ~11.5 ka BP, held to ~5 ka BP; calendar BP from 1950",
        "freshwater": "assumed: the overflowing highstand lake is counted as fresh water (Natural Earth rivers and lakes stay as they are)",
    },
    dates_from=("Armitage, Bristow & Drake 2015",),
    uncertainty=(
        "The shoreline is the 329 m contour of a modern 2.4 km DEM connected to Lake Chad: sediment, tectonics and DEM error since move "
        "it by km on flat ground.",
        "The highstand was not constant between ~11.5 and ~5 ka BP; fluctuations inside the window are not modelled.",
        "Dates are the published highstand window, not dated shorelines at every year.",
        "Whether the shore water was fresh, brackish or seasonal is assumed, not measured.",
        "Nothing is said outside the window: not dry, not wet.",
    ),
    area_reference_km2={"value": 361_000, "source": "Armitage, Bristow & Drake 2015 (early to mid-Holocene Mega-Chad area)"},
    unknown_is_not="a dry lakebed",
    replaces_old_lake=True,
    first_format=True,
)

LGM_BASE_URL = "https://crc806db.uni-koeln.de/data/Z/Z2/"
LGM_FILES = {  # sha256 of the bytes fetched 2026-11-21
    "LGM_Lakes.zip": "8bd5e7e815cf414967459b2cfbf027136043c503abcd562045a61720e238f940",
    "LGM_River.zip": "04661e387f56bbe2b5c7fef4bf00713a4c78c05d3c970ee78e2fc563bb2e9711",
}

LGM_EUROPE = Place(
    id="lgm_europe",
    label="European LGM lakes and rivers (published vectors, experimental)",
    short="LGM lakes and rivers",
    summary="European LGM lakes and rivers: one published snapshot (CRC806, compiled maps), 26.5–19 ka BP only; lakes keep groups out, "
            "fresh ones and the rivers count as fresh water. No Black Sea in the data.",
    evidence="published vectors (compiled maps), levels estimated",
    datum="lake levels in metres above mean sea level as in ETOPO1 (estimated from each lake's shore); outlines in WGS84 degrees",
    shape=Polygons(
        base_url=LGM_BASE_URL, files=LGM_FILES,
        not_fresh=("Caspian Sea", "Aral Sea", "Sarygamysh Lake", "Lake Lisan"),  # their Name_2
        stated_level_m={0: 145, 1: 137, 2: 150, 3: 180},  # pk22_ice_4 text
        distance_to="LGM rivers and fresh lakes",
    ),
    stages=(Stage(Epoch(2, "LGM snapshot", 26_500, 19_000),
                  "one snapshot of the published LGM reconstruction, held unchanged through the window; never interpolated",
                  "lakes: fresh (assumed) except the Caspian, Aral, Sarygamysh and Lisan; rivers: fresh (assumed)"),),
    sources={
        "data": "Verheul, J., Zickel, M., Becker, D., Willmes, C. (2015): LGM major inland waters of Europe - GIS dataset. "
                "CRC806-Database, doi:10.5880/SFB806.14",
        "files": {name: {"url": LGM_BASE_URL + name, "sha256": sha} for name, sha in LGM_FILES.items()},
        "levels": "ETOPO1 4' (data/raw/etopo/etopo_4min.nc), median of each lake's shore pixels",
        "chronology": "the dataset's temporal metadata: LGM, 26,500-19,000 yBP (Clark et al. 2009); taken as calendar BP from 1950",
    },
    dates_from=("Clark et al. 2009",),
    uncertainty=(
        "One reconstruction stands for 7,500 years: lakes filled, drained and moved with the ice front inside the window.",
        "Outlines come from maps of different scales and authors; some river reaches are GEBCO flow routes, not observed channels.",
        "Lake levels are the median modern height of each outline's shore, not dated shorelines (they only set the close-up's water "
        "plane): the Polish ice-dammed lakes come out 30-60 m below the altitudes their sources state, Lake Lisan at -263 m where its LGM "
        "stand was nearer -160 m; the Caspian and Aral outlines are much larger than today and their LGM-age stands are debated.",
        "Freshness is assumed from the lake's kind (ice-dammed and river lakes fresh; the Caspian, Aral, Sarygamysh and Lisan not).",
        "The Black Sea is not in the dataset: its LGM level is not modelled here.",
        "Nothing is said outside the window: not dry, not wet.",
    ),
    licence="CC-BY (CRC806 metadata PDF; dataset page: attribution required, commercial use and derivations allowed); version not stated",
)

MESO_FIGURE_URL = "https://journals.plos.org/plosone/article/figure/image?size=large&id=10.1371/journal.pone.0329084.g006"
MESO_FIGURE_SHA256 = "e1794698bcb22c6d6164e859bfa44834a749d8b3e0d56b3cf801d624bfff54cd"


def _meso_stage(epoch: Epoch, panel: str) -> Stage:
    return Stage(epoch, f"Fig 6{panel} traced as it is drawn, held through the window; not interpolated to the next stage",
                 "sea (the Gulf and its bay): not fresh")


MESOPOTAMIA = Place(
    id="mesopotamia",
    label="Mesopotamian coast stages (interpreted from a published figure, experimental)",
    short="Mesopotamian coast",
    summary="Mesopotamian coast: three stages traced from Giosan & Goodman 2025 (Fig 6, CC BY 4.0), interpreted, head of the Gulf only; "
            "the sea keeps groups out and is not fresh water.",
    evidence="interpreted: traced from Giosan & Goodman 2025 Fig 6, a schematic reconstruction",
    datum="outlines traced on the figure's own graticule (plate carree, WGS84 degrees assumed); water at the year's global sea level",
    shape=Figure(
        file="journal.pone.0329084.g006.png", url=MESO_FIGURE_URL, sha256=MESO_FIGURE_SHA256,
        region=(29.8, 33.5, 44.0, 49.5),
        region_why="the head of the Gulf, where the stages differ from today; elsewhere the figure is today's coast generalised",
        # Read off the figure. The panels' frames start at rows 44, 1115 and 2191.
        ticks_x=((470, 40), (622, 42), (775, 44), (927, 46), (1232, 50), (1384, 52)),
        ticks_y=((82, 40), (235, 38), (387, 36), (692, 32), (996, 28)),
        panel_offset_px={"a": 0, "b": 1071, "c": 2147},
    ),
    # Each panel is held about 500 years either side of its date; a's window covers both "~8000 BP" and "7,000 years ago".
    stages=(
        _meso_stage(Epoch(3, "~7-8 ka BP (Fig 6a)", 8_000, 6_501), "a"),
        _meso_stage(Epoch(4, "~6 ka BP (Fig 6b)", 6_500, 5_500), "b"),
        _meso_stage(Epoch(5, "~4 ka BP (Fig 6c)", 4_500, 3_500), "c"),
    ),
    sources={
        "figure": "Giosan, L. & Goodman, R. C. (2025) Tidal irrigation and the rise of Sumer. PLOS ONE 20(8): e0329084, Fig 6 "
                  "(doi:10.1371/journal.pone.0329084.g006)",
        "figure_url": MESO_FIGURE_URL,
        "figure_sha256": MESO_FIGURE_SHA256,
        "dates": "panel labels ~8000 / ~6000 / ~4000 BP; caption '7,000, 6,000 and 4,000 years ago'; taken as calendar BP from 1950",
    },
    dates_from=("Giosan, L. & Goodman, R. C. (2025)",),  # the figure's own labels and caption
    uncertainty=(
        "A schematic figure, not a survey: the paper states its reconstruction is synoptic; the traced shore is good to a few km at best.",
        "Panel a is labelled ~8000 BP but captioned 7,000 years ago; its window covers both.",
        "Each stage is held about 500 years either side; the coast moved continuously in between and the gaps say nothing.",
        "Modern heights under the bay are later delta sediment; the close-up flattens them to the sea.",
        "Nothing is said outside the stages or outside the region: not dry, not wet.",
    ),
    licence="CC BY 4.0 (the article and its figures); the traced outlines are a derivative, attributed",
    between_epochs="5,500-4,501 BP falls between the ~6 ka and ~4 ka stages: no scenario, geography unknown",
)

TEXCOCO = Place(
    id="texcoco",
    label="Lakes of the Basin of Mexico (modelled, experimental)",
    short="Basin of Mexico lakes",
    summary="The five lakes of the Basin of Mexico (Zumpango, Xaltocan, Texcoco, Xochimilco, Chalco) before the colonial drainage: "
            "the basin-connected 2270 m contour of a smoothed modern DEM, calibrated to the lakes' area, 4 ka BP to 1600 CE, modelled; "
            "Tenochtitlan's island is kept dry; only the southern lakes count as fresh water.",
    evidence="modelled",
    datum="metres above the geoid on Terrarium zoom 6 averaged to 2.5' (smoothed: the level is calibrated to area on this surface, "
          "not the lakes' surveyed ~2236-2240 m)",
    shape=Flood(
        # CALIBRATED, not surveyed: the lakes stood at ~2236-2240 m, but the zoom-6 relief averaged to 2.5' lifts the narrow floor,
        # and 2270 m is the lowest level at which the fill reaches all five lakes.
        level_m=2270.0,
        seed=(19.45, -99.0),  # the middle of Lake Texcoco
        window=(18.8, 20.6, -99.8, -98.2),  # round the basin, clear of its rim
        islands=((19.4326, -99.1332, "Tenochtitlan"), (19.4515, -99.1370, "Tlatelolco")),
        area_range_km2=(1_000, 2_000),  # the lake system's usual range at contact
        fresh_south_of=19.34,  # Xochimilco and Chalco
        shore=Shore(
            zoom=11,  # ~75 m pixels here
            scale=20,  # 7.5" (~230 m)
            window=(18.95, 20.0, -99.45, -98.70),  # the basin floor
            floor_m=2225.0,
            smooth_px=2,  # ~0.5 km, enough to flatten the city's buildings and fill
            level_m=2250.0,  # lowest level at which the smoothed fill reaches all five lakes (2245 m misses Zumpango); calibrated
            area_range_km2=(1_000, 1_600),
            island_km={"Tenochtitlan": 1.6, "Tlatelolco": 1.0},  # together ~11 km2, near the island's ~13 km2 by 1519
            lakes={"Zumpango": (19.80, -99.12), "Xaltocan": (19.70, -99.05), "Texcoco": (19.45, -99.0),
                   "Xochimilco": (19.27, -99.09), "Chalco": (19.25, -98.95)},
        ),
    ),
    # Formative shore villages to the eve of the Desagüe (1607). The lakes shrank over three centuries after: not modelled.
    stages=(Stage(Epoch(6, "before the drainage", 4_000, 350),
                  "the lakes at their calibrated level, held through the window; seasonal and yearly swings not modelled",
                  "brackish to saline (Texcoco, Xaltocan, Zumpango); fresh (Xochimilco, Chalco): only the southern lakes give fresh water"),),
    sources={
        "level": "calibrated: the lowest level at which the fill reaches all five lakes, checked against the lakes' usual area; "
                 "the surveyed lake surface was ~2236-2240 m",
        "chronology": "lakes present through the Holocene; held from 4 ka BP (Formative shore villages) to 1600 CE, before the Desagüe "
                      "of Huehuetoca begun in 1607",
        "freshwater": "Texcoco saline, Xochimilco and Chalco fresh (spring-fed), Zumpango and Xaltocan brackish; Nezahualcoyotl's dike "
                      "(~1449) separated fresh from salt water in the western lake",
    },
    dates_from=(),  # GAP for Will: no publication is named for the 4 ka BP start or the lakes' presence through the Holocene
    uncertainty=(
        "The shoreline is a contour of a 2.4 km DEM averaged to 4.6 km, calibrated to area: the shape is the basin floor's, not a mapped "
        "shore.",
        "The close-up's shore is a contour of today's smoothed ground at 2250 m: the city has sunk up to ~10 m since 1900 and the "
        "lakebed was filled, so it is a sketch of the shore, not a survey.",
        "The lakes rose and fell with the seasons and the years; one level is held for 3,650 years.",
        "Only Tenochtitlan and Tlatelolco are kept dry; other islands (Xaltocan, Mixquic), the causeways and the chinampas are not "
        "modelled.",
        "Which parts were fresh is simplified to a latitude line south of the city.",
        "Nothing is said before 4 ka BP or after 1600: not dry, not wet.",
    ),
    licence="derived from AWS Terrarium elevation tiles (public-domain and openly licensed DEMs, attribution per the tiles' notice)",
    area_reference_km2={"range": [1_000, 2_000],
                        "source": "the lake system's area at contact as usually given (about 1,000-2,000 km2, varying with season and "
                                  "year; e.g. Sanders, Parsons & Santley 1979, The Basin of Mexico)"},
    unknown_is_not="a dry basin",
    repaints_earth=False,  # one 1,600 km2 lake is a few pixels of the globe; the close-up draws it
)

PLACES: tuple[Place, ...] = (MEGA_CHAD, LGM_EUROPE, MESOPOTAMIA, TEXCOCO)  # the order the app's notes list them in
