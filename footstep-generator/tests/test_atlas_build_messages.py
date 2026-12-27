"""When the atlas build refuses an input, it names the file, the entry and what to do."""

import io
import sys
import zipfile
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "anthropology"))

from atlas_build import read  # noqa: E402
from input_errors import InputError  # noqa: E402

NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"


def zipped(path: Path, members: dict[str, str | bytes]) -> Path:
    with zipfile.ZipFile(path, "w") as z:
        for name, content in members.items():
            z.writestr(name, content)
    return path


def test_a_zip_without_the_expected_file(tmp_path):
    path = zipped(tmp_path / "ea.zip", {"ea-main/cldf/data.csv": "a\n"})
    with pytest.raises(InputError, match=r"ea\.zip: cldf/societies\.csv: expected one such file.*Fix: delete the file and run"):
        read.read_csv(path, "cldf/societies.csv")


def test_a_workbook_without_the_sheet(tmp_path):
    book = io.BytesIO()
    zipped(book, {"xl/sharedStrings.xml": f'<sst xmlns="{NS}"/>',
                  "xl/workbook.xml": f'<workbook xmlns="{NS}"><sheets/></workbook>'})
    path = zipped(tmp_path / "equinox.zip", {"Equinox/data.xlsx": book.getvalue()})
    with pytest.raises(InputError, match=r"equinox\.zip: sheet NGAs: not in the workbook\. Fix: "):
        read.xlsx_sheet(path, "NGAs")


def test_an_image_that_is_not_there(tmp_path, monkeypatch):
    monkeypatch.setattr(read, "GRID", tmp_path)
    monkeypatch.setattr(read, "PREHISTORY", tmp_path)
    with pytest.raises(FileNotFoundError, match=r"humans_1500\.webp: no such image here\. Fix: run .*grid_image\.py, or pass --base"):
        read.Images().people(1500)
