"""Stamp a fresh version on every script and stylesheet in index.html.

Browsers (and GitHub Pages) cache files for a few minutes. Running this before a push
gives every file a new ?v= so phones load the update right away:

    python stamp-version.py
"""
import pathlib, re, time, json

root = pathlib.Path(__file__).parent
v = time.strftime('%Y%m%d%H%M%S')
mods = sorted(p.relative_to(root).as_posix() for p in (root / 'js').rglob('*.js'))
imports = {f'./{m}': f'./{m}?v={v}' for m in mods}
importmap = '<script type="importmap">' + json.dumps({'imports': imports}, indent=1) + '</script>'

html = (root / 'index.html').read_text(encoding='utf-8')
html = re.sub(r'<script type="importmap">.*?</script>', lambda _: importmap, html, flags=re.S)
html = re.sub(r'css/style\.css(\?v=\d+)?', f'css/style.css?v={v}', html)
html = re.sub(r'<script type="module" src="[^"]*"></script>', f'<script type="module" src="./js/app.js?v={v}"></script>', html)
(root / 'index.html').write_text(html, encoding='utf-8')
print('stamped version', v, 'on', len(mods), 'modules')
