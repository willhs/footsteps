"""Modern city figures for the settlement catalogue, from the GHS Urban Centre Database R2024A (JRC, CC BY 4.0).

Reba et al. 2016 (settlements.py) stops at 1900, and cityPopulation returns 0 after a city's last figure, so
without this no city is named or placed after 1900. GHS-UCDB gives every urban centre's population for
1975-2030 every 5 years, from the same GHS-POP grid the modern people images use (modern_population.py).

  --extract GPKG  write the committed compact table modern_cities.csv (centres of at least MIN_PEOPLE in 2025)
  (default)       merge modern_cities.csv into footsteps-web/public/settlements.json

A centre within MATCH_KM of a Reba city, or of the same name within NAME_MATCH_KM (a big centre's centroid can sit
between its cores), adds its figures to that city (keeping the Reba name; Reba's 1900
figure then runs into GHS's 1975 one, at a constant growth rate: cityPopulation, `CONSTANT_GROWTH_FROM`). Otherwise it is a new
`ucdb:` city, given `fadeFrom` = FADE_FROM so it fades in rather than switching on at 1975. An urban centre is the
contiguous dense built-up area, so a merged region is one centre: Shenzhen is inside GHS's Pearl River Delta
centre, named Guangzhou. Run by path from the repository root.
"""
from __future__ import annotations

import argparse
import csv
import json
import math
import re
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TABLE = Path(__file__).resolve().parent / "modern_cities.csv"
CATALOG = ROOT / "footsteps-web/public/settlements.json"
YEARS = tuple(range(1975, 2026, 5))
MIN_PEOPLE = 300_000  # in 2025; the UN's own "city" threshold in World Urbanization Prospects
MATCH_KM = 25  # a Reba point and a GHS centroid this close are the same city
NAME_MATCH_KM = 100  # ...or this close with the same name (Guangzhou's centroid is 44 km from Reba's point)
BIG_FACTOR = 5  # a city this many times bigger in 1900 beats a nearer one (see pick_city)
FADE_FROM = 1950  # a GHS-only city's `fadeFrom`: it fades in on a straight line from 0 here to its first GHS figure (not a measured figure)
SOURCE = {
    "citation": "Mari Rivero et al. 2024, GHS Urban Centre Database 2025 (GHS-UCDB R2024A V1.2), European Commission JRC",
    "url": "https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_UCDB_GLOBE_R2024A/GHS_UCDB_GLOBE_R2024A/V1-2/",
    "licence": "CC BY 4.0",
    "years": [YEARS[0], YEARS[-1]],
    "min_people_2025": MIN_PEOPLE,
}
MOLLWEIDE_R = 6378137.0  # ESRI:54009, the UCDB centroids' projection


def mollweide_to_lonlat(x: float, y: float) -> tuple[float, float]:
    theta = math.asin(max(-1.0, min(1.0, y / (MOLLWEIDE_R * math.sqrt(2)))))
    lat = math.asin((2 * theta + math.sin(2 * theta)) / math.pi)
    lon = math.pi * x / (2 * MOLLWEIDE_R * math.sqrt(2) * math.cos(theta))
    return math.degrees(lon), math.degrees(lat)


def extract(gpkg: Path, out: Path = TABLE) -> int:
    pops = ", ".join(f"h.GH_POP_TOT_{y}" for y in YEARS)
    query = f"""
        select g.ID_UC_G0, g.GC_UCN_MAI_2025, g.GC_CNT_GAD_2025, c.GC_UCC_LON_2025, c.GC_UCC_LAT_2025, {pops}
        from GHSL_UCDB_THEME_GENERAL_CHARACTERISTICS_GLOBE_R2024A g
        join UC_centroids c using (ID_UC_G0)
        join GHSL_UCDB_THEME_GHSL_GLOBE_R2024A h using (ID_UC_G0)
        where h.GH_POP_TOT_2025 >= ? order by h.GH_POP_TOT_2025 desc"""
    with sqlite3.connect(gpkg) as db:
        rows = db.execute(query, (MIN_PEOPLE,)).fetchall()
    with out.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(["id", "name", "country", "lon", "lat", *YEARS])
        for uid, name, country, x, y, *people in rows:
            lon, lat = mollweide_to_lonlat(x, y)
            writer.writerow([uid, name, country, f"{lon:.4f}", f"{lat:.4f}", *(round(p) for p in people)])
    return len(rows)


def read_table(path: Path = TABLE) -> list[dict]:
    with path.open(encoding="utf-8", newline="") as handle:
        return [{"uid": row["id"], "name": row["name"], "lon": float(row["lon"]), "lat": float(row["lat"]),
                 "observations": [[y, float(row[str(y)])] for y in YEARS if float(row[str(y)]) > 0]}
                for row in csv.DictReader(handle)]


def distance_km(a: dict, b: dict) -> float:
    rad = math.pi / 180
    h = (math.sin((b["lat"] - a["lat"]) * rad / 2) ** 2
         + math.cos(a["lat"] * rad) * math.cos(b["lat"] * rad) * math.sin((b["lon"] - a["lon"]) * rad / 2) ** 2)
    return 12742 * math.asin(math.sqrt(min(1.0, h)))


def centre_names(name: str) -> list[str]:
    """Every name in a UCDB name: "Rotterdam [The Hague]" names Rotterdam and The Hague."""
    return [part.strip().casefold() for part in re.split(r"[\[\]]", name) if part.strip()]


def pick_city(near: list[tuple[float, dict]], names: list[str]) -> dict:
    """A city the centre names wins (the first-named, for "Takasaki [Maebashi]"). Otherwise the nearest, unless
    a city BIG_FACTOR times bigger in 1900 is also in range: Delft (31k) sat nearer "Rotterdam [The Hague]"
    than Rotterdam (368k) did."""
    def rank(city: dict) -> int:
        return names.index(city["name"].casefold()) if city["name"].casefold() in names else len(names)
    if any(rank(c) < len(names) for _, c in near):
        return min(near, key=lambda pair: (rank(pair[1]), pair[0]))[1]
    nearest = min(near, key=lambda pair: pair[0])[1]
    biggest = max((c for _, c in near), key=lambda c: c["observations"][-1][1])
    return biggest if biggest["observations"][-1][1] >= BIG_FACTOR * nearest["observations"][-1][1] else nearest


def merge(cities: list[dict], centres: list[dict]) -> list[dict]:
    """Cities with modern figures added. Each Reba city takes at most one centre (the biggest, as
    `centres` is read biggest first); a centre with no Reba city within MATCH_KM becomes its own city.
    Only a Reba city with a 1900 figure can take a centre: one whose figures stop earlier would be interpolated
    across the gap to 1975 (cityPopulation), inventing people in years up to 1900 that had none.
    Idempotent: figures after 1900 and `ucdb:` cities from an earlier merge are dropped first."""
    old = [{**c, "observations": [o for o in c["observations"] if o[0] <= 1900]}
           for c in cities if not c["id"].startswith("ucdb:")]
    for city in old:
        city["source"] = city["source"].replace("+ucdb", "")
    taken: set[str] = set()
    added = []
    for centre in centres:
        near = [(distance_km(c, centre), c) for c in old
                if c["id"] not in taken and abs(c["lat"] - centre["lat"]) < 1
                and c["observations"] and c["observations"][-1][0] == 1900]
        names = centre_names(centre["name"])
        near = [(d, c) for d, c in near
                if d <= MATCH_KM or (d <= NAME_MATCH_KM and c["name"].casefold() in names)]
        if near:
            city = pick_city(near, names)
            taken.add(city["id"])
            city["observations"] = city["observations"] + centre["observations"]
            city["source"] += "+ucdb"
        else:
            added.append({"id": f"ucdb:{centre['uid']}", "name": centre["name"], "lon": centre["lon"],
                          "lat": centre["lat"], "observations": centre["observations"], "fadeFrom": FADE_FROM,
                          "source": "ucdb"})
    return old + added


def merge_catalog(catalog: dict, table: Path = TABLE) -> dict:
    catalog["cities"] = merge(catalog["cities"], read_table(table))
    catalog.setdefault("sources", {})["ucdb"] = SOURCE
    return catalog


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--extract", type=Path, help="GHS_UCDB_GLOBE_R2024A.gpkg to rebuild modern_cities.csv from")
    parser.add_argument("--catalog", type=Path, default=CATALOG)
    args = parser.parse_args()
    if args.extract:
        print(json.dumps({"centres": extract(args.extract), "output": str(TABLE)}))
        return
    catalog = merge_catalog(json.loads(args.catalog.read_text()))
    args.catalog.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(json.dumps({"cities": len(catalog["cities"]),
                      "matched": sum("ucdb" in c["source"] and not c["id"].startswith("ucdb:") for c in catalog["cities"]),
                      "new": sum(c["id"].startswith("ucdb:") for c in catalog["cities"]),
                      "bytes": args.catalog.stat().st_size}))


if __name__ == "__main__":
    main()
