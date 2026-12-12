"""Build the artwork-only Stage from the same sources as Studio."""
import json
import shutil
from pathlib import Path

from PIL import Image
from make_faces import face_window
from reference import OUTFIT_JS, STAGE_ART
from stage_colour import stage_colour
from studio import agent
from theme import language_init

TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parent


def record(row):
    # An outfit can own the measurements while the art browser opens on the original.
    original = next((o for o in row['outfits'] if o.get('original')), None)
    if original:
        measured = {'file': row['official'] + '.webp', 'label': row['outfit']}
        row = {**row, 'official': Path(original['file']).stem, 'outfit': None,
               'outfits': [measured, *(o for o in row['outfits'] if not o.get('original'))]}
    item = agent(row)
    key = item['official'] + '.webp'
    settings = STAGE_ART.get(key, {})
    with Image.open(ROOT / item['stage']) as image:
        item['stageHeight'] = image.height
    item['share'] = settings.get('faceShare', .155)
    item['line'] = settings.get('eyeLine', .35)
    for index, look in enumerate(item['looks']):
        with Image.open(ROOT / look['file']) as image:
            look['width'], look['height'] = image.size
        # Original portraits use the curated Stage framing. Other looks use their own master.
        target = look if index else item
        height = look['height'] if index else item['stageHeight']
        key = Path(look['preview']).relative_to('character_images/faces')
        folder = 'character_images' if key.parent.name == 'skins' else 'character_images/thumbs/320'
        with Image.open(ROOT / look['preview']) as face, Image.open(ROOT / folder / key) as portrait:
            target['side'] = face.width
            target['window'] = min(face.width, face_window(height, target['focus'][2]))
            target['ink'] = stage_colour(portrait, face, target['window'])
    return item


def pack_stage(out, site, data):
    dest = out / 'stage'
    dest.mkdir()
    for source in sorted((TOOLS / 'stage').iterdir()):
        if source.suffix in ('.js', '.css'):
            shutil.copyfile(source, dest / source.name)
    roster = json.dumps([record(row) for row in data], ensure_ascii=False, separators=(',', ':'))
    (dest / 'roster.js').write_text('const roster = ' + roster + ';\n')
    pages = ['stage.html', 'colours.html']
    for page in pages:
        template = TOOLS / page.replace('.html', '.tmpl.html')
        html = template.read_text().replace('__SITE_URL__', site)
        locale = language_init(query=True, saved=False) + OUTFIT_JS
        (out / page).write_text(html.replace('/*__LANGUAGE_JS__*/', locale))
    return pages + [p.relative_to(out).as_posix() for p in sorted(dest.iterdir())]
