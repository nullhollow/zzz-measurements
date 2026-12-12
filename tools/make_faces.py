"""Crop picker portraits at native pixel density from the same art used in profiles."""
import json
from pathlib import Path
from PIL import Image
from reference import stage_art

ROOT = Path(__file__).resolve().parent.parent
FACES = ROOT / 'character_images' / 'faces'


def face_window(source_height, face):
    return round(face * source_height / 320 / 0.43)


def face_box(size, focus):
    width, height = size
    dx, eye_y, face = focus
    # Focus coordinates were authored on a 320-pixel-tall proof.
    scale = height / 320
    # Keep surrounding native pixels for wider or high-density cards.
    side = max(640, face_window(height, face))
    left = round(width / 2 + dx * scale - side / 2)
    top = round(eye_y * scale - side * 0.42)
    return left, top, left + side, top + side


def main():
    records = json.loads((ROOT / 'tools/data.json').read_text())
    FACES.mkdir(exist_ok=True)
    for record in records:
        key = record['official'] + '.webp'
        path, focus = stage_art(key)
        with Image.open(ROOT / path) as image:
            crop = image.convert('RGBA').crop(face_box(image.size, focus))
            crop.save(FACES / key, 'WEBP', lossless=True, exact=True, method=6, icc_profile=image.info.get('icc_profile', b''))
    print(f'{len(records)} native-resolution face crops')


if __name__ == '__main__':
    main()
