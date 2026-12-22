from pathlib import Path
from html.parser import HTMLParser
import re, subprocess

ROOT = Path(__file__).resolve().parents[1]
html = (ROOT / 'index.html').read_text()
css = (ROOT / 'styles.css').read_text()
js = ROOT / 'app.js'

class Audit(HTMLParser):
    def __init__(self):
        super().__init__(); self.ids=[]; self.links=[]; self.buttons=0; self.sections=[]
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if 'id' in a: self.ids.append(a['id'])
        if tag == 'a' and 'href' in a: self.links.append(a['href'])
        if tag == 'button': self.buttons += 1
        if tag == 'section' and 'id' in a: self.sections.append(a['id'])

a=Audit(); a.feed(html)
assert len(a.ids) == len(set(a.ids)), 'duplicate HTML ids'
assert a.buttons >= 10, 'interactive controls missing'
assert all(h.startswith(('mailto:','https://','#','assets/','papers/')) for h in a.links), 'unexpected link scheme'
assert all(h[1:] in a.ids for h in a.links if h.startswith('#')), 'broken in-page anchor'
assert len(re.findall(r'class="achievement-choice', html)) == 7, 'expected seven achievement artefacts'
assert all(x in html for x in ['Code-O-Bingo','Quiz Quest','Ideathon 2024','OE-Cipher','PSG HackSphere','Breach II: HackTheWorld','AXIOS 2024'])
assert 'googleapis.com' not in html and 'googletagmanager' not in html, 'unexpected third-party runtime'
assert 'certificate' in (ROOT/'README.md').read_text().lower(), 'privacy note missing'
assert html.count('Explore repository ↗') == 5, 'all five projects must appear exactly once'
assert html.count('class="paper-lab') == 4, 'four research explainers must appear'
assert all(f'data-pdf="{name}.pdf"' in html for name in ['mint','cat-sr','defence','spear']), 'all four PDF slots must be present'
assert '<h3>CAT-SR</h3><p class="paper-subtitle">Cross-Market Attention Transfer for Seller Recommendations</p>' in html
assert 'Paper ID 157' in html
assert 'ambient-canvas' in html and 'ambient-canvas' in (ROOT/'app.js').read_text(), 'interactive ambient field missing'
assert 'https://github.com/EgoisticPotato' in html and 'https://www.linkedin.com/in/mehuldinesh/' in html and 'mailto:mehul.dinu@gmail.com' in html, 'contact links missing'
assert 'aria-pressed="true">Pause motion' in html, 'auto-rotate must be enabled by default'
assert (ROOT/'papers'/'README.md').exists(), 'paper drop folder missing'
assert (ROOT/'assets'/'resume'/'Mehul_Dinesh_Resume.pdf').exists(), 'engineering resume missing'
assert (ROOT/'assets'/'resume'/'Mehul_Dinesh_MUN_Resume.pdf').exists(), 'MUN resume missing'
# Basic CSS block balance catches truncated stylesheets.
assert css.count('{') == css.count('}'), 'unbalanced CSS blocks'
# JavaScript syntax check.
subprocess.run(['node','--check',str(js)],check=True,capture_output=True,text=True)
print(f'PASS: {len(a.ids)} unique IDs, {len(a.sections)} sections, {a.buttons} buttons, 7 artefacts, valid anchors, balanced CSS, valid JS syntax, no third-party runtime')
