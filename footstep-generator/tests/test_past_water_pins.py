"""The past-water build, pinned byte for byte, so that reshaping the pipeline cannot move a level, a date or a shore.

The real inputs (Terrarium tiles, the CRC806 zips, the PLOS figure, ETOPO1) are not in the repo, so there are two pins:

  * COMMITTED: each input is rebuilt from the committed files themselves (an elevation that floods to the committed mask, a figure
    painted from it, lake labels counted from the manifest), and the build must write every committed file again, byte for byte.
    This covers the manifests' every word and the encodings.
  * MADE UP: the steps that read the missing data (tile decoding, the flood, the close-up shore, the figure tracing, the polygon
    rasteriser, lake levels, river cells, which cells count as fresh water) run on invented inputs (past_water_fakes.py). Their hashes
    (past_water_made_up_hashes.json) were written by the four scripts this pipeline replaced, at ec50faa.

The freshwater distance transform (water_distance.py) takes over a minute on the world grid and is not part of the pipeline's shape,
so by default the committed distance patches are handed back and the made-up builds use a stand-in. FOOTSTEPS_REAL_DISTANCE=1
computes Mega-Chad's and the Basin of Mexico's for real, from the committed static image, and holds them to the committed bytes too.
The LGM's needs its river lines, so it is always handed back.
"""
import hashlib
import json
import os
import re
import sys
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import past_water as pw
import past_water_build
import past_water_lgm as lgm
import past_water_mesopotamia as meso
import past_water_shore
import water_distance as wd
from past_water_places import MESOPOTAMIA, PLACES
from tests import past_water_fakes as fakes

STATIC = wd.OUT / "water_distance.webp"
FIGURE = MESOPOTAMIA.shape
MADE_UP = json.loads((Path(__file__).parent / "past_water_made_up_hashes.json").read_text())
REAL_DISTANCE = os.environ.get("FOOTSTEPS_REAL_DISTANCE") == "1"
NAMES = [p.id for p in PLACES]


def build(name: str, work: Path) -> Path:
    """Build one place from whatever the test has put in place of its inputs; returns the folder written."""
    out = work / "out"
    out.mkdir()
    past_water_build.build(next(p for p in PLACES if p.id == name), out, tiles=work / "tiles", src=work / "src", baseline=STATIC)
    return out


# --- COMMITTED: inputs rebuilt from the committed files ---------------------------------------------------------------------

def manifest_of(name: str) -> dict:
    return json.loads((pw.OUT / f"{name}.json").read_text())


def wet_pixels(entry: dict) -> np.ndarray:
    return pw.read_gray(pw.OUT / entry["file"]) > 127


def hand_back_distance(patch, name: str) -> None:
    d = manifest_of(name)["epochs"][0]["distance"]
    codes = pw.read_gray(pw.OUT / d["file"])
    patch.setattr(pw, "distance_patch", lambda cells, baseline: (pw.Patch(d["x0"], d["y0"], d["width"], d["height"]), codes, d["cells_changed"]))


def flooding_to(name: str, dry_m: float, wet_m: float, islands: tuple = ()):
    """A stand-in for `window_elevation`: low where the committed mask (and the carved islands) is wet, high elsewhere, with one dry pixel
    at each of the committed lowest and highest heights."""
    manifest = manifest_of(name)
    entry = manifest["epochs"][0]["mask"]

    def elevation(folder, window):
        r0, r1, c0, c1 = pw.window_pixels(window)
        elev = np.full((r1 - r0, c1 - c0), dry_m, dtype=np.float32)
        y, x = np.nonzero(wet_pixels(entry))
        elev[y + entry["y0"] - r0, x + entry["x0"] - c0] = wet_m
        for lat, lon in islands:
            elev[int((90 - lat) / pw.PIXEL_DEG) - r0, int((lon + 180) / pw.PIXEL_DEG) - c0] = wet_m
        elev[1, 1] = manifest["build"]["window_min_m"]
        elev[1, 3] = manifest["build"]["window_max_m"]
        return elev

    return elevation


def rebuilt_mega_chad(patch, work: Path) -> None:
    patch.setattr(pw, "fetch_window_tiles", lambda *a: None)
    patch.setattr(pw, "window_elevation", flooding_to("mega_chad", dry_m=400.0, wet_m=300.0))
    if not REAL_DISTANCE:
        hand_back_distance(patch, "mega_chad")


def rebuilt_texcoco(patch, work: Path) -> None:
    islands = tuple((i["lat"], i["lon"]) for i in manifest_of("texcoco")["islands"])
    shore = manifest_of("texcoco")["epochs"][0]["shore"]
    patch.setattr(pw, "fetch_window_tiles", lambda *a: None)
    patch.setattr(pw, "window_elevation", flooding_to("texcoco", dry_m=2300.0, wet_m=2200.0, islands=islands))
    patch.setattr(past_water_shore, "shore_elevation", lambda *a: (np.zeros(1), shore["x0"], shore["y0"]))
    patch.setattr(past_water_shore, "shore", lambda *a: (wet_pixels(shore), float(shore["area_km2"])))
    if not REAL_DISTANCE:
        hand_back_distance(patch, "texcoco")


def painted_figure(path: Path) -> Path:
    """Fig 6 painted back from the three committed masks: each figure pixel is blue where the 2.5' pixel under its centre is wet."""
    rgb = np.full((3200, 1500, 3), 255, np.uint8)
    (sx, ix), south, north, west, east = meso.fit(FIGURE.ticks_x), *FIGURE.region
    for offset, epoch in zip(FIGURE.panel_offset_px.values(), manifest_of("mesopotamia")["epochs"]):
        entry = epoch["mask"]
        wet = wet_pixels(entry)
        sy, iy = meso.fit([(p + offset, d) for p, d in FIGURE.ticks_y])
        ys = np.arange(int(sy * north + iy) - 4, int(sy * south + iy) + 5)
        xs = np.arange(int(sx * west + ix) - 4, int(sx * east + ix) + 5)
        rows = np.clip(np.floor((90 - (ys + 0.5 - iy) / sy) / pw.PIXEL_DEG).astype(int) - entry["y0"], 0, entry["height"] - 1)
        cols = np.clip(np.floor(((xs + 0.5 - ix) / sx + 180) / pw.PIXEL_DEG).astype(int) - entry["x0"], 0, entry["width"] - 1)
        rgb[np.ix_(ys, xs)] = np.where(wet[np.ix_(rows, cols)][..., None], np.array([0, 100, 200], np.uint8), 255)
    Image.fromarray(rgb).save(path)
    return path


def rebuilt_mesopotamia(patch, work: Path) -> None:
    figure = painted_figure(work / "figure.png")
    patch.setattr(meso, "fetch", lambda *a: figure)


def labelled_lakes() -> tuple[pw.Patch, np.ndarray, dict, dict]:
    """Lake labels, names and levels that give the committed LGM mask and manifest: the listed lakes get their pixel counts, lakes 0-3
    the levels the level check reports, and the rest of the wet pixels are shared among enough unlisted lakes."""
    manifest = manifest_of("lgm_europe")
    entry = manifest["epochs"][0]["mask"]
    with Image.open(pw.OUT / entry["file"]) as im:
        rgb = np.asarray(im.convert("RGB")).astype(np.int32)
    wet = rgb[..., 0] > 127
    level = np.where(wet, rgb[..., 1] * 256 + rgb[..., 2] - pw.LEVEL_OFFSET, 0)
    labels = np.zeros(wet.shape, np.int32)
    names: dict[int, str | None] = {}
    levels: dict[int, float] = {}

    def give(index: int, at: float, count: int) -> None:
        free = np.flatnonzero((wet & (level == at) & (labels == 0)).ravel())[:count]
        assert len(free) == count
        labels.ravel()[free] = index + 1
        levels[index + 1] = at

    for row in manifest["lakes"]:
        names[row["index"]] = row["name"]
        give(row["index"], row["level_m"], row["pixels"])
    left = {int(m): int(((level == m) & wet & (labels == 0)).sum()) for m in np.unique(level[wet])}
    stated = {int(i): row["shore_median_m"] for i, row in manifest["level_check"].items()}
    unlisted = [i for i in range(manifest["lakes_total"]) if i not in names]
    wanted = manifest["lakes_total"] - manifest["lakes_below_the_grid"] - len(manifest["lakes"])  # unlisted lakes with pixels
    chunks: list[tuple[int, int]] = []  # (level, pixels), each small enough to stay unlisted
    for at, n in left.items():
        if n:
            chunks += [(at, len(part)) for part in np.array_split(np.arange(n), -(-n // lgm.LISTED_PIXELS))]
    while len(chunks) < wanted:
        i = max(range(len(chunks)), key=lambda k: chunks[k][1])
        at, n = chunks[i]
        chunks[i:i + 1] = [(at, n // 2), (at, n - n // 2)]
    assert len(chunks) == wanted
    for index in unlisted:  # lakes 0-3 come first: each needs the level its check states
        if index in stated:
            k = next(k for k, (at, _) in enumerate(chunks) if at == stated[index])
        elif chunks:
            k = 0
        else:
            break
        at, n = chunks.pop(k)
        give(index, at, n)
    return pw.Patch(entry["x0"], entry["y0"], entry["width"], entry["height"]), labels, names, levels


def rebuilt_lgm(patch, work: Path) -> None:
    import pandas as pd
    where, labels, names, levels = labelled_lakes()
    manifest = manifest_of("lgm_europe")
    total = manifest["lakes_total"]

    class Lakes(dict):
        geometry = [None] * total

        def __len__(self):
            return total

    lakes = Lakes(Name_2=pd.Series([names.get(i) for i in range(total)], dtype=object))
    elev = np.zeros(labels.shape, np.float32)
    for label, m in levels.items():
        elev[labels == label] = m
    patch.setattr(lgm, "fetch", lambda *a: {})
    patch.setattr(lgm, "read", lambda paths: (lakes, range(manifest["rivers_total"])))
    patch.setattr(lgm, "lake_labels", lambda _: (where, labels))
    patch.setattr(lgm, "etopo_at", lambda _: elev)
    patch.setattr(lgm, "fresh_cells", lambda *a: np.zeros(1))  # any cells: the patch is handed back
    hand_back_distance(patch, "lgm_europe")


REBUILT = {"mega_chad": rebuilt_mega_chad, "lgm_europe": rebuilt_lgm, "mesopotamia": rebuilt_mesopotamia, "texcoco": rebuilt_texcoco}


@pytest.mark.parametrize("name", NAMES)
def test_the_build_writes_every_committed_file_again_byte_for_byte(name, tmp_path, monkeypatch):
    REBUILT[name](monkeypatch, tmp_path)
    out = build(name, tmp_path)
    committed = {p.name for p in pw.OUT.iterdir() if re.match(rf"{name}[._]", p.name)}
    assert {p.name for p in out.iterdir()} == committed
    for file in sorted(committed):
        assert (out / file).read_bytes() == (pw.OUT / file).read_bytes(), file


# --- MADE UP: the steps that read data the repo does not hold ----------------------------------------------------------------

def made_up(name: str, patch, work: Path) -> None:
    patch.setattr(wd, "distance_metres", fakes.no_distance)
    if name == "mega_chad":
        fakes.serve_tiles(patch, fakes.chad_bowl)
    elif name == "texcoco":
        fakes.serve_tiles(patch, fakes.mexico_bowl)
    elif name == "mesopotamia":
        figure = fakes.scribbled_figure(work / "figure.png", meso.fit, FIGURE.ticks_x, FIGURE.ticks_y, FIGURE.panel_offset_px)
        patch.setattr(meso, "fetch", lambda *a: figure)
    else:
        paths, etopo = fakes.lgm_sources(work)
        patch.setattr(lgm, "ETOPO", etopo)
        patch.setattr(lgm, "fetch", lambda *a: paths)


@pytest.mark.parametrize("name", NAMES)
def test_the_build_of_made_up_inputs_is_what_the_replaced_scripts_wrote(name, tmp_path, monkeypatch):
    made_up(name, monkeypatch, tmp_path)
    out = build(name, tmp_path)
    assert {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in out.iterdir()} == MADE_UP[name]
