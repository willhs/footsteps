"""Cut a world image of numbers into squares, pixel for pixel, so a close view reads only what is under it.

site_terrain.py and water_distance.py call `cut` after writing their image; `footsteps-web/lib/tiledRaster.ts` reads the
tiles from the folder named after it (`site_terrain/{row}_{col}.webp` beside `site_terrain.webp`), and the size from the
image's JSON. Run by path to cut the committed images again without their raw sources:

    poetry run python footstep-generator/image_tiles.py
"""
from __future__ import annotations

import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image

Image.MAX_IMAGE_PIXELS = None

PUBLIC = Path(__file__).resolve().parent.parent / "footsteps-web" / "public"
# 30° squares: a view zoomed in on one place needs one (up to four at a corner), and there are few enough files to commit.
TILE_DEG = 30
IMAGES = (PUBLIC / "sites" / "site_terrain.webp", PUBLIC / "water" / "water_distance.webp")


def _save(job: tuple[Image.Image, Path]) -> Path:
    tile, path = job
    tile.save(path, lossless=True, quality=100, method=6)
    return path


def cut(image: Path, tile_deg: int = TILE_DEG) -> list[Path]:
    """Write the tiles (row 0 = 90°N, column 0 = 180°W) and note their size in the image's JSON."""
    with Image.open(image) as opened:
        whole = opened.convert("RGB")
    across, down = 360 // tile_deg, 180 // tile_deg
    if whole.width != 2 * whole.height or whole.width % across:
        raise ValueError(f"{image} is {whole.width}×{whole.height}: not a world image {across} tiles wide")
    side = whole.width // across
    out = image.with_suffix("")
    out.mkdir(parents=True, exist_ok=True)
    for stale in out.glob("*.webp"):
        stale.unlink()
    jobs = [(whole.crop((col * side, row * side, (col + 1) * side, (row + 1) * side)), out / f"{row}_{col}.webp")
            for row in range(down) for col in range(across)]
    with ProcessPoolExecutor() as pool:
        written = list(pool.map(_save, jobs))
    meta = image.with_suffix(".json")
    content = json.loads(meta.read_text(encoding="utf-8"))
    content["tile_degrees"] = tile_deg
    meta.write_text(json.dumps(content, indent=2) + "\n", encoding="utf-8")
    return written


def main() -> None:
    for image in IMAGES:
        tiles = cut(image)
        print(f"{image.stem}: {len(tiles)} tiles, {sum(t.stat().st_size for t in tiles):,} bytes from {image.stat().st_size:,}")


if __name__ == "__main__":
    main()
