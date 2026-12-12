"""Pack the Studio views and keep the measurement module separate from artwork."""
import json
import shutil
from pathlib import Path

from reference import OUTFIT_JS, DISPLAY_ART, POSTER_FOCUS, REFERENCE, LABELS, stage_art
from theme import language_init, THEME_JS, adaptive_css

TOOLS = Path(__file__).resolve().parent
MEASUREMENTS = ('stature_cm', 'bust_cm', 'waist_cm', 'hip_cm', 'thigh_cm')


def agent(d):
    key = d['official'] + '.webp'
    stage, focus = stage_art(key)
    choices = [(key, d['outfit'])]
    if d.get('skin'):
        skin = d['skin']
        choices.append((skin['official'] + '.webp', skin['outfit']))
    choices.extend((o['file'], o['label']) for o in d['outfits'])
    facts = REFERENCE['agents'][d['slug']]
    return {
        **{k: d[k] for k in ('slug', 'official', 'display', 'name_ja', 'name_zh', 'name_zh-Hant')},
        'stage': stage, 'focus': focus,
        'faction': LABELS.get(facts['faction']), 'attribute': LABELS.get(facts['attribute']),
        'specialty': LABELS.get(facts['specialty']),
        'looks': [
            {'file': DISPLAY_ART[file], 'focus': POSTER_FOCUS[file],
             'preview': 'character_images/faces/' + file, 'label': label}
            for file, label in choices
        ],
    }


def pack_studio(out, site, data):
    dest = out / 'studio'
    dest.mkdir()
    for module in sorted((TOOLS / 'studio').glob('*.js')):
        shutil.copyfile(module, dest / module.name)
    readings = {d['slug']: {k: d[k] for k in MEASUREMENTS} for d in data}
    (dest / 'readings.js').write_text(
        (TOOLS / 'analysis.js').read_text() + '\nexport {Analysis};\n'
        + 'export const records = ' + json.dumps(readings, separators=(',', ':')) + ';')
    roster = json.dumps([agent(d) for d in data], ensure_ascii=False, separators=(',', ':'))
    page = ((TOOLS / 'studio.tmpl.html').read_text()
            .replace('__SITE_URL__', site)
            .replace('/*__THEME_JS__*/', language_init(query=True) + OUTFIT_JS + THEME_JS)
            .replace('/*__STUDIO_CSS__*/', adaptive_css((TOOLS / 'studio.css').read_text()))
            .replace('/*__ROSTER__*/', roster.replace('</', '<\\/')))
    (out / 'studio.html').write_text(page)
    return ['studio.html', *(p.relative_to(out).as_posix() for p in sorted(dest.glob('*.js')))]
