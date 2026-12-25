"""The committed tiles of the site terrain and water distance are the whole images, pixel for pixel.

The app places a close view's groups from the tiles and the whole map's from the whole images (tiledRaster.ts), so a
tile that differs would move groups. Fails when an image is rebuilt without its tiles: run image_tiles.py.
"""
import json
import sys
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import image_tiles

Image.MAX_IMAGE_PIXELS = None


@pytest.mark.parametrize("image", image_tiles.IMAGES, ids=lambda p: p.stem)
def test_committed_tiles_are_the_whole_image(image):
    tile_deg = json.loads(image.with_suffix(".json").read_text())["tile_degrees"]
    assert tile_deg == image_tiles.TILE_DEG
    with Image.open(image) as opened:
        whole = np.asarray(opened.convert("RGB"))
    side = whole.shape[1] * tile_deg // 360
    across, down = 360 // tile_deg, 180 // tile_deg
    folder = image.with_suffix("")
    assert sorted(p.name for p in folder.glob("*.webp")) == sorted(f"{r}_{c}.webp" for r in range(down) for c in range(across))
    for row in range(down):
        for col in range(across):
            with Image.open(folder / f"{row}_{col}.webp") as opened:
                tile = np.asarray(opened.convert("RGB"))
            assert np.array_equal(tile, whole[row * side:(row + 1) * side, col * side:(col + 1) * side]), (row, col)


def test_cut_writes_the_squares_of_a_world_image_and_notes_their_size(tmp_path):
    rgb = np.random.default_rng(1).integers(0, 256, (12, 24, 3), dtype=np.uint8)
    image = tmp_path / "world.webp"
    Image.fromarray(rgb).save(image, lossless=True)
    image.with_suffix(".json").write_text("{}")
    written = image_tiles.cut(image, tile_deg=90)
    assert [p.name for p in written] == [f"{r}_{c}.webp" for r in range(2) for c in range(4)]
    with Image.open(tmp_path / "world" / "1_2.webp") as tile:
        assert np.array_equal(np.asarray(tile.convert("RGB")), rgb[6:12, 12:18])
    assert json.loads(image.with_suffix(".json").read_text()) == {"tile_degrees": 90}
