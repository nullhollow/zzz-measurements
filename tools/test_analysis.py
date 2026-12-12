"""Regression and Python/JavaScript parity tests for the exploration tools."""
import json
import math
import ast
import csv
import io
import re
from html.parser import HTMLParser
from pathlib import Path
import subprocess
import unittest

from fontTools.ttLib import TTFont
from analysis_math import (FIELDS, WEIGHTS, bin_index, cup_distribution, cup_matrix, cup_size, difference, displayed, distribution,
                           game_outcome, matches, metric_value, outcome, percentage, size_parts)

ROOT = Path(__file__).resolve().parent.parent
ROSTER = json.loads((ROOT / 'tools/data.json').read_text())


class AnalysisTests(unittest.TestCase):
    def test_uk_cup_steps_match_all_ranking_implementations(self):
        letters = 'AA A B C D DD E F FF G GG H HH J JJ K KK L LL M MM N NN'.split()
        sizes = [f'{band}{cup}' for cup in letters for band in (0, 19, 23, 99)]
        scores = [cup_size(size)['score'] for size in sizes]
        self.assertEqual(scores, sorted(set(scores)))
        self.assertGreater(cup_size('23HH')['score'], cup_size('22H')['score'])
        source = (ROOT / 'tools/template.html').read_text()
        sorts = (ROOT / 'tools/roster_sort.js').read_text()
        podium = re.search(r'const PODIUM_CATS = \[.*?\n\];', source, re.S)[0]
        script = (ROOT / 'tools/analysis.js').read_text() + sorts + podium + '''
const sizes=JSON.parse(require('fs').readFileSync(0,'utf8')),records=sizes.map(uk=>({uk}));
process.stdout.write(JSON.stringify({scores:records.map(cupScore),
ascending:[...records].sort(rosterComparator(CARD_SORTS['cup-asc'],'en')).map(d=>d.uk),
descending:[...records].sort(rosterComparator(CARD_SORTS['cup-desc'],'en')).map(d=>d.uk),
podium:records.map(PODIUM_CATS.find(c=>c.t==='cupLargest').pick)}));
'''
        actual = json.loads(subprocess.run(['node', '-e', script], input=json.dumps(sizes),
                            text=True, check=True, capture_output=True).stdout)
        self.assertEqual(actual, {'scores': scores, 'ascending': sizes,
                                 'descending': list(reversed(sizes)), 'podium': scores})
        module = ast.parse((ROOT / 'tools/build_html.py').read_text())
        fn = next(n for n in module.body if isinstance(n, ast.FunctionDef) and n.name == 'cup_score')
        namespace = {'cup_size': cup_size}
        exec(compile(ast.Module(body=[fn], type_ignores=[]), '<cup_score>', 'exec'), namespace)
        self.assertEqual([namespace['cup_score']({'uk': size}) for size in sizes], scores)

    def test_approved_estimates_participate_in_cup_charts(self):
        kafka = next(d for d in ROSTER if d['slug']=='kafka')
        yi_xuan = next(d for d in ROSTER if d['slug']=='yi_xuan')
        caesar = next(d for d in ROSTER if d['slug']=='caesar')
        self.assertEqual(cup_size(kafka['uk']),cup_size(yi_xuan['uk']))
        self.assertLess(cup_size(kafka['uk'])['score'],cup_size(caesar['uk'])['score'])
        for system, band, cup in [('uk',22,'G'),('us',22,'I'),('eu',46,'K')]:
            self.assertEqual(cup_distribution([kafka],system)['bins'],[{'cup':cup,'count':1}])
            self.assertEqual(cup_matrix([kafka],system)['cells'],[{'band':band,'cup':cup,'slugs':['kafka']}])

    def test_unknown_cup_stays_unranked(self):
        sorts = (ROOT / 'tools/roster_sort.js').read_text()
        script = (ROOT / 'tools/analysis.js').read_text() + sorts + """
const assert=require('node:assert/strict');
const records=[{uk:'—'},{uk:'23HH'},{uk:'19E'}];
assert.equal(cupScore(records[0]),null);
for(const sort of ['cup-asc','cup-desc'])assert.equal([...records].sort(rosterComparator(CARD_SORTS[sort],'en')).at(-1).uk,'—');
assert.equal(Analysis.gameOutcome(records[0],records[1],'cup'),null);
"""
        subprocess.run(['node','-e',script], cwd=ROOT, check=True)

    def test_generated_card_order_uses_uk_cup_steps(self):
        class Cards(HTMLParser):
            def __init__(self):
                super().__init__()
                self.names = []

            def handle_starttag(self, tag, attrs):
                a = dict(attrs)
                if tag == 'article' and a.get('class') == 'card':
                    self.names.append(a['data-name'])
        cards = Cards()
        cards.feed((ROOT / 'index.html').read_text())
        expected = sorted(ROSTER, key=lambda d: (cup_size(d['uk']) or {'score': -1})['score'], reverse=True)
        self.assertEqual(cards.names, [d['name'] for d in expected])

    def test_cup_categories_preserve_band_context_and_order(self):
        self.assertGreater(cup_size('24GG')['score'], cup_size('19G')['score'])
        self.assertGreater(cup_size('22E')['score'], cup_size('19E')['score'])
        self.assertEqual(cup_size('22E')['cup'], cup_size('19E')['cup'])
        self.assertNotEqual(cup_size('22E')['band'], cup_size('19E')['band'])
        self.assertEqual(cup_distribution(ROSTER)['count'], sum(cup_size(d['uk']) is not None for d in ROSTER))
        self.assertEqual(cup_distribution(ROSTER)['modes'], ['C'])

    def test_cup_distribution_missing_values_and_modes(self):
        data = [{'uk': '23G'}, {'uk': '19GG'}, {'uk': '20DD'}, {'uk': '21D'}, {'uk': ''}, {}]
        result = cup_distribution(data)
        self.assertEqual([b['cup'] for b in result['bins']], ['D', 'DD', 'G', 'GG'])
        self.assertEqual(result['count'], 4)
        self.assertEqual(result['modes'], ['D', 'DD', 'G', 'GG'])
        self.assertEqual(cup_distribution([]), {'count': 0, 'bins': [], 'modes': []})
        for value in (None, '', '??', '32I', '32EE', '32AAA', 'E', '32'):
            self.assertIsNone(cup_size(value))

    def test_display_systems_use_source_values_without_conversion(self):
        self.assertEqual(size_parts('23DDDD'), {'band': 23, 'cup': 'DDDD'})
        self.assertEqual(size_parts('47I'), {'band': 47, 'cup': 'I'})
        self.assertEqual(size_parts('≈23L'), {'band':23,'cup':'L'})
        self.assertEqual(cup_size('≈23HH'),cup_size('23HH'))
        records = [{'uk': '19E', 'eu': '37G'}, {'uk': '21E', 'eu': '42F', 'us': '21DDD'}]
        self.assertEqual(cup_distribution(records, 'us')['count'], 1)
        self.assertEqual(cup_distribution(records, 'eu')['bins'], [{'cup': 'F', 'count': 1}, {'cup': 'G', 'count': 1}])
        for system in ('uk', 'us', 'eu'):
            self.assertEqual(cup_distribution(ROSTER, system)['count'], sum((cup_size(d[system]) if system=='uk' else size_parts(d[system])) is not None for d in ROSTER))
        self.assertEqual([b['cup'] for b in cup_distribution([{'us':v} for v in ['23K','23J','23I','23H','23DDDD','23DDD','23DD','23D','23C','23B','23A']], 'us')['bins']],
                         ['A', 'B', 'C', 'D', 'DD', 'DDD', 'DDDD', 'H', 'I', 'J', 'K'])

    def test_cup_game_uses_uk_letter_then_band(self):
        for unit in ('cm', 'in'):
            for basis in ('raw', 'height', 'scaled'):
                self.assertEqual(game_outcome({'uk': '24GG'}, {'uk': '19G'}, 'cup', basis, unit), 'lower')
                self.assertEqual(game_outcome({'uk': '22H'}, {'uk': '23HH'}, 'cup', basis, unit), 'higher')
                self.assertEqual(game_outcome({'uk': '19E'}, {'uk': '22E'}, 'cup', basis, unit), 'higher')
                self.assertEqual(game_outcome({'uk': '22E'}, {'uk': '19E'}, 'cup', basis, unit), 'lower')
                self.assertEqual(game_outcome({'uk': '19E'}, {'uk': '19E'}, 'cup', basis, unit), 'equal')
        # Equal EU labels can represent distinct source UK ranks.
        left, right = {'uk': '21DD', 'eu': '42F'}, {'uk': '21E', 'eu': '42F'}
        self.assertEqual(game_outcome(left, right, 'cup'), 'higher')
        self.assertIsNone(game_outcome({}, right, 'cup'))

    def test_numeric_game_uses_selected_unit_precision(self):
        self.assertEqual(game_outcome({'waist_cm': 50}, {'waist_cm': 50.1}, 'waist', 'raw', 'cm'), 'higher')
        self.assertEqual(game_outcome({'waist_cm': 50}, {'waist_cm': 50.1}, 'waist', 'raw', 'in'), 'equal')

    def test_effective_height_and_scaling(self):
        miyabi = next(d for d in ROSTER if d['slug'] == 'miyabi')
        self.assertEqual(miyabi['stature_cm'], 152.1)
        self.assertEqual(metric_value(miyabi, 'height', 'scaled', 160), 152.1)
        self.assertAlmostEqual(metric_value(miyabi, 'waist', 'height'), miyabi['waist_cm'] / 152.1 * 100)
        scaled = {k: v * 2 if k in FIELDS.values() and v is not None else v for k, v in miyabi.items()}
        for key in FIELDS:
            if key == 'height':
                continue
            self.assertAlmostEqual(metric_value(miyabi, key, 'height'), metric_value(scaled, key, 'height'))
            self.assertAlmostEqual(metric_value(miyabi, key, 'scaled', 160), metric_value(scaled, key, 'scaled', 160))

    def test_missing_values_and_zero_height(self):
        koleda = next(d for d in ROSTER if d['slug'] == 'koleda')
        self.assertIsNone(metric_value(koleda, 'thigh', 'scaled'))
        self.assertIsNone(percentage(None, 160))
        self.assertIsNone(percentage(50, 0))
        self.assertIsNone(difference(None, 1))
        self.assertIsNone(difference(1, None))
        self.assertAlmostEqual(difference(31.3, 30), 1.3)

    def test_similarity_preserves_default_order(self):
        # Original rule, retained as a regression oracle for the default settings.
        keys = [('bust_cm', .25), ('waist_cm', .2), ('hip_cm', .2), ('thigh_cm', .15), ('stature_cm', .2)]
        spans = {key: max(d[key] for d in ROSTER if d[key] is not None) - min(d[key] for d in ROSTER if d[key] is not None) or 1 for key, _ in keys}
        for source in ROSTER:
            scores = []
            for d in ROSTER:
                if d['slug'] == source['slug']:
                    continue
                pairs = [(key, weight) for key, weight in keys if d[key] is not None and source[key] is not None]
                score = sum(weight * abs(d[key] - source[key]) / spans[key] for key, weight in pairs) / sum(weight for _, weight in pairs)
                scores.append((score, d['slug']))
            expected = [slug for _, slug in sorted(scores, key=lambda x: x[0])]
            self.assertEqual([x['d']['slug'] for x in matches(ROSTER, source)], expected)

    def test_similarity_missing_and_zero_weights(self):
        koleda = next(d for d in ROSTER if d['slug'] == 'koleda')
        self.assertEqual(matches(ROSTER, koleda, {'thigh': 1}), [])
        self.assertEqual(matches(ROSTER, ROSTER[0], {}), [])
        self.assertEqual(matches(ROSTER, ROSTER[0], {'waist': float('nan')}), [])
        source = {'slug': '~sandbox', 'stature_cm': 160, 'waist_cm': 40}
        self.assertEqual(len(matches(ROSTER, source, {'waist': 1}, 'height')), len(ROSTER))
        self.assertNotIn('~sandbox', [x['d']['slug'] for x in matches(ROSTER, source)])

    def test_histogram_edges_and_equal_values(self):
        result = distribution([None, *range(11)])
        self.assertEqual(result['count'], 11)
        self.assertEqual(result['median'], 5)
        self.assertEqual([b['count'] for b in result['bins']], [1] * 9 + [2])
        self.assertEqual(distribution([7, 7])['bins'], [{'lo': 7, 'hi': 7, 'count': 2}])
        self.assertEqual(distribution([None])['count'], 0)

    def test_game_displayed_ties(self):
        self.assertEqual(outcome(31.32, 31.34), 'equal')
        self.assertEqual(outcome(31.32, 31.36), 'higher')
        self.assertEqual(outcome(31.32, 31.24), 'lower')
        self.assertIsNone(outcome(None, 31))
        self.assertEqual(displayed(2.55), 2.5)

    def test_javascript_parity(self):
        fixtures = [*ROSTER, *(d['skin'] for d in ROSTER if d.get('skin')),
                    {'slug': '~sandbox', 'stature_cm': 160, 'bust_cm': 80, 'waist_cm': 50, 'hip_cm': 85, 'band_cm': None, 'thigh_cm': None}]
        payload = {'roster': ROSTER, 'fixtures': fixtures}
        js = r'''
const fs=require('fs'),vm=require('vm');
const context=vm.createContext({});
vm.runInContext(fs.readFileSync('tools/analysis.js','utf8')+';globalThis.math=Analysis;',context);
const a=context.math,p=JSON.parse(fs.readFileSync(0,'utf8'));
const values=p.fixtures.map(d=>Object.keys(a.fields).map(k=>['raw','height','scaled'].map(b=>a.value(d,k,b,172.3))));
const match=p.fixtures.map(d=>['raw','height'].map(b=>a.matches(p.roster,d,a.weights,b).map(x=>[x.d.slug,x.score])));
const dist=Object.keys(a.fields).map(k=>['raw','height','scaled'].map(b=>a.distribution(p.roster.map(d=>a.value(d,k,b,172.3)))));
const binIndices=Object.keys(a.fields).map((k,i)=>['raw','height','scaled'].map((b,j)=>p.roster.map(d=>a.binIndex(a.value(d,k,b,172.3),dist[i][j].bins))));
const rounds=[[31.32,31.34],[31.32,31.36],[31.32,31.24],[null,1],[2.55,2.56]].map(v=>a.outcome(...v));
const cups=p.fixtures.map(d=>a.cupSize(d.uk)),cupDist=['uk','us','eu'].map(s=>a.cupDistribution(p.roster,s));
const matrices=['uk','us','eu'].map(s=>a.cupMatrix(p.roster,s));
const components=p.fixtures.map(d=>['raw','height'].map(b=>a.matches(p.roster,d,a.weights,b).map(x=>x.components)));
const game=p.roster.map(left=>p.roster.map(right=>['cm','in'].map(u=>a.gameOutcome(left,right,'cup','raw',u))));
const numeric=p.fixtures.map((d,i)=>Object.keys(a.fields).map(k=>['raw','height'].map(b=>['cm','in'].map(u=>a.gameOutcome(d,p.fixtures[(i+1)%p.fixtures.length],k,b,u)))));
process.stdout.write(JSON.stringify({values,match,dist,binIndices,rounds,cups,cupDist,matrices,components,game,numeric}));
'''
        result = subprocess.run(['node', '-e', js], input=json.dumps(payload), text=True, cwd=ROOT, check=True, capture_output=True)
        expected = {
            'values': [[[metric_value(d, k, b, 172.3) for b in ('raw', 'height', 'scaled')] for k in FIELDS] for d in fixtures],
            'match': [[[[x['d']['slug'], x['score']] for x in matches(ROSTER, d, WEIGHTS, b)] for b in ('raw', 'height')] for d in fixtures],
            'dist': [[distribution([metric_value(d, k, b, 172.3) for d in ROSTER]) for b in ('raw', 'height', 'scaled')] for k in FIELDS],
            'binIndices': [[[bin_index(metric_value(d, key, basis, 172.3), distribution([metric_value(r, key, basis, 172.3) for r in ROSTER])['bins']) for d in ROSTER] for basis in ('raw', 'height', 'scaled')] for key in FIELDS],
            'rounds': [outcome(*v) for v in [(31.32, 31.34), (31.32, 31.36), (31.32, 31.24), (None, 1), (2.55, 2.56)]],
            'cups': [cup_size(d.get('uk')) for d in fixtures],
            'cupDist': [cup_distribution(ROSTER, system) for system in ('uk', 'us', 'eu')],
            'matrices': [cup_matrix(ROSTER, system) for system in ('uk', 'us', 'eu')],
            'components': [[[x['components'] for x in matches(ROSTER, d, WEIGHTS, b)] for b in ('raw', 'height')] for d in fixtures],
            'game': [[[game_outcome(left, right, 'cup', 'raw', unit) for unit in ('cm', 'in')] for right in ROSTER] for left in ROSTER],
            'numeric': [[[[game_outcome(d, fixtures[(i + 1) % len(fixtures)], key, basis, unit) for unit in ('cm', 'in')]
                          for basis in ('raw', 'height')] for key in FIELDS] for i, d in enumerate(fixtures)],
        }
        def compare(a, b):
            if isinstance(a, dict):
                self.assertEqual(a.keys(), b.keys())
                for key in a:
                    compare(a[key], b[key])
            elif isinstance(a, list):
                self.assertEqual(len(a), len(b))
                for x, y in zip(a, b):
                    compare(x, y)
            elif isinstance(a, (int, float)):
                self.assertTrue(math.isclose(a, b, rel_tol=1e-12, abs_tol=1e-12), (a, b))
            else:
                self.assertEqual(a, b)
        compare(expected, json.loads(result.stdout))

    def test_similarity_components_sum_to_unchanged_distance(self):
        for basis in ('raw', 'height'):
            for source in ROSTER:
                for result in matches(ROSTER, source, basis=basis):
                    components = result['components']
                    self.assertAlmostEqual(sum(c['contribution'] for c in components), result['score'])
                    self.assertAlmostEqual(sum(c['weight'] for c in components), 1)
                    self.assertNotIn('underbust', [c['key'] for c in components])
                    self.assertTrue(all(c['difference'] >= 0 for c in components))
        koleda = next(d for d in ROSTER if d['slug'] == 'koleda')
        self.assertTrue(all('thigh' not in [c['key'] for c in r['components']] for r in matches(ROSTER, koleda)))

    def test_matrix_totals_and_source_sizes(self):
        for system in ('uk', 'us', 'eu'):
            matrix = cup_matrix(ROSTER, system)
            self.assertEqual(matrix['bands'], sorted(matrix['bands']))
            self.assertEqual(matrix['cups'], [b['cup'] for b in cup_distribution(ROSTER, system)['bins']])
            slugs = [slug for cell in matrix['cells'] for slug in cell['slugs']]
            self.assertCountEqual(slugs, [d['slug'] for d in ROSTER if (cup_size(d[system]) if system=='uk' else size_parts(d[system]))])
            for cell in matrix['cells']:
                for slug in cell['slugs']:
                    d = next(d for d in ROSTER if d['slug'] == slug)
                    self.assertEqual(size_parts(d[system]), {'cup': cell['cup'], 'band': cell['band']})
        self.assertEqual(cup_matrix([{'slug': '~sandbox'}]), {'bands': [], 'cups': [], 'cells': []})

    def test_chart_drilldown_uses_histogram_boundaries(self):
        for key in FIELDS:
            for basis in ('raw', 'height', 'scaled'):
                values = [metric_value(d, key, basis) for d in ROSTER]
                bins = distribution(values)['bins']
                counts = [0] * len(bins)
                for value in values:
                    index = bin_index(value, bins)
                    if value is not None:
                        counts[index] += 1
                    else:
                        self.assertEqual(index, -1)
                self.assertEqual(counts, [b['count'] for b in bins])
        self.assertEqual(bin_index(7, distribution([7, 7])['bins']), 0)
        self.assertEqual(bin_index(8, distribution([7, 7])['bins']), -1)

    def test_saved_comparison_validation_and_csv_safety(self):
        js = r'''
const fs=require('fs'),vm=require('vm'),source=fs.readFileSync('tools/explorer.js','utf8');
const p=JSON.parse(fs.readFileSync(0,'utf8'));
const context=vm.createContext({bySlug:new Map(p.roster.map(d=>[d.slug,d])),CIRCUMFERENCES:{bust:'bust_cm',underbust:'band_cm',waist:'waist_cm',hip:'hip_cm',thigh:'thigh_cm'}});
vm.runInContext(source.slice(0,source.indexOf('let gameRound'))+
source.slice(source.indexOf('function validSandbox('),source.indexOf('function sandboxRecord('))+
source.slice(source.indexOf('function validSavedComparison('),source.indexOf('function savedComparisons('))+
source.slice(source.indexOf('function csvText('),source.indexOf('function exportComparison('))+
';this.results={groups:'+JSON.stringify(p.groups)+'.map(validSavedComparison),csv:csvText('+JSON.stringify(p.rows)+')};',context);
process.stdout.write(JSON.stringify(context.results));
'''
        group = {'name': 'Test', 'compare': ['miyabi', 'seed', 'missing', 'miyabi'],
                 'compareRows': ['waist', 'unknown', 'waist'], 'compareBase': 'missing',
                 'compareMode': 'height', 'compareHeight': 172.3, 'unit': 'in', 'cupSystem': 'eu'}
        sandbox = {'stature_cm': 160, 'name': '<script>test</script>', 'waist_cm': None}
        groups = [group, {**group, 'name': ''}, {**group, 'compare': ['miyabi']},
                  {**group, 'compare': ['miyabi', '~sandbox'], 'sandbox': sandbox},
                  {**group, 'compare': ['miyabi', '~sandbox'], 'sandbox': {'stature_cm': 0}},
                  {**group, 'compareHeight': 999, 'unit': 'invalid', 'cupSystem': 'invalid'}]
        rows = [['character', 'value'], ['=HYPERLINK("bad")', -2.5], ['中文, "quoted"', 'line1\nline2'], ['  +formula', None]]
        payload = {'roster': ROSTER, 'groups': groups, 'rows': rows}
        result = subprocess.run(['node', '-e', js], input=json.dumps(payload), text=True, cwd=ROOT, check=True, capture_output=True)
        actual = json.loads(result.stdout)
        good = actual['groups'][0]
        self.assertEqual(good['compare'], ['miyabi', 'seed'])
        self.assertEqual(good['compareRows'], ['waist'])
        self.assertEqual(good['compareBase'], '')
        self.assertEqual((good['unit'], good['cupSystem'], good['compareMode']), ('in', 'eu', 'height'))
        self.assertIsNone(actual['groups'][1])
        self.assertIsNone(actual['groups'][2])
        self.assertEqual(actual['groups'][3]['sandbox']['name'], sandbox['name'])
        self.assertIsNone(actual['groups'][4])
        self.assertEqual(actual['groups'][5]['compareHeight'], 160)
        self.assertEqual(actual['groups'][5]['unit'], 'cm')
        self.assertEqual(actual['groups'][5]['cupSystem'], 'uk')
        parsed = list(csv.reader(io.StringIO(actual['csv'].lstrip('\ufeff'))))
        self.assertEqual(parsed[1], ["'=HYPERLINK(\"bad\")", '-2.5'])
        self.assertEqual(parsed[2], rows[2])
        self.assertEqual(parsed[3], ["'  +formula", ''])

    def test_measurement_workspace_math_and_parity(self):
        from analysis_math import ratio, relationship, range_failures, percentile, percentile_at, percentile_range
        self.assertEqual(relationship([(1, 2), (2, 4), (3, 6)]),
                         {'count': 3, 'r': 1, 'slope': 2, 'intercept': 0})
        self.assertEqual(relationship([(1, 3), (2, 2), (3, 1)])['r'], -1)
        for pairs in ([], [(1, 2), (2, 4)], [(1, 2), (1, 3), (1, 4)], [(1, 2), (2, 2), (3, 2)]):
            self.assertIsNone(relationship(pairs)['r'])
        self.assertIsNone(ratio({'hip_cm': 80}, 'hip', 'waist'))
        self.assertIsNone(ratio({'hip_cm': 80, 'waist_cm': 0}, 'hip', 'waist'))
        self.assertEqual(percentile(2, [1, 2, 2, 3]), .5)
        self.assertEqual(percentile_range([0, 10, 20], .25, .75), [5, 15])
        self.assertIsNone(percentile(None, [1, 2]))
        self.assertIsNone(percentile_range([], 0, 1))
        ranges = {'stature_cm': [150, 175], 'thigh_cm': [40, 50]}
        self.assertEqual(range_failures({'stature_cm': 150, 'thigh_cm': 50}, ranges), [])
        self.assertEqual(range_failures({'stature_cm': 149, 'thigh_cm': None}, ranges),
                         [{'field': 'stature_cm', 'value': 149, 'limit': 150},
                          {'field': 'thigh_cm', 'value': None, 'limit': None}])
        bases = ('raw', 'height')
        ratios = [('bust', 'waist'), ('hip', 'waist'), ('thigh', 'hip'), ('waist', 'height')]
        expected = {
            'ratios': [[ratio(d, a, b) for a, b in ratios] for d in ROSTER],
            'relationships': [relationship([(metric_value(d, a, basis), metric_value(d, b, basis)) for d in ROSTER])
                              for basis in bases for a in FIELDS for b in FIELDS],
            'failures': [range_failures(d, ranges) for d in ROSTER],
            'percentiles': [[percentile(d.get(field), [r.get(field) for r in ROSTER]) for field in FIELDS.values()] for d in ROSTER],
            'brush': [percentile_range([d.get(field) for d in ROSTER], .2, .8) for field in FIELDS.values()],
            'positions': [[percentile_at(v, [d.get(field) for d in ROSTER]) for v in (0, 40, 49.5, 200)] for field in FIELDS.values()],
        }
        script = """
const a=require('./tools/analysis.js'),p=JSON.parse(require('fs').readFileSync(0,'utf8')),r=p.roster;
process.stdout.write(JSON.stringify({
ratios:r.map(d=>p.ratios.map(([x,y])=>a.ratio(d,x,y))),
relationships:['raw','height'].flatMap(b=>Object.keys(a.fields).flatMap(x=>Object.keys(a.fields).map(y=>a.relationship(r.map(d=>[a.value(d,x,b),a.value(d,y,b)]))))),
failures:r.map(d=>a.rangeFailures(d,p.ranges)),
percentiles:r.map(d=>Object.values(a.fields).map(f=>a.percentile(d[f],r.map(d=>d[f])))),
brush:Object.values(a.fields).map(f=>a.percentileRange(r.map(d=>d[f]),.2,.8)),
positions:Object.values(a.fields).map(f=>[0,40,49.5,200].map(v=>a.percentileAt(v,r.map(d=>d[f]))))
}));
"""
        result = subprocess.run(['node', '-e', script], input=json.dumps({'roster': ROSTER, 'ranges': ranges, 'ratios': ratios}),
                                text=True, capture_output=True, check=True, cwd=ROOT)
        actual = json.loads(result.stdout)
        def compare(a, b):
            if isinstance(a, dict):
                self.assertEqual(a.keys(), b.keys())
                for k in a: compare(a[k], b[k])
            elif isinstance(a, list):
                self.assertEqual(len(a), len(b))
                for x, y in zip(a, b): compare(x, y)
            elif isinstance(a, (int, float)):
                self.assertTrue(math.isclose(a, b, rel_tol=1e-12, abs_tol=1e-12), (a, b))
            else: self.assertEqual(a, b)
        compare(expected, actual)
        miyabi = next(d for d in ROSTER if d['slug'] == 'miyabi')
        self.assertAlmostEqual(ratio(miyabi, 'waist', 'height'), miyabi['waist_cm'] / 152.1)

    def test_measurement_url_boundary_and_shared_ranges(self):
        script = r"""
const fs=require('fs'),vm=require('vm'),roster=JSON.parse(fs.readFileSync('tools/data.json'));
const s=fs.readFileSync('tools/template.html','utf8'),workspace=fs.readFileSync('tools/measurement_tools.js','utf8');
const context=vm.createContext({DATA:roster,bySlug:new Map(roster.map(d=>[d.slug,d])),METRIC_KEYS:['height','bust','underbust','waist','hip','thigh'],Analysis:require('./tools/analysis.js')});
vm.runInContext(workspace+`;this.parse=raw=>{const out={};readMeasurementHash(raw,out,'uk');return {...measurementDefaults(),...out};}`,context);
const good={analysisView:'figurePatterns',analysisX:'height',analysisY:'underbust',analysisRatio:'thigh:hip',analysisCup:'GG',analysisBand:'22',analysisPick:'miyabi',analysisTrend:false,analysisBasis:'height'};
const bad={analysisView:'<script>',analysisX:'bust_diff_cm',analysisY:'uk',analysisRatio:'hip:unknown',analysisCup:'ZZZ',analysisBand:'999',analysisPick:'~sandbox',analysisTrend:'false',analysisBasis:'volume'};
const ranges=s.slice(s.indexOf('const RANGES ='),s.indexOf('const state ='));
const filtering=s.slice(s.indexOf('function rangeFull('),s.indexOf('function activeFilterCount('));
const start=s.indexOf('function filtered('),end=s.indexOf('\n}',start)+2;
vm.runInContext(ranges+filtering+s.slice(start,end)+`;this.state={q:'',rng:{thigh_cm:[40,50]},cup:'all',shape:'all',balance:'all',thighs:'all',height:'all'};this.norm=v=>v;this.nameOf=d=>d.display;this.out={exact:filtered().map(d=>d.slug),base:filtered(true).length};`,context);
process.stdout.write(JSON.stringify({good:context.parse(good),bad:context.parse(bad),out:context.out}));
"""
        actual = json.loads(subprocess.run(['node', '-e', script], text=True, cwd=ROOT, check=True, capture_output=True).stdout)
        self.assertEqual(actual['good']['analysisView'], 'figurePatterns')
        self.assertEqual(actual['good']['analysisCup'], 'GG')
        self.assertEqual(actual['good']['analysisBand'], '22')
        self.assertFalse(actual['good']['analysisTrend'])
        self.assertEqual(actual['bad']['analysisView'], 'relationships')
        self.assertEqual(actual['bad']['analysisCup'], 'all')
        self.assertEqual(actual['bad']['analysisPick'], '')
        self.assertEqual(actual['out']['base'], len(ROSTER))
        self.assertCountEqual(actual['out']['exact'], [d['slug'] for d in ROSTER if d['thigh_cm'] is not None and 40 <= d['thigh_cm'] <= 50])

    def test_analysis_portraits_resolve_for_every_character(self):
        script = r"""
const fs=require('fs'),vm=require('vm'),roster=JSON.parse(fs.readFileSync('tools/data.json'));
const context=vm.createContext({state:{compare:[]},METRIC_KEYS:[],t:s=>s,esc:s=>String(s),nameOf:d=>d.display,charHref:d=>'characters/'+d.slug+'.html'});
const template=fs.readFileSync('docs/index.html','utf8');
vm.runInContext(template.slice(template.indexOf('const DISPLAY_ART ='),template.indexOf('function heightNote(')),context);
vm.runInContext(fs.readFileSync('tools/measurement_tools.js','utf8')+`;this.html=roster=>roster.map(d=>{state.analysisPick=d.slug;return analysisInspection(roster);});`,context);
process.stdout.write(JSON.stringify(context.html(roster)));
"""
        html = json.loads(subprocess.run(['node', '-e', script], cwd=ROOT, check=True, capture_output=True, text=True).stdout)
        class Images(HTMLParser):
            def __init__(self):
                super().__init__()
                self.paths = []
            def handle_starttag(self, tag, attrs):
                attrs = dict(attrs)
                if tag == 'img': self.paths.append(attrs['src'])
                if 'srcset' in attrs:
                    self.paths.extend(item.split()[0] for item in attrs['srcset'].split(','))
        for record, markup in zip(ROSTER, html):
            parser = Images()
            parser.feed(markup)
            from reference import DISPLAY_ART
            self.assertEqual(parser.paths, [DISPLAY_ART[record['official'] + '.webp']])
            for path in parser.paths:
                self.assertTrue((ROOT / 'docs' / path).is_file(), (record['slug'], path))

    def test_locale_key_parity(self):
        strings = json.loads((ROOT / 'tools/explorer_i18n.json').read_text())
        self.assertEqual(set(strings), {'en', 'ja', 'zh'})
        for language in ('ja', 'zh'):
            self.assertEqual(strings['en'].keys(), strings[language].keys())
            self.assertTrue(all(strings[language].values()))
        source = (ROOT / 'tools/template.html').read_text()
        blocks = re.split(r'\n  (?:en|ja|zh): \{', re.search(r'const I18N = \{(.*?)\n\};', source, re.S)[1])[1:]
        for lang, block in zip(('en', 'ja', 'zh'), blocks):
            existing = set(re.findall(r'\b(\w+):\s*[\'\"]', block))
            self.assertFalse(existing & strings[lang].keys())
        module = ast.parse((ROOT / 'tools/build_pages.py').read_text())
        page = next(ast.literal_eval(node.value) for node in module.body if isinstance(node, ast.Assign) and
                    any(isinstance(target, ast.Name) and target.id == 'PAGE' for target in node.targets))
        for lang in strings:
            self.assertFalse(page[lang].keys() & strings[lang].keys())

    def test_localized_font_coverage(self):
        class Text(HTMLParser):
            def __init__(self):
                super().__init__()
                self.hidden = False
                self.parts = []

            def handle_starttag(self, tag, attrs):
                if tag in ('script', 'style'):
                    self.hidden = True

            def handle_endtag(self, tag):
                if tag in ('script', 'style'):
                    self.hidden = False

            def handle_data(self, text):
                if not self.hidden:
                    self.parts.append(text)

        strings = json.loads((ROOT / 'tools/explorer_i18n.json').read_text())
        favourites = json.loads((ROOT / 'tools/favourites_i18n.json').read_text())
        agent_select = json.loads((ROOT / 'tools/agent_select_i18n.json').read_text())
        primary = set(TTFont(ROOT / 'fonts/ZZZ-Hongmeng-web.woff2').getBestCmap())
        # The language menu and Studio contain all four scripts even on Japanese pages.
        common = set(TTFont(ROOT / 'fonts/NotoSansTC-900-zh-Hant.woff2').getBestCmap())
        for lang, face in (('ja', 'NotoSansJP'), ('zh', 'NotoSansSC')):
            content = ''.join(strings[lang].values()) + ''.join(favourites[lang].values()) + ''.join(agent_select[lang].values())
            content += ''.join(p.read_text() for p in (ROOT / 'docs/studio').glob('*.js'))
            for path in (ROOT / 'docs' / lang).rglob('*.html'):
                parser = Text()
                parser.feed(path.read_text())
                content += ''.join(parser.parts)
            wanted = {ord(ch) for ch in content if 0x3000 <= ord(ch) <= 0x30ff or
                      0x3400 <= ord(ch) <= 0x9fff or 0xff00 <= ord(ch) <= 0xffef}
            if lang == 'ja':
                wanted.update(map(ord, '・見長開時'))
            for weight in ('var', '900'):
                fallback = set(TTFont(ROOT / f'fonts/{face}-{weight}-{lang if lang == "zh" else "jp"}.woff2').getBestCmap())
                missing = wanted - (primary | fallback | common)
                self.assertFalse(missing, ''.join(map(chr, sorted(missing))))
                if lang == 'ja':
                    self.assertTrue(set(map(ord, '・見長開時')) <= primary | fallback)

    def test_traditional_font_coverage(self):
        from traditional import traditional
        self.assertEqual(traditional('身高 172 厘米'), '身高 172 厘米')
        # Simplified names appear in alternateName metadata and the language menu.
        fonts = ['NotoSansTC-900-zh-Hant', 'NotoSansSC-900-zh']
        covered = {code for name in fonts for code in TTFont(ROOT / 'fonts' / f'{name}.woff2').getBestCmap()}
        text = ''.join(p.read_text() for p in (ROOT / 'docs/zh-Hant').rglob('*.html'))
        for filename in ('agent_select_i18n', 'explorer_i18n', 'favourites_i18n', 'roster_sort_i18n'):
            labels = json.loads((ROOT / f'tools/{filename}.json').read_text())['zh']
            text += ''.join(traditional(labels).values())
        missing = {c for c in text if 0x3400 <= ord(c) <= 0x9fff and ord(c) not in covered}
        self.assertFalse(missing, ''.join(sorted(missing)))

    def test_stage_font_coverage(self):
        # Artwork bundles include Japanese and both Chinese scripts.
        paths = [*(ROOT / 'docs/studio').glob('*.js'), ROOT / 'docs/colours.html', ROOT / 'docs/stage.html', *(ROOT / 'docs/stage').glob('*.js')]
        used = {ord(c) for p in paths for c in p.read_text()
                if 0x3000 <= ord(c) <= 0x30ff or 0x3400 <= ord(c) <= 0x9fff or 0xff00 <= ord(c) <= 0xffef}
        fonts = ['ZZZ-Hongmeng-web', 'NotoSansJP-900-jp', 'NotoSansSC-900-zh', 'NotoSansTC-900-zh-Hant']
        covered = {code for name in fonts for code in TTFont(ROOT / 'fonts' / f'{name}.woff2').getBestCmap()}
        self.assertFalse(used - covered, ''.join(map(chr, sorted(used - covered))))


if __name__ == '__main__':
    unittest.main()
