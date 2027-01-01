from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

import site_terrain
from claim_checks import ROOT
from claim_checks.model import Box, Facts, Fault

TERRAIN = ROOT / "footsteps-web" / "public" / "sites" / "site_terrain.webp"
LOWEST_SEA_M = 130  # about how far the sea stood below today's at the last glacial maximum


class Land:
    """Is there ground in a place? Today's, plus the shelf the lowest sea left dry (the terrain the site ranking reads)."""

    def __init__(self, path: Path = TERRAIN):
        depth, sea_share, _, _ = site_terrain.decode(path)
        self.land = (depth <= LOWEST_SEA_M) | (sea_share < 0.5)
        self.h, self.w = self.land.shape

    def xy(self, lon: float, lat: float) -> tuple[float, float]:
        return (lon + 180) / 360 * self.w, (90 - lat) / 180 * self.h

    def in_box(self, box: Box) -> bool:
        west, south, east, north = box
        (left, top), (right, bottom) = self.xy(west, north), self.xy(east, south)
        return bool(self.land[int(top):int(np.ceil(bottom)), int(left):int(np.ceil(right))].any())

    def in_polygon(self, polygon: tuple) -> bool:
        points = [self.xy(lon, lat) for lon, lat in polygon]
        xs, ys = zip(*points)
        left, top = int(min(xs)), int(min(ys))
        ground = self.land[top:int(max(ys)) + 1, left:int(max(xs)) + 1]  # only the polygon's own extent is drawn
        mask = Image.new("1", (ground.shape[1], ground.shape[0]))
        ImageDraw.Draw(mask).polygon([(x - left, y - top) for x, y in points], fill=1)
        return bool((np.asarray(mask) & ground).any())


def on_globe(lon: float, lat: float) -> bool:
    return -180 <= lon <= 180 and -90 <= lat <= 90


def find(facts: Facts) -> Iterator[Fault]:
    for claim in facts.claims:
        fix = (f"correct the coordinates from the source, written here as {claim.form.place}: longitude -180 to 180, "
               "latitude -90 to 90, west of a box less than its east and south less than north, and some of it on land "
               f"(today's, or sea floor no deeper than {LOWEST_SEA_M} m)")
        for box in claim.boxes:
            west, south, east, north = box
            what = f"box W{west} S{south} E{east} N{north}"
            if not (on_globe(west, south) and on_globe(east, north) and west < east and south < north):
                yield Fault(claim.file, claim.entry, f"{what} is empty or off the globe", fix)
            elif not facts.land.in_box(box):
                yield Fault(claim.file, claim.entry, f"{what} holds no land", fix)
        for i, polygon in enumerate(claim.polygons, 1):
            if len(polygon) < 3 or not all(on_globe(*point) for point in polygon):
                yield Fault(claim.file, claim.entry, f"polygon {i} has under three points or one off the globe", fix)
            elif not facts.land.in_polygon(polygon):
                yield Fault(claim.file, claim.entry, f"polygon {i} holds no land", fix)
