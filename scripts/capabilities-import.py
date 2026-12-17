"""Import the "HEM capabilities" pages into the site.

Usage: python3 scripts/capabilities-import.py "<HEM capabilities folder>" .

The folder's site.js is the authority for the categories, their order and their items.
This script writes:
  public/capabilities/<page>.json         one per page (title, lede, facts, hero, sections)
  public/images/capabilities/src/         the folder's img/ (replaced)
  public/media/capabilities/              the folder's media/ (videos, replaced)
  src/app/data/capability-sources.ts      the catalog index, page sources and overviews
Links between pages are rewritten to /capabilities/<slug>.
"""
import json, os, re, shutil, sys
from bs4 import BeautifulSoup, Comment

SRC, ROOT = sys.argv[1], sys.argv[2]
OUT = os.path.join(ROOT, 'public/capabilities')

# Page file -> site slug, for pages whose site slug predates the import (keeps old links working).
# Pages not listed use their file name as slug.
SLUG = {'tem': 'tem-hrtem', 'optical-microscopy': 'optical-3d-microscopy', 'confocal': 'confocal-microscopy',
 'radiography': 'xray-radiography', 'ct': 'ct-microct', '3d-scanning': 'blue-light-3d-scanning',
 'py-gc-ms': 'pyrolysis-gc-ms', 'maldi': 'maldi-tof', 'hardness': 'hardness-metals', 'tensile': 'tensile-metals',
 'mic': 'microbiological-mic', 'chons': 'chons-leco', 'sem-psd': 'sem-image-psd', 'sem-eds-particles': 'sem-eds-particle',
 'psd': 'laser-psd', 'static-image-analysis': 'static-image-laser', 'dynamic-image-analysis': 'dynamic-image-laser',
 'metallurgical-failure': 'metallurgical-failure-analysis', 'polymer-failure': 'polymer-failure-analysis',
 'corrosion': 'corrosion-analysis', 'coatings': 'coating-analysis', 'pdc-cutters': 'drilling-cutters',
 'contamination': 'contaminant-analysis', 'geological-core': 'geological-core-analysis',
 'forensic': 'forensic-litigation', 'quality': 'quality-investigations'}
# site.js category id -> site category slug
CAT = {'MM': 'microscopy-microanalysis', 'MS': 'molecular-spectroscopy', 'XO': 'xray-optical-scanning',
 'CM': 'chromatography-mass-spectrometry', 'ME': 'metallurgical-mechanical', 'EA': 'elemental-analysis',
 'TP': 'thermal-physical-chemistry', 'PP': 'particle-phase-analysis', 'DW': 'deposits-water-chemistry',
 'FR': 'failure-reliability-quality', 'PC': 'polymers-composites', 'BF': 'biofuel-analysis',
 'BA': 'battery-materials', 'SC': 'semiconductor-industry'}
GROUP = {'FM': 'frontier-materials'}

# ---- site map ----
js = open(os.path.join(SRC, 'site.js'), encoding='utf-8').read()
cats = []
for m in re.finditer(r"\{id:'([A-Z]+)',(?:grp:'([A-Z]+)',)?name:'([^']+)',short:'([^']+)',sum:'([^']+)',items:\[(.*?)\]\}", js, re.S):
    cid, grp, name, short, summ, body = m.groups()
    items = re.findall(r"\['([A-Z]+\d+)','([^']+)','([^']+)\.html',[01]\]", body)
    cats.append(dict(id=cid, grp=grp, name=name, short=short, sum=summ[:-5], items=items))
groups = [dict(zip(('id', 'name', 'short', 'sum'), g)) for g in
          re.findall(r"\{id:'([A-Z]+)',name:'([^']+)',short:'([^']+)',page:'[^']+',sum:'([^']+)\.html'\}", js)]

PAGE = {}  # page file -> site path under /capabilities
for c in cats:
    if c['id'] == 'O': continue
    for iid, title, f in c['items']:
        if iid.endswith('0') and re.fullmatch(r'[A-Z]+0', iid) and len(c['items']) > 1:
            PAGE[f] = CAT[c['id']]  # category overview
        else:
            PAGE[f] = SLUG.get(f, f)
for g in groups: PAGE[g['sum']] = GROUP[g['id']]
ANCHOR = {c['id']: CAT[c['id']] for c in cats if c['id'] in CAT}
ANCHOR.update(GROUP)

def fix(node):
    for s in node.find_all(['script', 'style', 'link']): s.decompose()
    for c in node.find_all(string=lambda t: isinstance(t, Comment)): c.extract()
    for a in node.find_all('a', href=True):
        h = a['href']
        m = re.match(r'^([a-z0-9-]+)\.html(#.*)?$', h)
        if m:
            stem, frag = m.group(1), m.group(2) or ''
            if stem == 'index':
                cat = ANCHOR.get(frag[1:]) if frag else None
                a['href'] = '/capabilities' + ('#' + cat if cat else '')
            elif stem == 'outreach':
                a['href'] = '/outreach'
            elif stem in PAGE:
                a['href'] = '/capabilities/' + PAGE[stem] + frag
            else:
                a['href'] = '/capabilities'
        elif h.startswith('http'):
            a['target'] = '_blank'; a['rel'] = 'noopener'
    for el in node.find_all(['img', 'video', 'source']):
        for attr in ('src', 'poster'):
            v = el.get(attr)
            if not v: continue
            if v.startswith('img/'): el[attr] = '/images/capabilities/src/' + v[4:]
            elif v.startswith('media/'): el[attr] = '/media/capabilities/' + v[6:]
        if el.name == 'img': el['loading'] = 'lazy'; el['decoding'] = 'async'
    for tbl in node.select('table.stack'):
        heads = [th.get_text(' ', strip=True) for th in (tbl.find('tr').find_all(['th', 'td']) if tbl.find('tr') else [])]
        for tr in tbl.find_all('tr')[1:]:
            i = 0
            for td in tr.find_all('td'):
                if i < len(heads): td['data-l'] = heads[i]
                i += int(td.get('colspan', 1))
    return node

def scope_css(css, prefix='.cap-rich .rich'):
    """Prefix every selector of a page's own <style> so it only reaches that page's content."""
    out, i = [], 0
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    while i < len(css):
        j = css.find('{', i)
        if j < 0: break
        head = css[i:j].strip()
        if head.startswith('@media') or head.startswith('@supports'):
            depth, k = 1, j + 1
            while depth and k < len(css):
                depth += {'{': 1, '}': -1}.get(css[k], 0); k += 1
            out.append(head + '{' + scope_css(css[j + 1:k - 1], prefix) + '}'); i = k; continue
        k = css.find('}', j)
        body = css[j + 1:k]
        if head.startswith('@'):
            out.append(head + '{' + body + '}')
        else:
            sels = []
            for sel in head.split(','):
                sel = sel.strip()
                sel = re.sub(r'^(html|body|:root)\b\s*', '', sel)
                sels.append(prefix + (' ' + sel if sel else ''))
            out.append(','.join(sels) + '{' + body + '}')
        i = k + 1
    return re.sub(r'font-family:\s*Spectral[^;}]*', 'font-family:inherit', ''.join(out))

def inner(node): return ''.join(str(c) for c in node.contents).strip()

def first_sentence(s):
    m = re.match(r'(.+?[.!?])(\s|$)', s)
    return m.group(1) if m else s

# ---- pages ----
shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
pages = {}
for f in sorted(os.listdir(SRC)):
    if not f.endswith('.html') or f == 'index.html': continue
    stem = f[:-5]
    soup = BeautifulSoup(open(os.path.join(SRC, f), encoding='utf-8').read(), 'html.parser')
    if soup.find('meta', attrs={'http-equiv': 'refresh'}): continue  # forwarding page
    css = ''.join(st.get_text() for st in soup.head.find_all('style')) if soup.head else ''
    banner = soup.select_one('body > .banner')
    labels = {a['href'][1:]: a.get_text(strip=True) for a in soup.select('nav.links a[href^="#"]')}
    hero = soup.select_one('.hero')
    if not hero:  # pages whose first band (no id) is the hero
        first = next((b for b in soup.select('section.band') if not b.get('id') and b.find('h1')), None)
        hero = first and (first.find('div', class_='wrap') or first)
    page = {'source': stem, 'title': soup.find('h1').get_text(' ', strip=True) if soup.find('h1') else stem,
            'crumb': '', 'lede': '', 'facts': '', 'figure': '', 'heroExtra': '',
            'banner': str(fix(banner)) if banner else '', 'css': scope_css(css)}
    if hero:
        fix(hero)
        crumb = hero.select_one('.crumb'); page['crumb'] = crumb.get_text(strip=True) if crumb else ''
        lede = hero.select_one('.lede'); page['lede'] = lede.get_text(' ', strip=True) if lede else ''
        facts = hero.select_one('.facts'); page['facts'] = str(facts) if facts else ''
        fig = hero.find('figure'); page['figure'] = str(fig) if fig else ''
        extra = []
        h1 = hero.find('h1')
        col = h1.parent if h1 else None
        if col:
            for el in col.find_all(recursive=False):
                if el.name in ('h1', 'figure') or (el.get('class') and set(el['class']) & {'crumb', 'lede', 'facts'}): continue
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
    pages[stem] = page
    print(stem, len(secs), sum(len(s['html']) for s in secs))

for sub, dst in (('img', 'public/images/capabilities/src'), ('media', 'public/media/capabilities')):
    d = os.path.join(ROOT, dst)
    shutil.rmtree(d, ignore_errors=True)
    if os.path.isdir(os.path.join(SRC, sub)): shutil.copytree(os.path.join(SRC, sub), d, ignore=shutil.ignore_patterns('.*'))

# ---- catalog index ----
def summary(stem):
    p = pages.get(stem)
    return first_sentence(p['lede']) if p and p['lede'] else ''

index, sources, overviews = [], {}, {}
for c in cats:
    if c['id'] == 'O': continue
    slug = CAT[c['id']]
    entry = {'slug': slug, 'name': c['name'], 'short': c['short'], 'group': GROUP.get(c['grp']) if c['grp'] else None, 'items': []}
    for iid, title, f in c['items']:
        if PAGE[f] == slug:
            overviews[slug] = {'source': f, 'title': c['name'], 'summary': summary(f)}
            continue
        s = PAGE[f]
        entry['items'].append({'slug': s, 'name': title.replace(' (partner)', '')})
        sources[s] = {'source': f, 'summary': summary(f)}
    index.append(entry)
grp_out = []
for g in groups:
    slug = GROUP[g['id']]
    overviews[slug] = {'source': g['sum'], 'title': g['name'], 'summary': summary(g['sum'])}
    grp_out.append({'slug': slug, 'name': g['name'], 'short': g['short']})

ts = f'''/**
 * Generated by scripts/capabilities-import.py from the "HEM capabilities" folder's site.js
 * (do not edit by hand; re-run the script). The site.js is the authority for the
 * categories, their order and their items. Page content lives in
 * public/capabilities/<source>.json.
 */
export interface CapabilitySource {{ source: string; summary: string }}
export interface CategoryOverview {{ source: string; title: string; summary: string }}
export interface CapabilityIndexCategory {{
  slug: string; name: string; short: string; group: string | null;
  items: {{ slug: string; name: string }}[];
}}
export interface CapabilityGroup {{ slug: string; name: string; short: string }}

export const CAPABILITY_INDEX: CapabilityIndexCategory[] = {json.dumps(index, indent=2, ensure_ascii=False)};

export const CAPABILITY_GROUPS: CapabilityGroup[] = {json.dumps(grp_out, indent=2, ensure_ascii=False)};

/** Which imported page each capability shows, and its first sentence for the index cards. */
export const CAPABILITY_SOURCES: Record<string, CapabilitySource> = {json.dumps(sources, indent=2, ensure_ascii=False)};

/** Overview pages for categories and groups, by their slug under /capabilities. */
export const CATEGORY_OVERVIEWS: Record<string, CategoryOverview> = {json.dumps(overviews, indent=2, ensure_ascii=False)};
'''
open(os.path.join(ROOT, 'src/app/data/capability-sources.ts'), 'w', encoding='utf-8').write(ts)
print('categories', [(c['slug'], len(c['items'])) for c in index])
missing = [f for f in PAGE if f not in pages]
print('missing pages', missing)
