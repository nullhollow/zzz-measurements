"""Cited game metadata and source-original gallery records, separate from measurements."""
import json
from pathlib import Path
from traditional import traditional
TOOLS=Path(__file__).resolve().parent
REFERENCE=json.loads((TOOLS/'reference.json').read_text())
LABELS=json.loads((TOOLS/'reference_labels.json').read_text())
names = json.loads((TOOLS / 'localized_names.json').read_text())
for slug, facts in REFERENCE['agents'].items():
    facts['official']['zh-Hant'] = names[slug]['source_zh-Hant']
for labels in LABELS.values():
    labels['zh-Hant'] = traditional(labels['zh'])
VIEWER_KEYS=['originalViewer','previousArt','nextArt','zoomArt','fitArt','backgroundArt','neutralArt','light','dark','close','loadingArt','failedArt','downloadOriginal','sourceOriginal','retryArt','artCredit']
def label(value,lang,unknown):return LABELS.get(value,{}).get(lang,value) if value else unknown

OUTFIT_NAMES = json.loads((TOOLS / 'outfit_names.json').read_text())


def outfit_name(name, lang):
    return OUTFIT_NAMES[name][lang] if name and lang != 'en' else name


# Keep English keys stable for links, saved posters and artwork metadata.
OUTFIT_JS = 'const outfitNames=' + json.dumps(OUTFIT_NAMES, ensure_ascii=False).replace('</', '<\\/') + """;
function outfitName(label){
  const lang=document.documentElement.lang;
  return !label || lang==='en' ? label : outfitNames[label][lang];
}
"""


def artwork_items(d,prefix,p,lang='en'):
    choices=[(d['official']+'.webp',d.get('outfit') or p['official_portrait'])]
    if d.get('skin'):choices.append((d['skin']['official']+'.webp',d['skin']['outfit']))
    choices += [(o['file'],p['originalOutfit'] if o.get('original') else o['label']) for o in d['outfits']]
    return [dict(REFERENCE['art'][key],file=prefix+REFERENCE['art'][key]['file'],label=(d.get("name_"+lang) or d["display"])+" · "+name) for key,name in choices if key in REFERENCE['art']]

# These three curated transparencies have different framing from the archive viewer.
CURATED_ART = {
    'phoenix.webp': 'character_images/phoenix.webp',
    'skins/phoenix_the_illness_called_life.webp': 'phoenix_the_illness_called_life.png',
    'skins/phoenix_daydream_complex.webp': 'phoenix_daydream_complex.png',
}
DISPLAY_ART = {key: CURATED_ART.get(key, item['file']) for key, item in REFERENCE['art'].items()}

# The selection stage and picker share tighter art. Profiles and exports keep full-length framing.
POSTER_FOCUS = json.loads((TOOLS / 'poster_focus.json').read_text())
STAGE_ART = json.loads((TOOLS / 'stage_art.json').read_text())


def stage_art(key):
    framing = STAGE_ART.get(key, {})
    return framing.get('file', DISPLAY_ART[key]), framing.get('focus', POSTER_FOCUS[key])
