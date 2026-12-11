"""Eldreda’s 3.4 record, cup ordering and portrait-only rendering."""
import json,re,subprocess,unittest
from pathlib import Path
from analysis_math import size_parts,cup_size,cup_distribution,cup_matrix
ROOT=Path(__file__).resolve().parent.parent
class EldredaTests(unittest.TestCase):
 def test_supplied_values_and_provenance(self):
  data=json.loads((ROOT/'tools/data.json').read_text());e=next(d for d in data if d['slug']=='eldreda_sunbringer')
  expected = {'cm':176, 'stature_cm':176, 'bust_cm':78.8, 'band_cm':55.1, 'waist_cm':46.7,
              'hip_cm':87.3, 'thigh_cm':52.7, 'diff_cm':23.7, 'uk':'22GG', 'us':'22J', 'eu':'46L',
              'sheet_available':False, 'measurement_source':'modelmetrics.net', 'confidence':'charted'}
  for key,value in expected.items():
   self.assertEqual(e[key],value,key)
  self.assertFalse(e.get('estimated_cup_systems'))
  self.assertFalse(e['notes'])
  for lang in ['','ja/','zh/']:
   html=(ROOT/'docs'/lang/'characters/eldreda_sunbringer.html').read_text()
   for value in ['176','78.8','55.1','46.7','87.3','52.7','22GG','22J','46L','modelmetrics.net']:
    self.assertIn(value,html)
   for value in ['180.37','193.37','23HH','≈23L','≈50L']:
    self.assertNotIn(value,html)
   self.assertNotIn('/images/eldreda_sunbringer.webp',html)
   self.assertIn(lang+'characters/eldreda_sunbringer.html',(ROOT/'docs/sitemap.xml').read_text())
 def test_estimated_labels_keep_uk_order(self):
  self.assertEqual(size_parts('≈50L'),{'band':50,'cup':'L'});self.assertEqual(cup_size('≈23HH'),cup_size('23HH'))
  self.assertGreater(cup_size('23HH')['score'],cup_size('22H')['score'])
  records=[{'slug':'estimate','uk':'23HH','us':'≈23L','eu':'≈50L'}]
  for system in ['uk','us','eu']:
   self.assertEqual(cup_distribution(records,system)['count'],1)
   self.assertEqual(cup_matrix(records,system)['cells'][0]['slugs'],['estimate'])
 def test_display_switch_uses_supplied_size(self):
  data=json.loads((ROOT/'tools/data.json').read_text());e=next(d for d in data if d['slug']=='eldreda_sunbringer')
  source=(ROOT/'tools/template.html').read_text()
  fn=re.search(r'function descFor\(d\)\{.*?\n\}',source,re.S).group()
  script='const d='+json.dumps(e)+';let state={unit:"cm",lang:"en"};function cupText(d){return "EU "+d.eu};'+fn+';for(const lang of ["en","ja","zh"]){state.lang=lang;const out=descFor(d);if(!out.includes("EU 46L")||out.includes("UK 22GG"))throw Error(lang+" source size lost");}'
  subprocess.run(['node'],input=script,text=True,check=True)
if __name__=='__main__':unittest.main()
