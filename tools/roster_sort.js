// Shared by Measurements cards, sortable table headers and the two agent pickers.
function cupScore(d){
  return Analysis.cupSize(d?.uk)?.score ?? null;
}

const ROSTER_FIELDS = {
  name: (d, lang) => d['name_' + lang] || d.display,
  height: d => d.stature_cm,
  bust: d => d.bust_cm,
  band: d => d.band_cm,
  waist: d => d.waist_cm,
  hip: d => d.hip_cm,
  thigh: d => d.thigh_cm,
  uk: cupScore,
  whr: d => d.whr,
  whtr: d => d.whtr,
  thr: d => d.thr,
  thh: d => d.thh,
  shape: d => d.tags.shape,
  bal: d => d.tags.balance,
  note: (d, lang) => Number(Boolean(d['notes_' + lang] ?? d.notes))
};

const CARD_SORTS = {
  'cup-desc':    {k:'uk',     dir:-1, label:'sortCupDesc'},
  'cup-asc':     {k:'uk',     dir:1,  label:'sortCupAsc'},
  'height-desc': {k:'height', dir:-1, label:'sortHeightDesc'},
  'height-asc':  {k:'height', dir:1,  label:'sortHeightAsc'},
  'waist-asc':   {k:'waist',  dir:1,  label:'sortWaistAsc'},
  'hip-desc':    {k:'hip',    dir:-1, label:'sortHipDesc'},
  'thigh-desc':  {k:'thigh',  dir:-1, label:'sortThighDesc'},
  'thigh-asc':   {k:'thigh',  dir:1,  label:'sortThighAsc'},
  'whr-asc':     {k:'whr',    dir:1,  label:'sortWhrAsc'},
  name:          {k:'name',   dir:1,  label:'sortName'}
};

function compareTableValues(a,b,direction,numeric,language){
  if(a==null)return b==null?0:1;
  if(b==null)return -1;
  return (numeric?a-b:String(a).localeCompare(String(b),language))*direction;
}

function rosterComparator({k,dir}, lang) {
  const value = ROSTER_FIELDS[k];
  const numeric = !['name','shape','bal'].includes(k);
  const locale = lang === 'zh' ? 'zh-Hans' : lang;
  return (a,b) => compareTableValues(value(a,lang),value(b,lang),dir,numeric,locale);
}
