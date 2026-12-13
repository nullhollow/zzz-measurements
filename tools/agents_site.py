"""Build the art and height edition into a fresh, independent Pages tree."""
import json
import re
import shutil
from html import escape
from pathlib import Path
from traditional import traditional

from reference import OUTFIT_JS, outfit_name, REFERENCE, LABELS, VIEWER_KEYS, label, POSTER_FOCUS
from stage import pack_stage, record
from theme import language_init, adaptive_css, THEME_JS

TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parent
LANGS = ('en', 'ja', 'zh', 'zh-Hant')
FONT = 'https://nullhollow.github.io/zzz-measurements/fonts/ZZZ-Hongmeng-web.woff2'
REPO = 'https://github.com/nullhollow/zzz'
FACTS = ('faction', 'attribute', 'specialty', 'rank', 'release', 'version')
FIELDS = ('slug', 'display', 'name_ja', 'name_zh', 'name_zh-Hant', 'aliases', 'stature_cm',
          'cm', 'stature_basis', 'precision_cm', 'height_appendage', 'dx')


def source(name):
    return (TOOLS / name).read_text()


def js(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')


def section(text, start, stop):
    first = text.index(start)
    return text[first:text.index(stop, first + len(start))]


def replace_section(text, start, stop, replacement=''):
    return text.replace(section(text, start, stop), replacement, 1)


def render(template, **parts):
    for key, value in parts.items():
        template = template.replace('/*__' + key + '__*/', value)
    return template


def scoped(text):
    return re.sub(r'zzz-(?=theme|lang|favourite[s]?-|five-poster)', 'zzz-agents-', text)


def project(row):
    # Allow only height, identity and art. Never include nested source records.
    d = {k: row[k] for k in FIELDS if k in row}
    art = record(row)
    d.update(official=art['official'], face_pixels=art['side'], face_window=art['window'])
    d['stage'] = {k: art[k] for k in ('focus', 'side', 'window', 'ink', 'looks')}
    d['stage'].update(file=art['stage'], height=art['stageHeight'], faceShare=art['share'], eyeLine=art['line'])
    return d


def gallery():
    return {k: dict(item, source=item['source'].replace('nullhollow/zzz-measurements/', 'nullhollow/zzz/'))
            for k, item in REFERENCE['art'].items()}


def art_key(look):
    return look['preview'].removeprefix('character_images/faces/')


def clean_css(css):
    css = re.sub(r'--(?:bust|waist|hips|thighs):[^;]+;', '', css)
    css = css.replace('.plegend .lg.st{background:var(--bust)}', '')
    css = re.sub(r'[^{}\n]*(?:\.chip\.(?:bust|waist|hips|thighs)|data-(?:k|field)="(?:bust|waist|hips?|thighs?)"|\.plegend \.lg\.hg|#favCupRows)[^{}]*\{[^{}]*\}', '', css)
    return re.sub(r'[ \t]+$', '', css, flags=re.M)


def studio(out, site, rows):
    dest = out / 'studio'
    dest.mkdir()
    data = [record(row) for row in rows]
    page = render(source('studio.tmpl.html'), THEME_JS=scoped(language_init(query=True) + OUTFIT_JS + THEME_JS),
                  STUDIO_CSS=clean_css(adaptive_css(source('studio.css'))), ROSTER=js(data))
    (out / 'studio.html').write_text(page.replace('__SITE_URL__', site))
    values = {d['slug']: d['stature_cm'] for d in rows}
    (dest / 'readings.js').write_text('export const heights = ' + js(values) + ';\n')
    for module in ('pass', 'wardrobe', 'tuner', 'app', 'shared', 'ideas', 'finish'):
        text = source(f'studio/{module}.js')
        if module == 'app':
            text = replace_section(text, '    <a id="source"', '`:')
            text = text.replace('dataCredit, ', '').replace('Methodology', 'About height')
        elif module == 'shared':
            text = replace_section(text, 'const dataCredit=', 'const closeLabel=').replace('dataCredit,', '')
            text = replace_section(text, 'const metricKeys=', 'const state=', "const metricKeys=['height'];\n")
            text = replace_section(text, 'const metric=', 'const unit=', "const metric=()=>t('Height','身長','身高','身高');\n")
            text = replace_section(text, 'const value=', 'const format=', 'const value=agent=>readings.heights[agent.slug];\n')
            text = replace_section(text, 'function metrics()', 'const lookTitle=', """function metrics(){
  return `<div class="metrics"><strong>${metric()}</strong></div>`;
}
""")
        elif module == 'tuner':
            text = replace_section(text, '  function changeMetric(', '  function choose(')
            text = re.sub(r"^  \$\('\.metrics'\).onclick=.*\n", '', text, flags=re.M)
        elif module == 'finish':
            # The cross-metric plot has no second axis in this edition.
            text = text.replace(',chartOpen=false', '').replace(",tracks=$('#tracks'),chart=$('#race')", '')
            text = text.replace('<button class="quiet" id="toggleChart"></button>', '')
            text = replace_section(text, '    <div id="tracks"', '    <div id="focusLine"')
            text = replace_section(text, "    $('#toggleChart').textContent", '  function select(e)', """    $('.rank-guide').textContent=t('Tallest first','身長の高い順','按身高从高到低排列','按身高從高到低排列');
    sync();
  }
""")
            text = replace_section(text, "  folds.onclick=select;", "  $('#near').onclick", '  folds.onclick=select;\n')
            text = replace_section(text, '  const observer=', '  mount();update();')
            text = '\n'.join(line for line in text.splitlines() if not any(
                k in line for k in ('#trackLegend', 'if(chartOpen)', 'observer.disconnect()')))
        elif module == 'ideas':
            text = text.replace('that measurement', 'that height').replace('测量值', '身高').replace('測量值', '身高')
            text = replace_section(text, "      t('Change the measurement", '    ],', """      t('Open the profile for more details.','プロフィールから詳細を確認できます。','点击资料查看详情。','點選資料查看詳情。')
""")
            text = replace_section(text, "      t('Change a measurement", "      t('Send the four", """      t('Agents line up from tallest to shortest.','身長の高い順に並びます。','代理人按身高从高到低排列。','代理人按身高從高到低排列。'),
      t('Equal heights share a rank.','同じ身長なら同順位です。','身高相同则并列。','身高相同則並列。'),
      t('Choose a portrait to replace that agent.','立ち絵を選んで入れ替えます。','选择立绘即可换人。','選擇立繪即可換人。'),
      t('Find the three closest in height.','身長が近い3人を探せます。','找出身高最接近的三人。','找出身高最接近的三人。'),
""")
        text = text.replace('usesMeasurements', 'usesHeight').replace('measured', 'showHeight')
        text = text.replace('ZZZ Measurements', 'ZZZ Agents').replace('測定方法', '身長について').replace('测量方法', '身高说明').replace('測量方法', '身高說明')
        (dest / (module + '.js')).write_text(scoped(text))
    return ['studio.html'] + [p.relative_to(out).as_posix() for p in sorted(dest.iterdir())]


def selector():
    text = source('agent_select.js')
    text = replace_section(text, 'function sortedStat(', 'const loadFaceBank=')
    text = replace_section(text, 'function reading(', 'async function renderSelectedAgent(')
    text = replace_section(text, ',sheet=state.art', '  const look=', ';\n  const index=state.agentLook;\n')
    text = text.replace('sheet?imgSrc(d):art.file', 'art.file').replace(', stat=sortedStat(d)', '')
    text = replace_section(text, '  const showCup=', '  const {faceShare')
    text = replace_section(text, '  const basis=', "  $('#agentSelect')")
    text = text.replace("sheet?'#ffdc00':art.ink", 'art.ink').replace("${sheet?' sheet-art':''}", '')
    text = text.replace("${sheet?'':`<span", '<span').replace('</span>`}\n    <h2', '</span>\n    <h2')
    text = text.replace('!sheet&&d.stage', 'd.stage')
    text = replace_section(text, '${basis?', '    </section>', """</p>
    <div class="active-metric"><span>${t('height')}</span><strong>${height(d)}</strong></div>
    <dl>${['rank','release','version'].map(k=>`<div><dt>${t(k)}</dt><dd>${esc(refLabel(fact[k]))}</dd></div>`).join('')}</dl>
""")
    text = text.replace("menu.append($('#artToggle'),$('#settingsBtn'));", "menu.append($('#settingsBtn'));")
    return text.replace("  menu.append(document.querySelector('.controls [data-help]'));", '')


def sort_js():
    shared = source('roster_sort.js')
    return """const ROSTER_FIELDS={name:(d,lang)=>d['name_'+lang]||d.display,height:d=>d.stature_cm};
const CARD_SORTS={name:{k:'name',dir:1,label:'sortName'},
  'height-desc':{k:'height',dir:-1,label:'sortHeightDesc'},
  'height-asc':{k:'height',dir:1,label:'sortHeightAsc'}};
""" + shared[shared.index('function compareTableValues'):].replace(
        "!['name','shape','bal'].includes(k)", "k==='height'")


def favourites_js():
    text = source('favourites.js')
    text = replace_section(text, '  const math=', '  const tiers=')
    text = replace_section(text, '  function summary(', '  return {tiers,', """
  function summary(board,roster,lang){
    const index=new Map(roster.map(d=>[d.slug,d]));
    const selected=board.tiers.flat().slice(0,10).map(slug=>index.get(slug));
    const groups=['faction','attribute','specialty'].map(field=>{
      const counts=new Map();
      for(const d of selected){
        const key=d[field]?.[lang];
        if(key)counts.set(key,(counts.get(key)||0)+1);
      }
      return {field,categories:[...counts.entries()].sort((a,b)=>b[1]-a[1])};
    });
    return {groups,...numericSummary(selected.map(d=>d.stature_cm))};
  }
""")
    text = replace_section(text, '  function tagLabel(', '  function tableRow(', """
  const number=value=>value==null?'—':value.toFixed(1);
  function summaryDisplay(result){
    return {metrics:[{label:t('height'),value:number(result.median)}]};
  }
""")
    text = replace_section(text, '  function renderSummary()', '  function boot()', """
  function renderSummary(){
    const result=FavouriteBoard.summary(board,data,lang);
    $('#favSummary').hidden=!result.count;
    $('#favSummaryCount').textContent=t('favTopCount',{n:result.count});
    $('#favIncludeSummary').checked=board.includeSummary;
    $('#favPreferenceRows').replaceChildren(tableRow(t('height'),[number(result.median)]).row);
    const range=t('favRange',{low:number(result.q1),high:number(result.q3),n:result.count});
    $('#favSummaryRanges').replaceChildren(tableRow(t('height'),[range]).row);
    $('#favSummaryBreakdown').replaceChildren(...result.groups.map(group=>
      tableRow(t(group.field),[group.categories.map(([key,n])=>key+' '+n).join(' · ')||'—']).row));
  }
""")
    text = text.replace(",cupSystem='uk'", '').replace(',data,cupSystem)', ',data,lang)')
    text = text.replace("p.set('cups',cupSystem);", '').replace("+t('favCupApproxNote')", '')
    text = text.replace("const p=new URLSearchParams(location.hash.slice(1));p.set('lang',lang);",
                        """const old=new URLSearchParams(location.hash.slice(1)),p=new URLSearchParams();
    for(const key of ['board','mode'])if(old.has(key))p.set(key,old.get(key));
    p.set('lang',lang);""")
    text = replace_section(text, '      displayRows.metrics.forEach(', "    ctx.fillStyle=colour('dim');ctx.font=`15px", """
      ctx.font='22px '+body;ctx.fillStyle=colour('brass');ctx.fillText(t('height'),40,start+105);
      ctx.fillStyle=colour('concrete');ctx.fillText(number(result.median),650,start+105);
    }
""").replace('includeSummary?432:', 'includeSummary?136:')
    text = text.replace('+dataCredit+', '+')
    text = '\n'.join(line for line in text.splitlines() if not any(
        k in line for k in ('#favCupSystem', 'zzz-cup-system', "p.get('cups')")))
    return scoped(text.replace('measurementsLink', 'agentsLink').replace('ZZZ Measurements', 'ZZZ Agents'))


def favourites(data, head, nav, hero, copy):
    icons = json.loads(source('agent_icons.json'))
    board = []
    for row in data:
        d = {k: row[k] for k in ('slug', 'display', 'name_ja', 'name_zh', 'name_zh-Hant', 'official',
                                  'face_pixels', 'face_window', 'stature_cm')}
        facts = REFERENCE['agents'][row['slug']]
        for field in ('faction', 'attribute', 'specialty'):
            d[field] = LABELS.get(facts[field])
        d['rank'] = facts['rank']
        d['rank_icon'] = icons[d['rank']]['file'] if d['rank'] else None
        d['icons'] = [{**LABELS[key], 'file': icons[key]['file']}
                      for key in (facts['attribute'], facts['specialty']) if key]
        d['portraits'] = [dict(file=art_key(look), label=look['label'], focus=POSTER_FOCUS[art_key(look)],
                               displaySrc=look['file']) for look in row['stage']['looks']]
        board.append(d)
    template = source('favourites.tmpl.html')
    template = replace_section(template, '<label><span data-i18n="favCupSystem"', '<label><input type="checkbox"')
    template = template.replace('<tbody id="favCupRows"></tbody>', '')
    template = replace_section(template, '      <p class="fav-hint" id="favSummaryPins"', '    </details>')
    template = replace_section(template, '<footer>', '<script>', footer(copy['en']))
    template = template.replace('>Measurement<', '>Height<').replace('>Measurements<', '>Agents<')
    hero = replace_section(hero.replace('>AGENTS<', '>FAVOURITES<'), '<h2>', '</h2>',
                           '<h2 data-i18n="favSubtitle">Your agents. Your order.')
    math = section(source('analysis.js'), '  function numericSummary(', '  function cupMatrix(')
    return render(template, HEAD=head, NAV=nav, HERO=hero, REPO=REPO,
                  FAVOURITES_CSS=clean_css(source('favourites.css')), ANALYSIS_JS=math,
                  PICKER_ART_JS=source('picker_art.js'), FAVOURITES_JS=favourites_js(),
                  ROSTER_SORT_JS=sort_js(), POSTER_JS=scoped(source('poster.js').replace('ZZZ Measurements', 'ZZZ Agents')),
                  FAVOURITES_DATA=js(board), FAVOURITES_I18N=js(copy))


def translations():
    strings = json.loads(source('agents/labels.json'))
    result = {}
    for i, lang in enumerate(LANGS[:-1]):
        labels = {}
        for file in ('favourites_i18n', 'agent_select_i18n', 'explorer_i18n', 'roster_sort_i18n'):
            labels.update(json.loads(source(file + '.json'))[lang])
        keys = """agentsView agentProfile emptySlot moreActions artTab previousAgent nextAgent slotEdit
            removePick setReference winnerMark tiedMark saveExport cropX cropY studio artStage stageSkins
            originalSkin agentPass outfitLab filterSort searchShort settingsButton doneSettings savedComparisons
            searchFigure tableColumns addAgent lineup agentInfo faction attribute specialty rank debut unknownInfo
            officialProfile referenceSource viewOriginal debutVersion favouritesNav tools language theme systemTheme
            sourceRepository sort sortHeightDesc sortHeightAsc sortName moveUp moveDown replaceAgent lineupNote
            lineupOrder customOrder shortFirst tallFirst lineupReference noReferenceObject ruler door yourHeight
            yourHeightCm removeAgent lineupEmpty tierList sortCards sortTable sortField_name""".split()
        keys += [k for k in labels if k.startswith(('fav', 'poster')) and not re.search(
            'Cup|Measure|Summary_|SummaryRules|Credits|TopPins|Estimates|MetricName', k)]
        labels['close'] = labels['favClose']
        result[lang] = {k: labels[k] for k in keys + VIEWER_KEYS}
        result[lang].update({key: values[i] for key, values in strings.items()})
    result['zh-Hant'] = traditional(result['zh'])
    return result


def head(title, url, description, prefix='', lang='en'):
    return f"""<!doctype html><html lang="{lang}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#0B0B0C"><meta name="color-scheme" content="dark light">
<title>{escape(title)}</title><meta name="description" content="{escape(description)}">
<link rel="canonical" href="{url}">
<meta property="og:title" content="{escape(title)}"><meta property="og:url" content="{url}">
<meta property="og:description" content="{escape(description)}">
<link rel="manifest" href="{prefix}manifest.webmanifest"><link rel="icon" href="{prefix}favicon.svg">
<script>{scoped(THEME_JS)}</script>
<link rel="stylesheet" href="{prefix}fonts/fonts.css"><link rel="stylesheet" href="{prefix}agents.css">
"""


def navigation(current, prefix='', lang='en', labels=None):
    links = [('index', 'agents', 'agentsView'), ('tools', 'tools', 'tools'),
             ('favourites', 'favourites', 'favouritesNav'), ('studio', 'studio', 'studio'),
             ('stage', 'stage', 'artStage')]
    nav = '<nav class="site-nav" aria-label="ZZZ">'
    for name, key, title in links:
        active = ' aria-current="page"' if name == current else ''
        query = ('?' if name in ('stage', 'studio') else '#') + 'lang=' + lang
        nav += f'<a href="{prefix}{name}.html{query}" id="{key}Link" data-i18n="{title}"{active}>{labels[title]}</a>'
    return nav + '</nav>'


def footer(p, prefix='', lang='en'):
    method = (lang + '/' if lang != 'en' else '') + 'methodology.html'
    return f"""<footer><div class="fbox"><div class="mark"><span>ZZZ AGENTS</span></div>
<div class="flinks"><a id="methodologyLink" href="{prefix}{method}" data-i18n="methodology">{p['methodology']}</a>
<a href="{REPO}" data-i18n="sourceRepository">{p['sourceRepository']}</a></div>Art © HoYoverse</div></footer>"""


def styles():
    css = section(source('template.html'), '<style>', '/*__EXPLORER_CSS__*/')[7:]
    settings = '\n'.join(line for line in source('explorer.css').splitlines()
                         if line.startswith(('.settings-', '.site-nav', '.active-filters', '.rowpicker', '.leaders,')))
    shared = css + settings + source('visual_tools.css') + source('agent_select.css')
    return clean_css(adaptive_css(shared.replace('--waist', '--reference-line'))
                     .replace('--waist:', '--reference-line:')) + source('agents/site.css')


def interactive(template, data, title, tools=False):
    controls = section(template, '  <div class="controls"', '        <div class="fhead">')
    controls += """<div class="fhead"><span data-i18n="height"></span><button class="lnk" id="fReset" data-i18n="reset"></button></div>
<div class="bounds"><input type="number" step="any" id="min"><input type="number" step="any" id="max"></div>
<div id="categories"></div><button class="btn primary" id="fApply" data-i18n="doneSettings"></button></div></div>
"""
    controls += section(template, '    <div class="fgroup" id="sortGroup"', '/*__SETTINGS_BUTTON__*/')
    controls += '<button class="btn" id="settingsBtn" data-i18n="settingsButton">Settings</button>'
    controls += section(template, '    <div class="viewtoggle" id="rosterViews"', '      <button id="vPlot"') + '</div>'
    controls += section(template, '    <button class="btn cmpbtn"', '    <button class="btn" data-help=')
    controls += section(template, '    <button class="btn" id="shareBtn"', '    <section id="plotView"')
    controls += '<div id="toolView" hidden></div><p id="empty" hidden data-i18n="noValues"></p>'
    controls += section(template, '    <div id="tableView"', '    <section id="toolsView" ')
    controls = controls.replace('Measurements for every agent; use the header buttons to sort.', 'Agents')
    cards, links = [], []
    for d in data:
        url = 'characters/' + d['slug'] + '.html'
        name = escape(d['display'])
        links.append(f'<li><a href="{url}">{name}</a> · {d["stature_cm"]} cm</li>')
        cards.append(f'<article class="card"><a class="card-main" href="{url}"><div class="imgbox">'
                     f'<img loading="lazy" alt="" src="{d["stage"]["looks"][0]["file"]}"></div>'
                     f'<div class="body">{name} · {d["stature_cm"]} cm</div></a></article>')
    controls = controls.replace('/*__CARDS__*/', '' if tools else ''.join(cards))
    dialogs = section(template, '<div class="comparebar"', '  <fieldset><legend data-i18n="cupSystem">')
    dialogs = dialogs.replace('measurementSettings', 'settingsButton').replace('Measurement settings', 'Settings')
    dialogs += section(template, '  <div class="settings-selects">', '<footer>')
    return f"""</head><body data-page="roster"><a class="skip" href="#main" data-i18n="agentsView">Agents</a>
{title}<main id="main" tabindex="-1">{controls}
<noscript><ul>{''.join(links)}</ul></noscript></div></main>{dialogs}"""


def static_pages(out, data, copy, site):
    languages_by_code = {'en':'English','ja':'日本語','zh':'简体中文','zh-Hant':'繁體中文'}
    originals = gallery()
    for lang, p in copy.items():
        loc = '' if lang == 'en' else lang + '/'
        folder = out / loc
        (folder / 'characters').mkdir(parents=True)
        for d in [None, *data]:
            path = 'characters/' + d['slug'] + '.html' if d else 'methodology.html'
            prefix = '../' * (loc + path).count('/')
            name = (d.get('name_' + lang) or d['display']) if d else p['methodology']
            url = site + loc + path
            desc = f"{name} · {p['height']} {d['stature_cm']} cm · Zenless Zone Zero" if d else p['about']
            page = head(name + ' · ZZZ Agents', url, desc, prefix, lang)
            languages = []
            for alt in LANGS:
                other = (alt + '/' if alt != 'en' else '') + path
                code = 'zh-Hans' if alt == 'zh' else alt
                page += f'<link rel="alternate" hreflang="{code}" href="{site}{other}">'
                languages.append(f'<a lang="{alt}" href="{prefix}{other}">{languages_by_code[alt]}</a>')
            page += '</head><body>' + navigation('', prefix, lang, p)
            page += '<main class="wrap profile"><div class="languages">' + ' · '.join(languages) + '</div>'
            page += f'<h1>{escape(name)}</h1>'
            if d:
                looks = d['stage']['looks']
                facts = REFERENCE['agents'][d['slug']]
                params = f'?agent={d["slug"]}&amp;lang={lang}'
                art = []
                for look in looks:
                    item = originals[art_key(look)]
                    art.append(dict(item, file=prefix + item['file'], label=name + ' · ' + (outfit_name(look['label'], lang) or p['originalSkin'])))
                profile = {'@context': 'https://schema.org', '@type': 'Person', 'name': name, 'url': url,
                           'height': {'@type': 'QuantitativeValue', 'value': d['stature_cm'], 'unitCode': 'CMT'},
                           'image': site + looks[0]['file']}
                page += f'<script type="application/ld+json">{js(profile)}</script>'
                page += f'<div class="profile-body"><a class="full-art" data-art-index="0" href="{art[0]["file"]}"><img src="{prefix}{looks[0]["file"]}" alt="{escape(name)}"></a><div>'
                page += f'<div class="active-metric"><span>{p["height"]}</span><strong>{d["stature_cm"]} cm · {d["stature_cm"]/2.54:.1f} in</strong></div>'
                if d['cm'] != d['stature_cm']:
                    page += f'<p>{d["cm"]:g} cm {p["charted"]}</p>'
                page += '<dl class="agent-facts">'
                for k in FACTS:
                    page += f'<div><dt>{p[k]}</dt><dd>{escape(label(facts[k], lang, p["unknownInfo"]))}</dd></div>'
                page += '</dl><div class="reference-links">'
                if facts['official'][lang]:
                    page += f'<a href="{escape(facts["official"][lang])}">{p["officialProfile"]} ↗</a>'
                page += f'<a href="{escape(facts["source"])}">{p["referenceSource"]} ↗</a></div>'
                page += f'<div class="art-links"><a class="btn primary" href="{prefix}stage.html{params}#stage">{p["artStage"]} ↗</a>'
                page += f'<a class="btn" href="{prefix}studio.html{params}#pass">{p["agentPass"]} ↗</a>'
                if len(looks) > 1:
                    page += f'<a class="btn" href="{prefix}studio.html{params}#wardrobe">{p["outfitLab"]} ↗</a>'
                page += f'</div><h2>{p["originalViewer"]}</h2><div class="gallery">'
                for i, look in enumerate(looks):
                    page += f'<a href="{art[i]["file"]}" data-art-index="{i}"><img loading="lazy" alt="" src="{prefix}{look["preview"]}">{escape(outfit_name(look["label"], lang) or p["originalSkin"])}</a>'
                page += '</div></div></div>'
                page += '<script type="application/json" id="artworkConfig">' + js(dict(items=art, copy={k:p[k] for k in VIEWER_KEYS})) + '</script>'
                page += f'<script src="{prefix}artwork.js"></script>'
            else:
                page += f'<p class="about">{p["about"]}</p><a class="btn" href="{prefix}tools.html#lang={lang}">{p["lineup"]} ↗</a>'
            (folder / path).write_text(page + '</main>' + footer(p, prefix, lang) + '</body></html>')


def assets(out, data):
    paths = {'favicon.ico', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'}
    for pattern in ('fonts/*.woff2', 'images/zzz-logo*.webp', 'images/agent_icons/*.png'):
        paths.update(p.relative_to(ROOT).as_posix() for p in ROOT.glob(pattern))
    for d in data:
        paths.add(d['stage']['file'])
        paths.add('character_images/thumbs/320/' + d['official'] + '.webp')
        for look in d['stage']['looks']:
            paths.update([look['file'], look['preview'], REFERENCE['art'][art_key(look)]['file']])
    paths.remove('fonts/ZZZ-Hongmeng-web.woff2')
    for path in sorted(paths):
        target = out / path
        target.parent.mkdir(exist_ok=True, parents=True)
        shutil.copyfile(ROOT / path, target)
    icon = (ROOT / 'favicon.svg').read_text().replace('ZZZ Measurements', 'ZZZ Agents')
    (out / 'favicon.svg').write_text(icon)
    for notice in (ROOT / 'fonts').glob('*.txt'):
        (out / 'fonts' / notice.name).write_text(re.sub(r'[ \t]+$', '', notice.read_text(), flags=re.M))
    css = (ROOT / 'fonts/fonts.css').read_text().replace("'ZZZ-Hongmeng-web.woff2'", "'" + FONT + "'")
    (out / 'fonts/fonts.css').write_text(css)
    return paths


def build(out, site, rows, manifest, not_found, service_worker, sitemap, link_check):
    out.mkdir(parents=True)
    data = [project(row) for row in rows]
    paths = assets(out, data)
    copy = translations()
    modules = pack_stage(out, site, rows) + studio(out, site, rows)
    template = source('template.html')
    hero = section(template, '<header class="hero">', '<main id="main"')
    hero = hero.replace('MEASUREMENTS', 'AGENTS').replace('/*__COUNT__*/', str(len(data)))
    hero = hero.replace('female agents · measurements &amp; proportions', 'agents · Zenless Zone Zero')
    hero = replace_section(hero, '    <div class="meta">', '  </div>\n  <div class="tape">')
    pages = {}
    for name, title in [('index', 'ZZZ Agents'), ('tools', 'Height lineup · ZZZ Agents'),
                        ('favourites', 'Favourites · ZZZ Agents')]:
        url = site + (name + '.html' if name != 'index' else '')
        nav = navigation(name, labels=copy['en'])
        start = head(title, url, 'Zenless Zone Zero agent profiles, heights, artwork and outfits.')
        start += '<script>' + scoped(language_init()) + OUTFIT_JS + '</script>'
        if name == 'favourites':
            page = favourites(data, start, nav, hero, copy)
        else:
            start += '<link rel="stylesheet" href="stage/skins.css">\n'
            page = start + interactive(template, data, nav + hero, name == 'tools') + footer(copy['en'])
            page += f"""<div class="toast" id="toast" role="status"></div>
<script>const TOOLS_PAGE={js(name == 'tools')};</script>
<script src="stage/skins.js"></script><script src="artwork.js"></script><script src="agents.js"></script></body></html>"""
        pages[name] = page
        (out / (name + '.html')).write_text(page)
    visual = source('visual_tools.js')
    lineup = section(visual, 'function refLabel', 'const GUIDE_METRICS')
    info = section(visual, 'function agentInfoHTML', 'function artworkItems')
    constants = dict(DATA=data, I18N=copy, REFERENCE={'agents':REFERENCE['agents'], 'art':gallery()}, REFERENCE_LABELS=LABELS)
    config = '\n'.join(f'const {key}={js(value)};' for key, value in constants.items())
    script = '\n'.join([config, source('picker_art.js'), sort_js(), lineup, info, source('agents/roster.js'),
                        selector(), 'start();'])
    (out / 'agents.js').write_text(script)
    (out / 'agents.css').write_text(styles())
    (out / 'artwork.js').write_text(source('artwork.js'))
    static_pages(out, data, copy, site)
    (out / 'offline.html').write_text(head('ZZZ Agents', site, '') +
        '</head><body><main class="wrap"><h1>ZZZ Agents</h1><p>You’re offline · オフラインです · 当前处于离线状态 · 目前處於離線狀態</p><a href="./">Agents</a></main></body></html>')
    shortcuts = [dict(name=k, url=v) for k,v in [('Stage','./stage.html'), ('Height lineup','./tools.html'),
                                                 ('Favourites','./favourites.html'), ('Studio','./studio.html')]]
    app = dict(manifest, name='ZZZ Agents', short_name='ZZZ Agents', shortcuts=shortcuts,
               description='Zenless Zone Zero agents, heights, artwork and outfits.')
    (out / 'manifest.webmanifest').write_text(js(app))
    (out / '404.html').write_text(clean_css(scoped(not_found.replace('__SITE__', site)
        .replace('ZZZ Measurements', 'ZZZ Agents').replace('the measurements', 'the roster'))))
    (out / 'robots.txt').write_text('User-agent: *\nAllow: /\n\nSitemap: ' + site + 'sitemap.xml\n')
    (out / 'sitemap.xml').write_text(sitemap(site))
    (out / '.nojekyll').write_text('')
    modules.extend(['agents.css', 'agents.js', 'artwork.js'])
    sw = service_worker(out, pages['index'], pages['tools'], pages['favourites'], modules, shared_font=FONT)
    (out / 'sw.js').write_text(sw)
    checked, broken = link_check(out, site)
    if broken:
        raise ValueError('\n'.join(broken[:12]))
    from test_agents import verify
    verify(out, rows, paths)
    print(f'{out}: {len(data)} agents, {checked} local links, 0 broken')
