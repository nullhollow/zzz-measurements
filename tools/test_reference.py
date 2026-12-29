"""Source-original integrity, metadata coverage and lineup regressions."""
import hashlib,json,re,subprocess,unittest
from pathlib import Path
from urllib.parse import unquote
from PIL import Image
ROOT=Path(__file__).resolve().parent.parent
DATA=json.loads((ROOT/'tools/data.json').read_text())
REF=json.loads((ROOT/'tools/reference.json').read_text())
LABELS=json.loads((ROOT/'tools/reference_labels.json').read_text())
class ReferenceTests(unittest.TestCase):
    def test_traditional_chinese_profiles(self):
        from reference import REFERENCE
        root = ROOT / 'docs'
        names = json.loads((ROOT / 'tools/localized_names.json').read_text())
        sitemap = (root / 'sitemap.xml').read_text()
        for d in DATA:
            slug = d['slug']
            name = names[slug]['zh-Hant']
            self.assertEqual(d['name_zh-Hant'], name)
            self.assertIn('/zh-tw/', REFERENCE['agents'][slug]['official']['zh-Hant'])
            path = f'zh-Hant/characters/{slug}.html'
            page = (root / path).read_text()
            self.assertIn(path, sitemap)
            self.assertIn('hreflang="zh-Hans"', page)
            self.assertIn('hreflang="zh-Hant"', page)
            self.assertIn('<html lang="zh-Hant">', page)
            for key in ('desc_zh-Hant_cm', 'desc_zh-Hant_in', 'read_zh-Hant'):
                self.assertTrue(d[key], (slug, key))

    def test_original_files_are_unmodified_pngs(self):
        for art in REF['art'].values():
            with self.subTest(file=art['file']):
                path=ROOT/art['file'];content=path.read_bytes()
                self.assertEqual(hashlib.sha256(content).hexdigest(),art['sha256'])
                self.assertEqual(len(content),art['bytes'])
                with Image.open(path) as image:
                    self.assertEqual(image.format,'PNG');self.assertEqual(image.size,(art['width'],art['height']))
                self.assertEqual(content,(ROOT/'docs'/art['file']).read_bytes())
                if art.get('origin')=='owner-upload':self.assertTrue(art['source'].startswith('https://github.com/nullhollow/zzz-measurements/blob/main/originals/'))
                elif art.get('origin')=='hoyoverse':
                    self.assertTrue(art['source'].startswith('https://fastcdn.hoyoverse.com/content-v2/nap/'))
                    self.assertTrue(art['page'].startswith('https://zenless.hoyoverse.com/'))
                else:self.assertIn('format=original',art['source'])
    def test_studio_art_is_complete_and_separate_from_readings(self):
        packed = ROOT / 'docs'
        page = (packed / 'studio.html').read_text()
        roster = json.loads(re.search(r'<script id="studioRoster" type="application/json">(.*?)</script>', page)[1])
        self.assertEqual([a['slug'] for a in roster], [d['slug'] for d in DATA])
        self.assertNotIn('_cm"', json.dumps(roster))
        self.assertNotIn('readings.js', page)
        for agent, d in zip(roster, DATA):
            with self.subTest(agent=d['slug']):
                self.assertTrue((packed / agent['stage']).is_file())
                self.assertEqual(len(agent['looks']), 1 + bool(d.get('skin')) + len(d['outfits']))
                for look in agent['looks']:
                    self.assertTrue((packed / look['file']).is_file())
                    self.assertGreater(look['focus'][2], 0)
                    preview = packed / look['preview']
                    self.assertTrue(preview.is_relative_to(packed / 'character_images/faces'))
                    self.assertNotEqual(look['preview'], look['file'])
                    with Image.open(preview) as image:
                        self.assertEqual(image.format, 'WEBP')
                        self.assertEqual(image.width, image.height)
                        if look != agent['looks'][0]:
                            self.assertLessEqual(image.width, 512)

    def test_outfit_locales(self):
        from reference import OUTFIT_NAMES
        from stage import record
        labels = set()
        for row in DATA:
            for look in record(row)['looks'][1:]:
                key = look['label']
                labels.add(key)
                self.assertEqual(set(OUTFIT_NAMES[key]), {'ja', 'zh', 'zh-Hant'})
                for lang, title in OUTFIT_NAMES[key].items():
                    self.assertTrue(title and title != key)
                    profile = ROOT / 'docs' / lang / 'characters' / (row['slug'] + '.html')
                    self.assertIn(title, profile.read_text())
        self.assertEqual(labels, set(OUTFIT_NAMES))

    def test_stage_defaults_and_skin_integrity(self):
        from test_theme import contrast
        packed = ROOT / 'docs'
        script = (packed / 'stage/roster.js').read_text()
        roster = json.loads(script.removeprefix('const roster = ').rstrip(';\n'))
        self.assertEqual([d['slug'] for d in DATA], [a['slug'] for a in roster])
        self.assertNotIn('_cm"', script)
        self.assertNotIn('readings.js', (packed / 'stage.html').read_text())
        for row, agent in zip(DATA, roster):
            with self.subTest(slug=row['slug']):
                original = next((o['file'] for o in row['outfits'] if o.get('original')), row['official']+'.webp')
                self.assertEqual(agent['looks'][0]['preview'], 'character_images/faces/' + original)
                self.assertEqual(len(agent['looks']), 1 + bool(row.get('skin')) + len(row['outfits']))
                for i, look in enumerate(agent['looks']):
                    art = look if i else agent
                    with Image.open(packed / look['file']) as image:
                        self.assertEqual(image.size, (look['width'], look['height']))
                    with Image.open(packed / look['preview']) as preview:
                        self.assertEqual(art['side'], preview.width)
                    self.assertTrue(0 < art['window'] <= art['side'])
                    self.assertGreaterEqual(contrast(art['ink'], '#19191b'), 4.5)
        jane = next(a for a in roster if a['slug'] == 'jane_doe')
        self.assertEqual(jane['stage'], 'originals/jane_doe.png')
        self.assertEqual(jane['looks'][1]['label'], 'Nocturne of Light')

    def test_pass_tilt_axes(self):
        source = (ROOT / 'docs/stage/pass-tilt.js').read_text()
        subprocess.run(['node', '-e', source + r"""
const assert = require('node:assert/strict');
const flat = screenAxes({beta:0,gamma:0});
for(const [angle,x,y] of [[0,1,0],[90,0,1],[180,-1,0],[270,0,-1]]){
  const [dx,dy] = passDirection(flat,screenAxes({beta:0,gamma:24}).normal,angle);
  assert(Math.abs(dx-x)<.001 && Math.abs(dy-y)<.001);
}
const upright = screenAxes({alpha:359,beta:90,gamma:0});
assert.deepEqual(passDirection(upright,screenAxes({alpha:0,beta:90,gamma:0}).normal,0),[0,0]);
assert(passDirection(upright,screenAxes({alpha:22,beta:90,gamma:0}).normal,0)[0]>.99);
"""], check=True)

    def test_small_logos_leave_print_masters_intact(self):
        for variant in ('dark', 'light'):
            name = 'zzz-logo-' + variant
            with Image.open(ROOT / 'docs/images' / (name + '-ui.webp')) as small, \
                 Image.open(ROOT / 'docs/images' / (name + '.webp')) as master:
                self.assertEqual(small.width, 400)
                self.assertGreater(master.width, small.width)
                self.assertAlmostEqual(small.height, small.width * master.height / master.width, delta=1)
                self.assertIn('A', small.getbands())

    def test_picker_crops_keep_source_pixels(self):
        from make_faces import face_box
        from reference import STAGE_ART, stage_art
        for entry in STAGE_ART.values():
            if 'file' in entry:
                content = (ROOT/'docs'/entry['file']).read_bytes()
                self.assertEqual(hashlib.sha256(content).hexdigest(), entry['sha256'])
        for d in DATA:
            key = d['official'] + '.webp'
            file, focus = stage_art(key)
            with self.subTest(agent=d['slug']), Image.open(ROOT/file) as source:
                expected = source.convert('RGBA').crop(face_box(source.size, focus))
                with Image.open(ROOT/'docs/character_images/faces'/key) as face:
                    self.assertEqual(face.size, expected.size)
                    self.assertEqual(face.convert('RGBA').tobytes(), expected.tobytes())

    def test_art_cache_revisions_match_packed_images(self):
        packed = ROOT / 'docs'
        worker = (packed / 'sw.js').read_text()
        revisions = json.loads(re.search(r'const REVISIONS = (.*?);\n', worker)[1])
        shell = json.loads(re.search(r'const SHELL = (.*?);', worker, re.S)[1])
        files = {path.relative_to(packed) for folder in ('images', 'character_images', 'originals')
                 for path in (packed / folder).rglob('*') if path.is_file()}
        from reference import CURATED_ART
        files.update(Path(name) for name in CURATED_ART.values() if name.endswith('.png'))
        self.assertEqual({Path(unquote(key)) for key in revisions}, files)
        self.assertTrue(set(shell).isdisjoint(revisions))
        for key, revision in revisions.items():
            self.assertEqual(hashlib.sha256((packed / unquote(key)).read_bytes()).hexdigest()[:16],
                             revision, key)

    def test_every_displayed_outfit_has_an_original(self):
        self.assertEqual(set(REF['agents']),{d['slug'] for d in DATA})
        for d in DATA:
            keys=[d['official']+'.webp']+([d['skin']['official']+'.webp'] if d.get('skin') else [])+[o['file'] for o in d['outfits']]
            for key in keys:self.assertIn(key,REF['art'],key)
            a=REF['agents'][d['slug']]
            for field in ['attribute','specialty','faction']:
                if a[field]:
                    for lang in ['en','ja','zh']:self.assertTrue(LABELS[a[field]].get(lang),(d['slug'],field,lang))
            self.assertTrue(a['source'].startswith(('https://zenless-zone-zero.fandom.com/wiki/',
                                                    'https://zenless.hoyoverse.com/', 'https://wiki.hoyolab.com/pc/zzz/entry/')))
    def test_robin_chart_and_official_profiles(self):
        from reference import REFERENCE
        robin = next(r for r in DATA if r['slug'] == 'robin')
        expected = dict(cm=156, stature_cm=156, bust_cm=58.3, band_cm=47.7, waist_cm=40.8,
                        hip_cm=77.6, thigh_cm=45.3, uk='19DD', us='19DD', eu='38E')
        for field, value in expected.items():
            self.assertEqual(robin[field], value, field)
        with Image.open(ROOT / 'zzz3.45.webp') as sheet, Image.open(ROOT / 'docs/images/robin.webp') as tile:
            self.assertEqual(tile.convert('RGB').tobytes(), sheet.crop((5110, 256, 5370, 753)).convert('RGB').tobytes())
        for lang, name in [('en', 'Robin'), ('ja', 'ロビン'), ('zh', '知更鸟'), ('zh-Hant', '知更鳥')]:
            folder = ROOT / 'docs' if lang == 'en' else ROOT / 'docs' / lang
            page = (folder / 'characters/robin.html').read_text()
            self.assertIn(name, page)
            self.assertIn(REFERENCE['agents']['robin']['official'][lang], page)
            self.assertIn('originals/robin.png', page)

    def test_kafka_sheet_measurements_and_artwork(self):
        d = next(d for d in DATA if d['slug'] == 'kafka')
        expected = {'cm':170, 'stature_cm':170, 'bust_cm':74.1, 'band_cm':55.4,
                    'waist_cm':48.5, 'hip_cm':86.6, 'thigh_cm':52.0, 'diff_cm':18.7,
                    'uk':'22FF', 'us':'22H', 'eu':'46I', 'confidence':'charted',
                    'measurement_source':'modelmetrics.net', 'sheet_available':True}
        for field, value in expected.items():
            self.assertEqual(d[field], value, field)
        self.assertFalse(d.get('estimated_cup_systems'))
        self.assertNotIn('model_provider', d)
        self.assertFalse(d['notes'])
        with Image.open(ROOT / 'zzz3.45.webp') as source, Image.open(ROOT / 'docs/images/kafka.webp') as tile:
            crop = source.crop((11105, 245, 11365, 742))
            self.assertEqual(tile.size, crop.size)
            self.assertEqual(tile.convert('RGB').tobytes(), crop.convert('RGB').tobytes())
        for lang in ('', 'ja', 'zh', 'zh-Hant'):
            html = (ROOT / 'docs' / lang / 'characters/kafka.html').read_text()
            for value in ('170','74.1','55.4','48.5','86.6','52','22FF','22H','46I','originals/kafka.png'):
                self.assertIn(value, html)
            self.assertNotIn('hiragara', html)

    def test_lineup_uses_effective_height_and_preserves_order(self):
        source=(ROOT/'tools/visual_tools.js').read_text().replace('/*__REFERENCE__*/{}',json.dumps(REF)).replace('/*__REFERENCE_LABELS__*/{}',json.dumps(LABELS))
        script='const DATA='+json.dumps(DATA)+''';const bySlug=new Map(DATA.map(d=>[d.slug,d]));
const state={lang:'en',lineupSlugs:['astra_yao','miyabi','zhao'],lineupOrder:'custom'};const t=k=>k;
'''+source+'''
const assert=require('node:assert/strict');
assert.deepEqual(lineupRecords().map(d=>d.slug),state.lineupSlugs);
state.lineupOrder='short';assert.deepEqual(lineupRecords().map(d=>d.slug),['zhao','miyabi','astra_yao']);
assert.equal(lineupRecords()[1].stature_cm,152.1);
state.lineupOrder='tall';assert.equal(lineupRecords()[0].slug,'astra_yao');
state.lineupOrder='faction';assert.equal(lineupRecords().length,3);
assert.deepEqual(state.lineupSlugs,['astra_yao','miyabi','zhao']);
assert.equal(new Set(defaultLineup()).size,3);
'''
        subprocess.run(['node','-'],input=script,text=True,check=True)
    def test_static_profiles_and_guides(self):
        for lang in ['','ja/','zh/']:
            for d in DATA:
                html=(ROOT/'docs'/lang/'characters'/f'{d["slug"]}.html').read_text()
                self.assertIn('artworkConfig',html);self.assertIn('agent-facts',html)
                self.assertIn('data-art-index',html)
            self.assertIn('measurement-guide.webp',(ROOT/'docs'/lang/'methodology.html').read_text())
if __name__=='__main__':unittest.main()
