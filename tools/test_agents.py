"""Release gates for the standalone Agents Pages artifact."""

from html import unescape
import json
import subprocess
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXCLUDED = re.compile(r'modelmetrics|measurements?|bust|waist|thigh|(?:\b|_)(?:hip[s]?|cup|band_cm|whr|whtr|hourglass)(?:\b|_)|胸[围圍]|腰[围圍]|臀[围圍]|罩杯|大腿|カップ|バスト|ウエスト|ヒップ|太もも', re.I)


def verify(out, rows, assets):
    from agents_site import FONT, FIELDS
    from reference import outfit_name
    assert not (out / 'fonts/ZZZ-Hongmeng-web.woff2').exists()
    assert FONT in (out / 'fonts/fonts.css').read_text()
    for path in assets:
        original = (ROOT / path).read_bytes()
        assert (out / path).read_bytes() == original, path
    for path in out.rglob('*'):
        if not path.is_file():
            continue
        name = path.relative_to(out).as_posix()
        assert path.suffix != '.csv' and not name.startswith('data/'), name
        if path.suffix in ('.html', '.js', '.css', '.xml', '.webmanifest', '.json', '.svg', '.txt'):
            text = path.read_text().replace(FONT, '')
            assert '釐米' not in text, path
            match = EXCLUDED.search(text)
            assert not match, (path, text[match.start()-25:match.end()+42])
            assert not re.search(r'__[A-Z_]+__', text), path
    heights = {r['slug']: r['stature_cm'] for r in rows}
    assert json.loads((out / 'studio/readings.js').read_text().split(' = ')[1].strip(';\n')) == heights
    roster = json.loads((out / 'agents.js').read_text().splitlines()[0][len('const DATA='):-1])
    assert {r['slug']:r['stature_cm'] for r in roster} == heights
    assert len(roster) == len(rows)
    for r in roster:
        assert set(r) <= set(FIELDS) | {'official', 'face_pixels', 'face_window', 'stage'}
        assert r['stage']['file'] in assets
        assert r['stage']['looks'][0]['label'] is None, r['slug']
        assert 'character_images/thumbs/320/' + r['official'] + '.webp' in assets
        for lang in ('', 'ja/', 'zh/', 'zh-Hant/'):
            profile = (out / lang / 'characters' / (r['slug'] + '.html')).read_text()
            assert str(r['stature_cm']) + ' cm' in profile and 'hreflang' in profile
            for look in r['stage']['looks'][1:]:
                title = outfit_name(look['label'], lang.rstrip('/') or 'en')
                assert title in unescape(profile), (lang, r['slug'], title)
        for look in r['stage']['looks']:
            for key in ('file', 'preview'):
                assert look[key] in assets, look[key]
    for filename in ('agents.js', 'artwork.js', 'sw.js'):
        subprocess.run(['node', '--check', out / filename], check=True)
    for module in (out / 'studio').glob('*.js'):
        subprocess.run(['node', '--input-type=module', '--check'], input=module.read_bytes(), check=True)
    fav = (out / 'favourites.html').read_text()
    for script in re.findall(r'<script>(.*?)</script>', fav, re.S):
        subprocess.run(['node', '--check'], input=script.encode(), check=True)
    for name in ('index.html', 'tools.html', 'favourites.html'):
        page = (out / name).read_text()
        if 'src="stage/skins.js"' in page:
            assert '<link rel="stylesheet" href="stage/skins.css">' in page, f'{name}: missing skin picker styles'
        ids = re.findall(r' id="([^"]+)"', page.split('<script>\n\'use strict\';')[0])
        assert len(ids) == len(set(ids)), name
    sw = (out / 'sw.js').read_text()
    for entry in json.loads(sw.split('const SHELL = ')[1].split(';')[0]):
        assert entry == FONT or (out / entry).exists(), entry
    print(f'{len(assets)} identical assets, {len(roster)*4} localized profiles, '
          f'{sum(len(r["stage"]["looks"]) for r in roster)} looks, restricted fields absent')
