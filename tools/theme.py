"""Inline the shared palette and pre-paint preference on every generated page."""
import re
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
THEME_JS = (TOOLS / 'theme.js').read_text()
PALETTE = (TOOLS / 'theme.css').read_text()


def language_init(*, query=False, saved=True):
    """Set the initial language before layout can request an unused display face."""
    location = 'location.search' if query else 'location.hash.slice(1)'
    fallback = "if(!lang)try{lang=localStorage.getItem('zzz-lang');}catch{}\n  " if saved else ''
    return f"""(()=>{{
  let lang=new URLSearchParams({location}).get('lang');
  {fallback}if(['en','ja','zh','zh-Hant'].includes(lang))document.documentElement.lang=lang;
}})();"""


def adaptive_css(css, prefix=''):
    """No-JavaScript pages also follow the browser unless a theme is explicit."""
    css = PALETTE.replace('__LOGO_PREFIX__', prefix) + css
    light = re.findall(r'html\[data-theme="light"\][^{}]*\{[^{}]*\}', css)
    fallback = '\n'.join(rule.replace('html[data-theme="light"]', 'html:not([data-theme])')
                         for rule in light)
    return css + '\n@media(prefers-color-scheme:light){\n' + fallback + '\n}'
