"""The atlas build behind ../build.py, one step per module:

    read    the inputs as they are: the published images, the downloaded zips and workbook
    check   what those inputs must be for the build to go on, and what to say when they are not
    fill    the facts per cell: HYDE totals, then what HYDE lacks, from the nearest D-PLACE societies and Seshat sites
    write   the atlas the day API serves
"""
import sys
from pathlib import Path

_ROOT = Path(__file__).resolve().parents[3]
# The atlas shares eras, cells and source names with the runtime, and the grids and map corrections with the generators.
for _folder in (_ROOT / "deploy" / "budgie" / "api", _ROOT / "footstep-generator"):
    if str(_folder) not in sys.path:
        sys.path.insert(0, str(_folder))
