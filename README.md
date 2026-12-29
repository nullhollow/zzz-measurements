# ZZZ Female Measurements

A static reference for the female *Zenless Zone Zero* roster: height,
bust, under-bust, waist, hips and thigh circumference in cm and inches, plus
proportions and UK/US/EU bra sizing.

Live site: <https://nullhollow.github.io/zzz-measurements/>

## ZZZ Agents

[ZZZ Agents](https://nullhollow.github.io/zzz/) is the separate artwork and height edition.
Build it with `python3 tools/pack_site.py --edition agents --out build/zzz` in a fresh directory.
It shares the roster, face crops, Studio, Stage, palettes, Favourites board and fonts.
Only identity, artwork, game facts and height belong in this edition. Its Inpin fallback uses the existing subset on the original Pages site. Saved boards, settings and offline caches are separate.

`tools/agents_site.py` selects the allowed fields, assets and shared template sections.
`tools/agents/` supplies the height-specific interaction code, styles and translations.
`tools/test_agents.py` runs during packing and checks the generated pages and scripts.
See [DEPLOY.md](DEPLOY.md) for the independent publication target.

## What is in here

```
index.html                 generated roster page
tools.html                 generated comparison/exploration page
favourites.html            generated personal tier-ranking page and JPG export
docs/studio.html           generated Studio page with modules in docs/studio/
docs/stage.html            agent artwork, Lookbook, Detail and lenticular Agent Pass
docs/colours.html          palette of original outfits linked to Stage
measurements3.3.csv        source sheet (the only hand-edited data)
character_images/          59 official portraits, outfit renders, thumbs/ and lossless faces/
images/                    52 sheet crops, measurement guide and 20 agent icons
fonts/                     Inpin Hongmengti subset with bundled CJK fallbacks
tools/                     build pipeline, scrapers and the alignment lab
docs/                      the packed site (served by GitHub Pages)
```

The site ships from **`docs/`** only. Nothing in `docs/` is hand-edited except
search-console verification files, which `pack_site.py` preserves.

## Build

```bash
pip install -r requirements.txt
python3 tools/pack_site.py --site-url https://<user>.github.io/<repo>/
python3 tools/validate.py  --site-url https://<user>.github.io/<repo>/
```

`pack_site.py` runs the pipeline and writes a complete `docs/`:

1. `build_data.py` — CSV → `tools/data.json` (ratios, classes, percentiles, provenance)
2. `describe.py` — generated profile text in English, Japanese, Simplified Chinese and Traditional Chinese (cm + inches)
3. `build_html.py` — `index.html`, `tools.html` and `favourites.html`, localized data and JSON-LD
4. `studio.py` and `stage.py` pack Studio, Stage and the colour gallery alongside shared assets.
5. `build_pages.py` creates 55 character pages × 4 languages, 4 methodology/FAQ pages, dataset exports and the offline page.
6. The packer builds the PWA manifest, service worker and sitemap, then checks every local link.

Optional asset steps (already committed):

```bash
python3 tools/refetch_images.py   # official renders at 1280 px tall (needs network)
python3 tools/make_thumbs.py      # 320/640 WebP and 320/640/1024/1280 AVIF
python3 tools/make_faces.py       # native-pixel crops for the agent pickers
python3 tools/make_favicon.py     # SVG, ICO, PWA + maskable icons
python3 tools/make_og.py          # social card (needs Chrome)
```

## Stage

The Agents view and [Stage](https://nullhollow.github.io/zzz-measurements/stage.html) open on the original outfit. **Skins** switches the illustration for agents with alternate outfits. A skin choice in the roster leaves its rankings and readout unchanged. Jane's measurement record still uses Nocturne of Light.

- **Stage** offers Ink, Paper and Classic backgrounds. [Colours](https://nullhollow.github.io/zzz-measurements/colours.html) links each swatch to its agent.
- **Save as image** downloads a PNG of the current Stage, including the visible portraits. Choose Art only before saving to omit the picker and nameplate.
- **Lookbook** compares outfits in folding panels or eye-level strips. **Detail** lets you drag a frame over the illustration at 50% or 100%.
- **Agent Pass** switches outfits as you tilt. On a supported touch device, enable **Phone tilt** over HTTPS with reduced motion off. Allow orientation access if prompted. **Recenter** sets the neutral angle. Dragging or moving the slider returns to manual control. **Print pass** sends the visible look to Studio.

`tools/stage.py` builds the art roster from the shared portraits and framing metadata. `tools/stage_colour.py` samples two 32 × 32 views of each look, scores neighbouring hues and adjusts contrast at build time. Use the Pillow version in `requirements.txt` so pixel rounding matches CI. No orientation readings are saved or transmitted.

### Outfit names

`tools/outfit_names.json` maps the English outfit identifiers to Japanese,
Simplified Chinese and Traditional Chinese. Match the outfit artwork identifier
across the [English](https://zzz.gg/items), [Japanese](https://zzz.gg/jp/items),
[Simplified Chinese](https://zzz.gg/zh-hans/items) and [Traditional Chinese](https://zzz.gg/zh-hant/items)
game item lists. Check both outfits and outfit sets. HoYoverse's
[Belle announcement](https://zenless.hoyoverse.com/ja-jp/news/162498)
confirms 暁天に響く鈴. Keep the existing file paths and English export keys.

## Studio

[Studio](https://nullhollow.github.io/zzz-measurements/studio.html) opens with the selected agent. Profile artwork links carry the chosen outfit into **Outfit Lab** or **Agent Pass**. The artwork views use the art manifest and game details. The separate measurement module loads when **Stat Tuner** or **Photo Finish** opens.

- **Stat Tuner** snaps to the nearest value on a centimetre scale. Pin an agent to keep a reference mark while exploring.
- **Outfit Lab** compares two looks using a slider or side by side. Choose **Make agent pass** to use the outfit on the right.
- **Agent Pass** prints the portrait and full outfit on opposite sides of a 2160 × 2688 PNG. The front uses eye position, face width and the visible silhouette to frame each portrait.
- **Photo Finish** orders four agents by the selected measurement. **Trace ranks** shows how their positions change across the five measurements. Ties share a rank.

The packer builds `docs/studio.html` and `docs/studio/` from `tools/studio.py`, `tools/studio.tmpl.html`, `tools/studio.css` and the modules under `tools/studio/`.

## Visual reference tools

Tools now includes a Height lineup and an illustrated Measurement guide. The lineup
uses effective-height bars, with ruler, 200 cm doorway and personal-height
references. Select up to eight agents and arrange them by height, faction or manual
order. Portraits identify agents and are deliberately not calibrated by their image
bounds. Selection, ordering and references travel in shared URL state.

The guide uses a schematic illustration and numbered controls, with text alternatives
on methodology pages. It explains measurement concepts rather than claiming to
reproduce the source's measuring process. The guide illustration was generated for
this site; character art remains attributed to HoYoverse.

Profiles include separately sourced agent facts and official profile links. Game
metadata lives in `tools/reference.json`; localized category names live in
`tools/reference_labels.json`. Missing gameplay fields are left unknown. Debut
versions are determined from the agent release date and cited version start dates.
These facts never enter measurement calculations or rankings.

The original artwork viewer works on profiles and inside the chart. It supports fit,
true 100% pixel view, zoom/pan, keyboard navigation, background choices and downloads.
`originals/` contains 81 unmodified source PNGs, totalling 117.3 MiB.
Full portraits, the artwork viewer and the poster editor use the matching master at its native resolution.
The service worker caches requested artwork by content hash, so a page update
can reuse identical images. SHA-256, dimensions, byte sizes and source URLs are recorded in the reference
manifest. Some source PNGs include backgrounds that are absent from curated previews.

To deliberately refresh the external references and originals, run
`python3 tools/fetch_reference.py`, review the changes, rebuild CJK font subsets if
needed, then pack and validate. The fetcher is never run by CI. It requests
`format=original`, verifies PNG format and source dimensions, and never resizes or
re-encodes the downloaded files. Original source quality varies; files are not
upscaled or reconstructed from the existing previews.

Owner-supplied originals retain their uploaded bytes and an `owner-upload` manifest
entry; the fetcher verifies their hashes and preserves them during a refresh.
Eldreda, Dracaene and Lindverne Sunbringer use their official portraits in
Sheet mode until separate measurement crops are available (`sheet_available: false`).

Shared implementation: `tools/visual_tools.js`, `tools/visual_tools.css`,
`tools/artwork.js` and `tools/reference.py`. Run `python3 tools/test_reference.py`
to verify original integrity, metadata coverage, static output and lineup behavior.

## Measurement settings

The Settings window groups cm/inches, UK/US/EU bra sizing, language and theme on
both interactive pages. It is also available from character and comparison dialogs. Preferences
are saved locally and included in shared URLs (`unit` and `cups`). The selected
cup system uses the corresponding source field without converting or inventing
sizes. Cards, tables, podium values, descriptions, comparisons, distributions and
the game follow that display preference. Rankings and UK cup filters keep their
original rules. Static profiles and exports retain all source sizing systems.

Theme defaults to **System**, following the browser's appearance and updating
when it changes. Saved **Light** or **Dark** choices override that default;
shared URLs preserve the preference as `th=system`, `th=light` or `th=dark`.
Profiles, methodology and fallback pages use the same palette and saved choice.
Without JavaScript, pages follow the browser through CSS. The shared palette and
early preference script live in `tools/theme.css` and `tools/theme.js`;
`tools/theme.py` inlines them during generation.

## Roster browsing

Search and filters appear before the collapsible Leaders section. Active filters
can be removed individually or cleared together. The roster table offers a column
picker, a pinned name column and one selected unit. Table sorting and columns are
shared as `ts=column:direction` and `cols=...`, and restore on reload and Back/Forward.
Missing values stay last in either direction. These controls live in `tools/roster.js`,
inlined by the HTML generator. Measurement help is available from
the toolbar and comparison row labels. Comparison dialogs can add or replace
characters directly, keeping the four-entry limit and existing winner rules.

## Compare

Every card has a labelled **Compare** pill inside its artwork. Pick 2–4 agents; the
tray explains the next step and enables **Compare** at two picks. The comparison
table uses larger values, shows direction arrows, and highlights the winner in
yellow for height, cup, waist (smaller), hips and thighs. Default sorting and the largest-cup podium use UK cup size. Confidence
badges are no longer shown; the raw field remains in the dataset exports.

The comparison dialog offers **Raw measurements** and **Height-adjusted** modes.
Height-adjusted mode shows bust, under-bust, waist, hips and thighs as
`circumference_cm / stature_cm × 100`, displayed as percentages to one decimal
place. Matching displayed values share the highlight, and missing measurements
stay unranked. Height, bra sizes and classes retain their values. This mode is
separate from roster rankings, filters, percentiles and podiums. The selected
mode is included in shared URLs as `basis=height`.

## Exploration tools

Comparisons show the selected unit only. The default rows focus on measurements
and ratios; source sizes, classes and profile commentary remain available under
**Rows and order**. Save up to 20 named comparison sets locally, including selected
rows/order, reference, raw/adjusted/scaled basis, target height, units and cup
system. The Saved comparisons window can reopen a group after navigation or reload,
and supports replacing a name, removal and undo. Local storage failures leave the
current comparison intact. CSV exports contain the visible canonical-character
rows and displayed reference differences, with English field names and explicit
units/basis. Temporary sandbox references and their reference differences are
omitted from exports. CSV text is quoted and protected against formula injection.

The comparison dialog also offers **Same height**: `circumference_cm / stature_cm × reference_height_cm`
(default 160 cm). This assumes uniform scaling and produces hypothetical equivalents,
not new measurements. Height itself retains its measured value. Choose visible rows,
reorder them, and select a reference character for signed differences. Adjusted
circumferences use percentage-point differences; raw and scaled differences use the
selected unit. Missing measurements stay unknown.

The separate **Tools** page (`tools.html`), linked from the page navigation, contains:

- **Distribution**: source cup-letter counts in the selected sizing system, using the
  existing UK order or grouped source-letter order for US/EU, and retaining
  full band-and-cup sizes in the value table. Equal cup letters do
  not imply equal volume. Numeric metrics use equal-width histograms and medians
  of the filtered roster. Comparison selections appear as markers; missing
  values and sandbox cup sizes are omitted. The Band × cup view counts supplied
  band-and-cup labels in a scrollable matrix. Select a bar or occupied matrix cell
  to view its characters and add them to comparison. Numeric bar selection uses
  the same histogram boundaries, including the maximum in the final bin.
- **Find similar figures**: raw or height-adjusted matching with per-metric weights
  from 0 to 100. Distances use the full canonical roster range for each metric,
  skip missing pairs, and renormalize the remaining weights. Default weights and
  static-profile matches retain the original rule. Zero shared weight gives no result.
  Type a name to select the reference. Expand a match to inspect each measured
  difference and its contribution to the total distance; this is not a probability.
- **Higher or Lower**: canonical character pairs with higher, lower and equal
  answers. Numeric rounds use displayed one-decimal values in the selected unit.
  Cup rounds use the existing UK letter-first, band-second score in every display
  system, including equal scores. After a guess, UK values appear as references
  when US/EU display labels are selected. Cup rounds are unaffected by length units
  or height adjustment. Scores stay in the page.
- **Figure sandbox**: fictional cm inputs that can join a comparison or serve as the
  matching reference. They never enter the roster, classes, percentiles, rankings,
  game rounds or exports. Optional blank circumferences stay unknown. Shared links
  include the fictional values and validated tool settings in the URL fragment.

`tools/analysis_math.py` and `tools/analysis.js` implement the same exploration math.
`tools/explorer.js`, `tools/settings.js` and `tools/explorer.css` are inlined by `build_html.py`; the shared
EN/JA/ZH copy in `tools/explorer_i18n.json` supplies both the interactive UI and static
methodology. The public measurement schema is unchanged. Old `#view=distribution`, `matches`,
`game` and `sandbox` links redirect to the Tools page with their state intact.
Tool section changes create browser-history entries; field edits replace the
current entry. A shared sticky container keeps tool navigation above its controls.
Navigation carries filters, comparison selections, units, theme and language between
pages. The packed site contains 55 entries, 220 profiles and 978 files (about 179.1 MiB).

## Measurement analysis

Tools → Analysis contains five connected views, with the same search, filters,
units and comparison selections. The view and its controls restore from shared
URLs. Measurement records, published rankings and Favourites Preferences keep
their existing definitions.

- **Relationships:** choose either axis from height, bust, under-bust, waist,
  hips and thighs, using raw or height-adjusted values. Pearson r and the optional
  least-squares line require three complete pairs and variance on both axes.
  Tap a point to inspect canonical values and add the agent to comparison.
- **Range finder:** six pairs of sliders and precise numeric limits use the
  existing raw-centimetre range filters, displayed in cm or inches. Bounds are
  inclusive. Missing required measurements do not match. Up to eight near
  matches show unmet requirements, ordered by their number and then normalized
  total shortfall. Search and categorical filters still apply.
- **Proportions:** bust/waist, hip/waist, thigh/hip and waist/height presets show
  unrounded-ratio distributions, medians, middle-50% ranges and ordered values
  alongside their component measurements.
- **Cup profiles:** source UK/US/EU cup letters and optional band labels select
  a group. Six rows show measurement medians, quartiles and valid counts. Full
  source sizes and estimate markers stay in the values table. Cup profiles are
  also linked from the existing cup-letter and band-by-cup distributions.
- **Figure patterns:** one line per agent across six fixed full-roster midrank
  percentile axes. Missing measurements break the line. Drag an axis vertically
  to set the shared raw range using interpolated quantiles; tap to clear it.
  Comparison picks and the inspected agent remain highlighted. On phones only
  the chart and wide data tables scroll horizontally.

The view sources are `tools/measurement_tools.js` and `.css`, inlined by the
HTML generator. Mathematics lives in the existing Python/JavaScript analysis
helpers. `python3 tools/test_analysis.py` covers paired statistics, ratio and
percentile parity, missing values, range boundaries and URL validation. All five
views and the methodology are localized in English, Japanese and Chinese.

## Favourites

`favourites.html` ranks the current roster in ordered SSS, S, A, B, C, D and E
tiers. Tier labels and number badges share the same colours: amber-gold, gold,
purple, blue, silver, grey and dark grey. Numbers can run across the board or
restart within each tier. Drag agents to insert before another portrait or append
to a tier; tapping an agent and selecting its tier works on phones. Earlier/later
controls adjust its position. Empty tiers remain available while editing.

Both agent pickers share the Measurements card presets and table sort orders.
The picker starts in alphabetical order and remembers the last choice on this
device. Sorting the picker preserves tier positions, poster slots and outfits.
The shared rules and menu labels live in `tools/roster_sort.js` and
`tools/roster_sort_i18n.json`.

Drafts and named boards are saved on the current device. Undo restores board
changes and removed saved boards. Copy link includes the title, author, ordered
slugs and numbering mode; a shared board takes precedence over the local draft.
Personal rankings never change measurement data or comparison state.

Export image creates a 2160 px wide JPG (maximum encoder quality) with content-driven height, localized
names, the optional title/author, tier colours and artwork credit. Preview uses the lossless PNG rendering of the same canvas. Empty tiers and unranked entries are
omitted. English names split within a word receive a hyphen. The canvas renders
at twice the layout resolution, using native portrait sources and the selected interface font.

**Top 5 poster** (`favourites.html#mode=poster`) creates a 3200 × 1600 JPG.
Choose five agents or import the first five from the tier list. Tap an agent
again in the picker to remove them. Selecting an agent activates their outfit
and zoom controls. Reordering moves those choices with the agent.
The poster shows alignment guides while dragging. They stay out of the export.
The poster uses a separate local draft. The editor and export share the same portrait master. The preview canvas tracks the display density.

The picker and poster use the game's attribute and specialty PNGs. The picker
also displays agent rank. `tools/agent_icons.json` records the source URLs of
the © HoYoverse artwork archived from the ZZZ Wiki under `images/agent_icons/`.

The renderer in `tools/poster.js` frames each cutout using `tools/poster_focus.json`.
Each entry gives the horizontal offset of the eyes from the image centre,
the eye line from the top, and the face width on a 320 px tall image.

Sources: `tools/favourites.tmpl.html`, `tools/favourites.js`,
`tools/favourites.css` and `tools/favourites_i18n.json`. The HTML generator reuses
the site's head, navigation and hero. Run `python3 tools/test_favourites.py` for
state transitions, URL round trips, locale coverage and build integration.

The **Preferences** summary uses only the first ten ranked agents in overall
tier/position order, independent of displayed numbering mode. With fewer than ten,
it uses all ranked agents and shows the actual sample size. Five compact rows
show medians for chest, waist, hips, thighs and effective height. Details show
middle-50% ranges, measured counts, existing tags and hand-pinned thigh provenance.
There is no Pass/Fail grouping or comparison, and entries below the top ten have
no effect on Preferences.

Cup statistics use the selected UK/US/EU source labels independently. Common cup
shows every tied mode with its count. Approximate mean cup averages cup-step
indices and rounds halfway values upward, ignoring band size. It is a mean of
label positions, not physical cup volume. UK uses the shared AA/A/B/C/D/DD/E/F/FF/
G/GG/H/HH progression. The US display follows this dataset's D/DD/DDD/DDDD/H/I/...
labels, accepting E/F/G as aliases for DD/DDD/DDDD; EU uses single-letter steps.
Missing or unsupported labels are excluded from the denominator; supplied
estimates remain marked. The chosen system is saved in the existing site-wide
cup preference and the shared URL, so switching named boards keeps that display
preference. Length medians remain centimetres.

**Include summary in JPG** exports the same compact top-ten statistics.
The mirrored algorithms are in `tools/analysis_math.py` and `tools/analysis.js`;
measurement data, existing cup rankings, distributions and export schemas retain
their definitions.

Run the regression and Python/JavaScript parity suite with Node.js available:

```bash
python3 tools/test_analysis.py
python3 tools/test_roster.py
python3 tools/test_theme.py
```

## Live calculations

The derived numbers used by the interactive chart are computed in the browser
from the raw centimetre values on every load: bust difference, all proportions,
roster percentiles, cup/height/waist/hip/thigh classes, shape, the podium, the
highlights and the comparison winners. There are no handwritten podium picks or
rank tables to update when a character is added.

Static profile pages and the JSON/CSV exports are generated by the build so they
also work without JavaScript. Adding a character therefore means adding a row to
`measurements3.3.csv`, adding the artwork, and running the normal pack/validate
commands; the build and the live page both recalculate from that row.

## Languages

The language switch in Settings changes the interface, character names and the
figure-read/profile copy between English, Japanese, Simplified Chinese and Traditional Chinese. Names are
the official localized names taken from the HoYoverse character pages (recorded in
`tools/localized_names.json`), not literal translations. The static profiles also
exist as crawlable pages at `/ja/characters/<slug>.html`,
`/zh/characters/<slug>.html` and `/zh-Hant/characters/<slug>.html`, with matching localized methodology pages and
`hreflang` alternates. The source/export fields stay in English.

`zh` keeps existing Simplified Chinese links. `zh-Hant` selects standard written
Traditional Chinese. `tools/traditional.py` compiles the shared interface and
profile prose at build time. Review new terms there and supply official names
and links in `tools/localized_names.json`. Stage and Studio include their own
four-language strings. Personal text such as poster signatures stays unchanged.

## Typography

The two editions share the language-specific stacks in `fonts/fonts.css`.
The browser checks installed names, then the matching webfont hosted by
[HoYoverse](https://zenless.hoyoverse.com/en-us/character?id=156728).
The locale is selected before layout so a Traditional Chinese page can
skip the English font download. The build never downloads these webfonts.

| Interface | Preferred face | Offline fallback |
| --- | --- | --- |
| English, 简体中文 | 印品鸿蒙体GBK | Existing Inpin subset and Noto Sans SC |
| 繁體中文 | 锐字云字库超粗黑简繁 | Noto Sans TC and Inter |
| 日本語 | MOT-Ro GSan Serif StdN B | Noto Sans JP and Inter |

The remote font URLs can change. After changing them check rendered faces and
test with the font host blocked. Font licences remain separate from the game
artwork. No licence is included for the external faces. See
`fonts/LICENSE-ZZZ-Hongmeng.txt` for the existing subset.

Rebuild the fallback font subsets with `tools/update_cjk_fonts.py` (requires
`fonttools[woff]` from `requirements.txt`). It subsets full OFL source files in memory
and preserves the existing font families and licences. Rebuild the
Inpin fallback subset from a licensed local source with:

```bash
python3 tools/pack_site.py
python3 tools/subset_zzz_font.py --font /path/to/ZZZ.ttf
python3 tools/pack_site.py
```

## Payload

The agent selector renders the 55 scrollable face tiles from lossless, native-pixel
WebP crops. Run `python3 tools/make_faces.py` after changing portraits or focus
points, outfit artwork or the ZZZ logos. This also builds 26 outfit previews
under `character_images/faces/` and two 400 px wide logo variants for the
interface. Outfit Lab fetches the two visible illustrations at full resolution.
The picker loads visible tiles on demand. It keeps additional source
pixels around each face so high-density screens can show a wider crop before
enlarging the source. The selected portrait also limits its zoom to source density.

The main selection view and the face tiles share the same framing references.
`tools/stage_art.json` records the four higher-detail cutouts, their hashes
and five framing adjustments. The eye line and face width are fractions of
the visible stage height. A separate reference point on the 320 px proof locates
the eyes in each image. The source for Kafka is the supplied `Kafka_ZZZ.png`.
The three other close-ups come from HoYoverse's desktop character art for
[Cecilia](https://zenless.hoyoverse.com/en-us/character?id=167498),
[Robin](https://zenless.hoyoverse.com/en-us/character?id=166651) and
[Evelyn](https://zenless.hoyoverse.com/en-us/character?id=127403).

Cards, tools, static profiles, galleries and poster previews use the display
master selected by `tools/reference.py`. Phoenix keeps her curated portrait and
the two full-resolution transparent outfit PNGs. The archive viewer still serves
the unmodified reference originals. Legacy sheet crops retain the source chart's
native resolution and are encoded losslessly. Poster and tier previews use PNG,
and the JPG download keeps its established filename and export dimensions.

Kafka’s measurements, source sizes and Sheet portrait come from the supplied
modelmetrics.net version 3.45 chart (`zzz3.45.webp`). The chart lists 170 cm,
UK 22FF, US 22H and EU 46I. `tools/extract_portraits.py` extracts her 260 × 497
lossless side view alongside the existing 3.3 crops. Official mode and the
original-art viewer retain `originals/kafka.png`. The original chart files
remain outside `docs/`.

Robin’s 156 cm height carries an asterisk on the same 3.45 sheet. The chart
does not specify a separate head height for her. Her sheet tile uses the native
side view. Her [official profile](https://zenless.hoyoverse.com/en-us/character?id=166651)
supplies both PNGs. [HoYoWiki](https://wiki.hoyolab.com/pc/zzz/entry/1229?lang=en-us)
lists her faction as Unknown Realm, and the [3.4 announcement](https://zenless.hoyoverse.com/en-us/news/167562)
confirms her S rank, Ether attribute and Defense specialty.

The 3.45 chart shows Lucy, Vivian and Belle in their alternate outfits.
Their standard rows remain separate. Jane uses Nocturne of Light. Preserve
each size label as printed even when the three systems differ from the
chart’s general conversion key. Approximate labels keep the ≈ marker.

## Data model

One row per character in `measurements3.3.csv`. `tools/meta.json` documents every
derived field, carries the schema version and the data date.

Eldreda Sunbringer uses the supplied 3.4 CSV row for Eldreda. Her height is
176 cm excluding horns and footwear. The sheet supplies UK 22GG, US 22J and
EU 46L. `record_sources` in
`tools/meta.json` supplies per-record provenance, source precision and missing-sheet
metadata. Exports preserve the labels and identify the estimated sizing systems.

* **Standard model is canonical**, except **Jane Doe**: her canonical entry uses the
  measured Nocturne of Light outfit. Other measured outfits are separate `skin`
  records; art-only outfits never touch a number.
* **`stature_cm`** is the comparison height shown in the UI as **Height**. It equals the charted height unless
  the chart counts an appendage (Miyabi's ears), where it uses head height.
  The 3.3 sheet dropped the optional effective-height column, so Miyabi's 152.1 cm
  head height is kept in `STATURE_OVERRIDE` in `tools/build_data.py`.
* **Shape** uses bust, waist and hips: Hourglass needs bust/waist and hip/waist ≥1.45
  with bust and hips within 15%; Straight is flare <1.30 or a bust–hip mismatch >25%;
  the rest is Balanced. The sharpest-hourglass score is flare × bust–hip balance.
* **Cup ranking** follows UK cup progression: D < DD < E < F < FF < G < GG < H < HH < J < JJ.
  Band breaks ties within the same cup. Shared Python/JavaScript scoring in
  `analysis_math.py` / `analysis.js` supplies the roster, podium, comparisons,
  distributions and game. Cup summaries use counts and the most common category;
  numerical averages and medians apply only to measurement values.
* **Localized names and profiles** are stored as `name_ja`, `name_zh`, `desc_ja_cm`,
  `desc_ja_in`, `desc_zh_cm`, `desc_zh_in`, `read_ja`, `read_zh`, `tags_ja`, `tags_zh`
  and `notes_ja`/`notes_zh`. The names come from `tools/localized_names.json`, which
  records the official HoYoverse source for each character.
* **Confidence** values remain in the dataset exports as provenance; the UI no longer renders confidence badges.
* Percentiles are roster percentiles of the raw centimetre value; height uses `stature_cm`.

## Validation

`tools/validate.py` checks arithmetic and conversions, class/percentile consistency,
every referenced asset, character pages, JSON-LD, the sitemap, the service worker,
`docs/` hygiene and every local `href`/`src`. CI runs the build, the validator and a
reproducibility diff on each push.

## Deploy

GitHub Pages serves `main` / `docs`. Full instructions and the URL switch are in
[DEPLOY.md](DEPLOY.md).

## Rights

Measurements compiled from [modelmetrics.net](https://modelmetrics.net). Character
artwork is © HoYoverse, shown via the ZZZ Fandom wiki as fair use. See the footer and
methodology page for the exact wording. Do not relicense the artwork.
