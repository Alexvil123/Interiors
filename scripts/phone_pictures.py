"""Light copies of the pictures for phones: assets/images/phone/<name>.webp

The pages offer these copies to screens up to 600 px wide (srcset); computers and
tablets keep the original picture. When a picture in assets/images is replaced,
run this again, otherwise phones go on showing the old one:

    python scripts/phone_pictures.py                 renew every copy
    python scripts/phone_pictures.py luxury-dining   renew (or add) only these
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

IMAGES = Path(__file__).resolve().parents[1] / "assets" / "images"
PHONE = IMAGES / "phone"
QUALITY = 82
# These fill the whole height of a phone on the home page, so the grain of stone and cloth has to stay.
FINE = {"luxury-studio-living": 90, "luxury-studio-bedroom": 90, "luxury-studio-kitchen": 90}
# A picture from another folder, and never drawn wide on a phone: copy name -> (original, width)
OTHERS = {"process-film": (IMAGES.parent / "video" / "room-transformation" / "poster.webp", 1200)}


def original(name: str) -> Path | None:
    """The picture a copy is made from: luxury-dining -> assets/images/luxury-dining.jpg"""
    for folder in (IMAGES, IMAGES / "transformation"):
        for ending in (".jpg", ".webp", ".png"):
            if (folder / (name + ending)).is_file():
                return folder / (name + ending)
    return None


def make(name: str) -> Path | None:
    """Same size in pixels as the original, so nothing gets softer; only the file is lighter."""
    source, width = OTHERS.get(name) or (original(name), None)
    if source is None:
        print("no original for", name)
        return None
    PHONE.mkdir(exist_ok=True)
    target = PHONE / (name + ".webp")
    with Image.open(source) as opened:
        picture = opened.convert("RGB")
    if width:
        picture = picture.resize((width, round(picture.height * width / picture.width)), Image.LANCZOS)
    picture.save(target, "WEBP", quality=FINE.get(name, QUALITY), method=5)
    print(f"{name}: {source.stat().st_size / 1000:.0f} -> {target.stat().st_size / 1000:.0f} kB")
    return target


if __name__ == "__main__":
    for each in sys.argv[1:] or sorted(copy.stem for copy in PHONE.glob("*.webp")):
        make(each)
