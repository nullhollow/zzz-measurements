# Deploying ZZZ Female Measurements

The published files live in **`docs/`** — the roster and tools pages, 220 static
character pages (55 agents × English/Japanese/Simplified Chinese/Traditional Chinese), four
methodology/FAQ pages, the dataset exports, WebP artwork, bundled fonts, icons, the
service worker and the crawler files. Nothing else in the repository is served.

```
docs/
  index.html               interactive chart (55 cards pre-rendered)
  tools.html               distributions, matching, game, sandbox, lineup and guide
  favourites.html          personal tier rankings and shareable JPG export
  studio.html, studio/     Stat Tuner, Outfit Lab, Photo Finish and Agent Pass
  stage.html, stage/       Stage, Lookbook, Detail and lenticular Agent Pass
  colours.html             agent palette
  methodology.html         method, classes, FAQ
  characters/*.html        55 English profiles
  ja/, zh/, zh-Hant/       localized profiles + methodology
  data/                    measurements.json · measurements.csv · schema.json
  offline.html             service-worker fallback
  sw.js                    versioned cache
  manifest.webmanifest     PWA metadata (incl. maskable icon)
  404.html                 absolute-base not-found page
  robots.txt sitemap.xml .nojekyll
  og.png favicon.* icon-*.png
  phoenix_*.png             two native transparent outfit masters
  fonts/                   23 woff2 + fonts.css + OFL/licence notes (local)
  originals/               81 source-original PNGs, loaded on demand
  images/                  52 sheet crops + measurement guide + 20 agent icons + 2 supplied logos + 2 UI variants + 4 stage cutouts
  character_images/        59 portraits + 26 outfit renders + responsive thumbs/ + 55 native face crops + 26 outfit previews
```

≈ **978 files / 179.1 MiB**.

## 1. Set the URL

`canonical`, Open Graph, the sitemap and the service worker all use the deployed
address. Re-pack with the real one (the default is the current Pages URL):

```bash
python3 tools/pack_site.py --site-url https://<account>.github.io/<repo>/
```

## 2. Publish on GitHub Pages

**Auth on this machine:** there is no SSH key, so `git@github.com:...` remotes are
refused. The `gh` CLI is installed and authenticated (currently as **`yangandi114`**,
token scopes include `repo`), and `gh auth setup-git` has wired that token into git
for HTTPS. Keep the remote on HTTPS:

```bash
git remote set-url origin https://github.com/<account>/zzz-measurements.git
```

Create the repo and push in one step:

```bash
gh repo create zzz-measurements --public --source=. --push
```

If the site should live under a **different account** than the one `gh` is logged
into (for example `nullhollow`), either switch accounts first:

```bash
gh auth login
gh repo create zzz-measurements --public --source=. --push
```

or create the empty repo on github.com with that account, add `yangandi114` under
**Settings → Collaborators → Add people** with *Write* access, then:

```bash
git remote set-url origin https://github.com/<account>/zzz-measurements.git
git push -u origin main
```

Then on GitHub: **Settings → Pages → Build and deployment → Deploy from a branch →
`main` / `docs`**. The site appears within a minute.

## 3. Rebuild and validate

```bash
python3 tools/pack_site.py            # full pipeline + docs/
python3 tools/validate.py             # data, assets, links, JSON-LD, crawler files
```

`pack_site.py` runs, in order:

1. `build_data.py` — `measurements3.3.csv` → `tools/data.json`
2. `describe.py` — generated profile text (cm + in)
3. `build_html.py` generates the roster, tools and favourites pages.
4. `studio.py` and `stage.py` pack Studio, Stage and the colour gallery. The packer copies the shared assets.
5. `build_pages.py` generates character pages, methodology, exports and the offline page.
6. The packer writes the service worker, sitemap, manifest and 404 page, then checks local links.

Useful flags: `--no-rebuild` packs the current `index.html`; `--out DIR` writes
somewhere else.

Asset-only steps (outputs are committed):

```bash
python3 tools/refetch_images.py   # official portraits at 1280 px tall (network)
python3 tools/make_thumbs.py      # 320/640 WebP and 320/640/1024/1280 AVIF
python3 tools/make_faces.py       # lossless native-density picker crops
python3 tools/make_favicon.py     # SVG, ICO, PWA + maskable icons
python3 tools/make_og.py          # 1200×630 social card (needs Chrome)
```

## Publishing ZZZ Agents

The public `nullhollow/zzz` repository serves the root of `main` at
<https://nullhollow.github.io/zzz/>. It has independent history. Keep this repository's
source, CSV, `docs/`, working files and Actions workflows out of that destination.

1. Run `python3 tools/pack_site.py --edition agents --out build/zzz` with a fresh output
   path. The production URL is the default for this edition. Use the pinned Pillow and Node.js
   versions from CI. Inspect the generated site under the `/zzz/` path before publishing.
2. Compare the build to the separate deployment checkout and sync only generated files.
   Check the file list for obsolete assets, review the diff and publish only after approval.
3. Follow the Pages build for `nullhollow/zzz` and verify the public roster, localized profiles,
   gallery, Studio and offline reload. The only runtime dependency on the other site is the
   existing `fonts/ZZZ-Hongmeng-web.woff2` URL. Verify it loads without copying it into `zzz`.

The default pack command and `--edition measurements` still build `docs/` for the original site.

Both editions use the public font URLs in `fonts/fonts.css` for the selected language.
The service worker preloads local fallbacks. Verify the rendered family after
deployment and check offline behaviour if upstream files change.

## 4. CI

`.github/workflows/ci.yml` runs on every push/PR:

* installs `requirements.txt`
* builds and packs the site
* runs `tools/validate.py`
* fails if the rebuild differs from the committed `docs/`, `index.html`, `tools.html`,
  `favourites.html` or `tools/data.json` (reproducibility check)
* uploads `docs/` as an artifact

So: build locally, commit `docs/`, push. If CI reports a diff, run the same
`pack_site.py --site-url ...` command and commit the result.

## What ships and what does not

| shipped | left out (dev only) |
|---|---|
| `index.html`, character pages, methodology, data exports, service worker | `tools/` (pipeline, data.json, templates) |
| all WebP artwork + thumbs, fonts, icons, OG card | `measurements3.3.csv` (source sheet) |
| `robots.txt`, `sitemap.xml`, `manifest.webmanifest`, `404.html`, `offline.html`, `.nojekyll` | `zzz3.3.webp` and `zzz3.45.webp` (source contact sheets), `bug/` |
| | `visual-center-demo.html` + `visual-masks.js` (alignment lab), `ui-proposal.html` |

`pack_site.py` deletes everything else in `docs/` on purpose, but preserves
search-console verification files (`google*.html`, `BingSiteAuth.xml`, `yandex_*.html`).

## SEO & sharing

* per-character `<title>`, description, canonical and Open Graph tags
* JSON-LD: `WebSite`, `WebPage`, `Dataset` (with `dateModified`, `distribution`,
  `measurementTechnique`, rights), `ItemList`, `ProfilePage` + `Person`,
  `BreadcrumbList`, `FAQPage`
* 220 static profile pages (EN/JA/zh-Hans/zh-Hant) plus four methodology pages in the sitemap
* a `<noscript>` table and 55 pre-rendered cards, so crawlers and no-JS visitors get
  every measurement
* local Inpin Hongmengti with CJK glyph fallbacks, full-resolution display masters, on-demand face crops and lazy loading below the fold
* shareable URL state (filters, sort, view, unit, language, comparison, open character)
* official localized character names from the HoYoverse pages, stored in
  `tools/localized_names.json`

## Troubleshooting

| symptom | cause / fix |
|---|---|
| `missing artwork` from `build_html.py` | run `python3 tools/make_thumbs.py`; check `character_images/` |
| `broken local reference` | a page links to a file the pack does not copy; fix the source, not `docs/` |
| CI reproducibility diff | `docs/` was not rebuilt after a data/template change |
| 404 assets break on nested URLs | `404.html` must keep its `<base href="...">` |
| pages show old copy | GitHub Pages caches for ~10 min; hard-refresh or check the Actions run |
