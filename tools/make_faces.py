"""Crop picker portraits at native pixel density from the same art used in profiles."""
import json
from pathlib import Path
from PIL import Image
from reference import DISPLAY_ART, stage_art

ROOT = Path(__file__).resolve().parent.parent
FACES = ROOT / 'character_images' / 'faces'


def face_window(source_height, face):
    return round(face * source_height / 320 / 0.43)


def face_box(size, focus, minimum=640):
    width, height = size
    dx, eye_y, face = focus
    # Focus coordinates were authored on a 320-pixel-tall proof.
    scale = height / 320
    # Keep surrounding native pixels for wider or high-density cards.
    side = max(minimum, face_window(height, face))
    left = round(width / 2 + dx * scale - side / 2)
    top = round(eye_y * scale - side * 0.42)
    return left, top, left + side, top + side


def main():
    records = json.loads((ROOT / 'tools/data.json').read_text())
    primary = {d['official'] + '.webp' for d in records}
    for key in DISPLAY_ART:
        dest = FACES / key
        dest.parent.mkdir(parents=True, exist_ok=True)
        path, focus = stage_art(key)
        with Image.open(ROOT / path) as image:
            crop = image.convert('RGBA').crop(face_box(image.size, focus, 640 if key in primary else 360))
            if key not in primary:
                # Outfit buttons top out at 128 CSS px, including at 4× density.
                crop.thumbnail((512, 512), Image.Resampling.LANCZOS)
            crop.save(dest, 'WEBP', lossless=True, exact=True, method=6, icc_profile=image.info.get('icc_profile', b''))
    print(f'{len(primary)} native picker crops, {len(DISPLAY_ART)-len(primary)} outfit previews')
    # The repeating stage logo is 100 CSS pixels wide. Preserve the print masters.
    for variant in ('dark', 'light'):
        logo = ROOT / 'images' / f'zzz-logo-{variant}.webp'
        with Image.open(logo) as image:
            image.thumbnail((400, 600), Image.Resampling.LANCZOS)
            image.save(logo.with_stem(logo.stem + '-ui'), 'WEBP', lossless=True, exact=True, method=6)


if __name__ == '__main__':
    main()
