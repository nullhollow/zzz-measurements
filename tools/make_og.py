#!/usr/bin/env python3
"""Render the source-quality social card at 1200 × 630 using the bundled fonts."""
import html
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from PIL import Image
from reference import DISPLAY_ART

ROOT = Path(__file__).resolve().parent.parent
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'


def main():
    roster = {d['slug']: d for d in json.loads((ROOT/'tools/data.json').read_text())}
    cells = []
    for slug in ('zhu_yuan', 'astra_yao', 'yidhari', 'remielle', 'rina'):
        d = roster[slug]
        src = DISPLAY_ART[d['official'] + '.webp']
        cells.append(f'<div class="cell"><img src="../{src}" alt=""><div class="plate">{html.escape(d["display"])}</div></div>')
    page = (ROOT/'tools/og.html').read_text().replace('__COUNT__', str(len(roster))).replace('__AGENTS__', ''.join(cells))
    with TemporaryDirectory() as tmp:
        path = Path(tmp)/'og.html'
        path.write_text(page.replace('__BASE__', (ROOT/'tools').as_uri() + '/'))
        capture = Path(tmp)/'og.png'
        subprocess.run([CHROME, '--headless=new', '--hide-scrollbars', '--allow-file-access-from-files',
                        '--force-device-scale-factor=1', '--window-size=1200,630', '--virtual-time-budget=9000',
                        f'--user-data-dir={tmp}/chrome', f'--screenshot={capture}', path.as_uri()],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        with Image.open(capture) as image:
            if image.size != (1200, 630):
                raise ValueError(f'Unexpected capture size {image.size}')
            image.convert('RGB').save(ROOT/'og.png', optimize=True)


if __name__ == '__main__':
    main()
