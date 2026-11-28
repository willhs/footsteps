---
title: Which open gridded population source for 1950-2025
date: 2026-11-29
status: decided
tags: [population, modern, ghsl, hyde, data-source]
---

# Which open gridded population source for 1950-2025

**Question.** Footsteps' 1950, 2000 and 2025 were HYDE's 1900 map scaled per UN region (research 0018,
direction 4). Which open gridded population source can replace them at HYDE's 5 arc-minute cells, with a licence
that allows redistribution and a download a script can make (no login, no bot check)?

**Answer.** GHS-POP R2023A (European Commission JRC) for 1980-2025, with HYDE 3.5's own modern grids as the
fallback once Will downloads them by hand. 1950-1970 have no reachable source, so they are a labelled rough blend
of HYDE 1900 and GHS-POP 1975. Built in task 0020.

## Candidates (checked 2026-11-29 from a Manager job, by `curl`)

| Source | Licence | Years | Resolution | Scripted download? | Verdict |
|---|---|---|---|---|---|
| **GHS-POP R2023A** (JRC, Schiavina et al. 2023) | CC BY 4.0 | 1975-2030 every 5 years (2025/2030 projected from 2020) | 3″ and 30″ in WGS84; 100 m / 1 km Mollweide | **Yes**: plain HTTPS directory on `jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_POP_GLOBE_R2023A/`, ~450 MB zip per epoch at 30″ | **Pick** |
| HYDE 3.5 1910-2025 (Klein Goldewijk, Utrecht) | CC BY 3.0 (as the 1900 grids) | 1910-2020 by 10, annual 2000-2025 | 5′ (same grid as today) | **No**: `geo.public.data.uu.nl/vault-hyde/`, the DOI landing page (`a DOI that redirects to `public.yoda.uu.nl`) and `landuse.sites.uu.nl` all return an Anubis proof-of-work challenge to `curl` | **Fallback** (Will downloads) |
| GPW v4.11 (CIESIN / SEDAC) | CC BY 4.0 | 2000-2020 by 5 | 30″ … 1° | No: Earthdata login | Rejected |
| WorldPop global (Southampton) | CC BY 4.0 | 2000-2020 annual (and 2015-2030 R2025A) | 3″ / 30″ | Yes (`hub.worldpop.org` answered 200) | Rejected: starts 2000, one product per country or a 30″ global mosaic per year; GHS covers more years from one consistent model |
| UN WUP 2018 cities | CC BY 3.0 IGO | 1950-2035 | points | No: the old `population.un.org/wup/Download/Files/*.xls` paths now 404 | Not a grid; GHS-UCDB used for cities instead |

What GHS-POP is: census and register counts (CIESIN GPW v4.11 inputs) disaggregated onto GHSL built-up
surface from Landsat and Sentinel-2, per epoch. So the counts are measured at administrative-unit level and the
placement within a unit is modelled from where buildings are. That is the same kind of estimate HYDE makes
(counts per unit, spread by a proxy), with a far better proxy.

## Checks on the pick

- GHS-POP 1975's world total read straight from the 30″ file is 4,069 M; UN WPP 2024 gives 4,071 M. Regional
  scaling factors to UN WPP at 1980-2025 stay close to 1 (task 0020's build log), so the map is GHS's own.
- The 30″ WGS84 grid is 43,202 × 21,384 pixels starting at 180.0079° W, 89.0996° N (one stray column off each
  edge). Every pixel goes to the 5′ cell holding its centre; GHS has no people north of 89.1° N or south of 89.1° S.
- `MAX_PEOPLE` (5 M per 5′ cell) holds to 2020 (densest 4.6 M). At 2025 three cells pass it (Dhaka 5.3 M, Karachi
  5.2 M, Kinshasa 5.1 M); clipping them loses 0.53 M of 8.2 B people, so `grid_image.py`'s encoding stays.
- The old 1900-scaled images decoded to 2,512 / 6,142 / 8,207 M at 1950 / 2000 / 2025 against UN targets of 2,508 /
  6,152 / 8,225 M; the new ones decode to 2,508 / 6,152 / 8,224 M. The UN targets are unchanged; the counter moves
  by at most 0.2 %, toward them.

## What the new map changes (decoded images, people within ~30 km)

| Place | 2025, 1900 scaled | 2025, GHS-POP |
|---|---|---|
| Lagos | 13.8 M | 14.5 M (top cell 2.1 M) |
| Shenzhen | 11.1 M | 21.4 M (top cell 2.0 M) |
| Phoenix | 0.18 M | 3.9 M |
| Brasília | 0 | 3.6 M |
| Tokyo | 14.1 M | 23.8 M |

Lagos was not missing: HYDE 1900 already had a dense Yorubaland, and Africa's ×7 factor made it large. The cities
HYDE 1900 had little or nothing at (Phoenix, Brasília) and the ones that outgrew their region (Shenzhen, Tokyo) were
the wrong ones.

## 1950-1970

GHS-POP starts in 1975 and HYDE 3.5's modern grids can't be fetched by script, so there is no measured map for
1950, 1960 or 1970. Each cell is `expm1((1 − w)·log1p(HYDE 1900) + w·log1p(GHS 1975))` with
`w = (year − 1900) / 75`, then scaled per region to UN WPP. Cities appear on the path to where they were in 1975;
growth into empty land (Brasília, founded 1960) starts from nothing in 1900, so it is spread across the whole
period, too early for Brasília. These years keep the app's "rough" label.

## Fallback: HYDE 3.5 modern grids

If Will wants HYDE's own 1950-1970 maps (or a check of GHS against HYDE), the files to fetch in a browser from
the HYDE 3.5 release on the Utrecht Yoda portal (`geo.public.data.uu.nl/vault-hyde/`, the same place the 1900 and
earlier grids came from) are the population-density grids `popd_1950AD.asc`, `popd_1960AD.asc` and
`popd_1970AD.asc`, saved to `data/raw/hyde-3.5/`. `grid_image.py 1950 1960 1970` then encodes them like any HYDE
year; to keep the counter on the UN table, scale them with `modern_population.py`'s `scale_to_un`. The portal's
file layout could not be listed from here (bot check), so the exact folder is for Will to find.

## Cities

The catalogue (Reba et al. 2016) stops at 1900. GHS-UCDB R2024A V1.2 (JRC, CC BY 4.0, same GHS-POP input) has
every urban centre with a main name and population for 1975-2030 every 5 years; the 1,904 centres of at least
300,000 in 2025 are a 225 KB table (`footstep-generator/anthropology/modern_cities.csv`). An urban centre is the
contiguous dense area, so a conurbation is one centre: Shenzhen is inside the Pearl River Delta centre GHS names
Guangzhou (43 M in 2025).

## Sources

- Schiavina M., Freire S., Carioli A., MacManus K. (2023): GHS-POP R2023A, GHS population grid multitemporal
  (1975-2030). European Commission, JRC. doi:10.2905/2FF68A52-5B5B-4A22-8F40-C41DA8332CFE
- GHS-UCDB R2024A V1.2: GHS Urban Centre Database 2025. European Commission, JRC.
- Klein Goldewijk K. et al., HYDE 3.5, Utrecht University (Yoda portal; landing page not readable by script).
- UN DESA Population Division (2024): World Population Prospects 2024, `WPP2024_TotalPopulationBySex.csv.gz`.
