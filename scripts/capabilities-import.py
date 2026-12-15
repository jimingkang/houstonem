"""Import the "HEM capabilities" pages into the site.

Usage: python3 scripts/capabilities-import.py "<folder with the HEM capabilities pages>" public/capabilities

Each page becomes public/capabilities/<page>.json (title, lede, facts, hero figure and
its sections as HTML). Links between pages are rewritten to /capabilities/<slug>, and
img/ paths to /images/capabilities/src/ (copy the img folder there).
"""
import json, os, re, sys
from bs4 import BeautifulSoup, Comment
SRC = sys.argv[1]; OUT = sys.argv[2]
os.makedirs(OUT, exist_ok=True)
# artifact page -> site link target
LINK = {'sem-eds':'sem','tem':'tem-hrtem','ftir':'ftir','raman':'raman','nmr':'nmr','xps':'xps',
 'fluorescence-spectrometry':'fluorescence-spectrometry','xrd':'xrd','xrf':'xrf','gc-ms':'gc-ms','lc-ms':'lc-ms',
 'gpc':'gpc','ht-gpc':'ht-gpc','hardness':'hardness-metals','icp-oes':'icp-oes','icp-ms':'icp-ms',
 'ion-chromatography':'ion-chromatography','chons':'chons-leco','spark-oes':'spark-oes','deposits':'deposits',
 'tga':'tga','tga-ms':'tga-ms','dsc':'dsc','bet':'bet','mercury-porosimetry':'mercury-porosimetry',
 'phase-analysis':'phase-analysis','sem-psd':'sem-image-psd','psd':'laser-psd','shore-hardness':'shore-hardness',
 'polymer-mechanical':'polymer-mechanical','dma':'dma','metallurgical-failure':'metallurgical-failure-analysis',
 'polymer-failure':'polymer-failure-analysis','spectroscopy':'molecular-spectroscopy',
 'chromatography':'chromatography-mass-spectrometry','elemental':'elemental-analysis',
 'thermal':'thermal-physical-chemistry','polymers':'polymers-composites'}
CAT = {'MM':'microscopy-microanalysis','MS':'molecular-spectroscopy','XO':'xray-optical-scanning',
 'CM':'chromatography-mass-spectrometry','ME':'metallurgical-mechanical','EA':'elemental-analysis',
 'TP':'thermal-physical-chemistry','PP':'particle-phase-analysis','PC':'polymers-composites','FR':'failure-reliability-quality'}
def fix(node):
    for s in node.find_all(['script','style','link']): s.decompose()
    for c in node.find_all(string=lambda t: isinstance(t, Comment)): c.extract()
    for a in node.find_all('a', href=True):
        h = a['href']
        m = re.match(r'^([a-z0-9-]+)\.html(#.*)?$', h)
        if m:
            stem, frag = m.group(1), m.group(2) or ''
            if stem == 'index':
                cat = CAT.get(frag[1:]) if frag else None
                a['href'] = '/capabilities' + ('#' + cat if cat else '')
            elif stem == 'outreach':
                a['href'] = '/outreach'
            elif stem in LINK:
                a['href'] = '/capabilities/' + LINK[stem] + frag
            else:
                a['href'] = '/capabilities'
        elif h.startswith('http'):
            a['target'] = '_blank'; a['rel'] = 'noopener'
    for im in node.find_all('img', src=True):
        if im['src'].startswith('img/'):
            im['src'] = '/images/capabilities/src/' + im['src'][4:]
        im['loading'] = 'lazy'; im['decoding'] = 'async'
    for tbl in node.select('table.stack'):
        heads = [th.get_text(' ', strip=True) for th in (tbl.find('tr').find_all(['th','td']) if tbl.find('tr') else [])]
        for tr in tbl.find_all('tr')[1:]:
            i = 0
            for td in tr.find_all('td'):
                if i < len(heads): td['data-l'] = heads[i]
                i += int(td.get('colspan', 1))
    return node
def inner(node): return ''.join(str(c) for c in node.contents).strip()
for f in sorted(os.listdir(SRC)):
    if not f.endswith('.html') or f == 'index.html': continue
    stem = f[:-5]
    soup = BeautifulSoup(open(os.path.join(SRC, f), encoding='utf-8').read(), 'html.parser')
    labels = {a['href'][1:]: a.get_text(strip=True) for a in soup.select('nav.links a[href^="#"]')}
    hero = soup.select_one('.hero')
    page = {'source': stem, 'title': soup.find('h1').get_text(' ', strip=True) if soup.find('h1') else stem}
    if hero:
        fix(hero)
        crumb = hero.select_one('.crumb'); page['crumb'] = crumb.get_text(strip=True) if crumb else ''
        lede = hero.select_one('.lede'); page['lede'] = lede.get_text(' ', strip=True) if lede else ''
        facts = hero.select_one('.facts'); page['facts'] = str(facts) if facts else ''
        fig = hero.find('figure'); page['figure'] = str(fig) if fig else ''
        # anything else in the hero text column besides h1/crumb/lede/facts
        extra = []
        col = hero.find('div')
        if col:
            for el in col.find_all(recursive=False):
                if el.name == 'h1' or (el.get('class') and set(el['class']) & {'crumb','lede','facts'}): continue
                extra.append(str(el))
        page['heroExtra'] = ''.join(extra)
    secs = []
    for sec in soup.select('section.band[id]'):
        sid = sec['id']
        if sid in ('related',) or 'hero' in (sec.get('class') or []): continue
        fix(sec)
        h2 = sec.find('h2')
        title = h2.get_text(' ', strip=True) if h2 else labels.get(sid, sid.replace('-', ' ').title())
        if h2: h2.decompose()
        wrap = sec.find('div', class_='wrap') or sec
        secs.append({'id': sid, 'title': title, 'nav': labels.get(sid, title), 'html': inner(wrap)})
    page['sections'] = secs
    foot = soup.find('footer')
    page['credit'] = foot.get_text(' ', strip=True) if foot else ''
    json.dump(page, open(os.path.join(OUT, stem + '.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print(stem, len(secs), sum(len(s['html']) for s in secs))
