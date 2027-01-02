"""Build the GitHub Pages index.html from the Claude artifact's index.html.

The artifact page runs inside Claude's dashboard frame (fonts served from /_blob/..., theme variables and
d3 given by the frame). GitHub Pages runs it with runtime.js instead, so this wraps the same markup with a
stand-alone <head> (d3, local fonts, theme variables) and loads runtime.js before the dashboard scripts.

  python3 tools/build_pages.py <artifact index.html>   → writes ./index.html
"""
import re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
src = Path(sys.argv[1]).read_text(encoding='utf-8')
src = re.sub(r'<meta name="dash-[^"]+"[^>]*>\n', '', src)
fonts = ['sarabun-thai-400-normal', 'sarabun-thai-600-normal', 'sarabun-latin-400-normal', 'sarabun-latin-600-normal']
blobs = re.findall(r"url\('/_blob/[0-9a-f]+'\)", src)
assert len(blobs) == 4, blobs
for b, f in zip(blobs, fonts):
    src = src.replace(b, "url('fonts/%s.woff2')" % f, 1)
head = '''<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>iPhone Jan 27</title>
<script src="https://cdn.jsdelivr.net/npm/d3@7/dist/d3.min.js"></script>
<style>
:root {
  --color-fg: #1f1f1f; --color-fg-muted: #6b6b6b; --color-bg: #ffffff; --color-panel: #ffffff; --color-border-line: #e7e7e7;
  --color-ok: #1f8a55; --color-warn: #c98a00; --color-bad: #0071e3;
  --cds-font-size-caption: 12px; --cds-font-size-body: 14px; --cds-font-size-heading: 17px; --cds-font-size-title: 26px; --cds-font-weight-medium: 600;
  --cds-gap-xs: 4px; --cds-gap-sm: 8px; --cds-gap-md: 12px; --cds-gap-lg: 20px; --cds-gap-xl: 28px;
  --cds-pad-xs: 4px; --cds-pad-sm: 8px; --cds-pad-md: 12px; --cds-pad-lg: 20px; --cds-pad-xl: 28px; --cds-radius: 8px;
  --cds-text-secondary: #666; --cds-chart-grid: #eeeeee; --cds-chart-axis: #cccccc;
  --cds-surface-popover: #ffffff; --cds-border: #e2e2e2; --cds-shadow-popover: 0 6px 20px rgba(0,0,0,.12);
}
body { margin: 0; background: #f5f5f7; color: var(--color-fg); }
#dash-root { max-width: 1400px; margin: 0 auto; padding: 20px; }
.dash-select { font: inherit; font-size: var(--tk-body); padding: 6px 30px 6px 10px; border: 1px solid var(--color-border-line); border-radius: var(--cds-radius); background-color: #fff; color: var(--color-fg); }
</style>
'''
a, b = src.split('</style>', 1)
body, scripts = b.rsplit('<script src="tk_calc.js"></script>', 1)
out = head + a + '</style>\n</head>\n<body>\n<div id="dash-root">' + body.rstrip() + '\n</div>\n<script src="runtime.js"></script>\n<script src="tk_calc.js"></script>' + scripts.rstrip() + '\n</body>\n</html>\n'
(ROOT / 'index.html').write_text(out, encoding='utf-8')
print('index.html', len(out))
