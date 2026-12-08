import json,re,hashlib
from pathlib import Path
from html.parser import HTMLParser
ROOT=Path(__file__).resolve().parent.parent
VOID={'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}
class Node:
 def __init__(self,tag='',attrs=(),parent=None):
  self.tag=tag;self.attrs=dict(attrs);self.parent=parent;self.children=[]
 def text(self):
  if self.tag in ('script','style','noscript'):return ''
  return re.sub(r'\s+',' ',' '.join(c if isinstance(c,str) else c.text() for c in self.children)).strip()
 def walk(self):
  yield self
  for c in self.children:
   if isinstance(c,Node):yield from c.walk()
class Parser(HTMLParser):
 def __init__(self,html):
  super().__init__(convert_charrefs=True);self.root=Node();self.current=self.root;self.feed(html)
 def handle_starttag(self,tag,attrs):
  n=Node(tag,attrs,self.current);self.current.children.append(n)
  if tag not in VOID:self.current=n
 def handle_endtag(self,tag):
  n=self.current
  while n.parent:
   if n.tag==tag:self.current=n.parent;return
   n=n.parent
 def handle_data(self,data):self.current.children.append(data)
records=[];classes={};pages=[]
for p in json.loads((ROOT/'reference/plans/html-fragments.json').read_text(encoding='utf8')):
 page={'path':p['path'],'sections':[]}
 for fragment in p['fragments']:
  root=Parser(fragment).root
  page['sections'].append(root.text())
  for node in root.walk():
   cls=node.attrs.get('class','')
   card=bool(re.search(r'(?:^|\s)(?:[\w-]*-)?(?:card|plan|package)(?:\s|$)',cls,re.I))
   if not card:continue
   text=node.text()
   if not re.search(r'\bKD\b|KWD|د\.?\s*ك|دينار',text):continue
   classes[cls]=classes.get(cls,0)+1
   children=list(node.walk())[1:]
   title=next((n.text() for n in children if re.search(r'(?:card-title|plan-name|plan-title|package-name)',n.attrs.get('class',''))),None)
   if not title:title=next((n.text() for n in children if n.tag in ('h2','h3','h4')),None)
   if not title:continue
   price=next((n.text() for n in children if re.search(r'(?:amount|price-value|plan-price|price-main)(?:\s|$)',n.attrs.get('class',''))),None)
   benefits=[n.text() for n in children if re.search(r'(?:feature-row|benefit-row)(?:\s|$)',n.attrs.get('class',''))]
   links=[{'label':n.text(),'href':n.attrs['href']} for n in children if n.tag=='a' and n.attrs.get('href')]
   records.append({'path':p['path'],'title':title,'priceText':price,'benefitsText':benefits,'fullText':text,'links':links,'className':cls})
 if page['sections']:pages.append(page)
unique={json.dumps(r,sort_keys=True,ensure_ascii=False):r for r in records}
for lang in ('en','ar'):
 gnl=json.loads((ROOT/f'reference/gnl/{lang}.json').read_text(encoding='utf8'))
 for flow,screen in gnl['screens'].items():
  for variant,html in enumerate(screen.get('variants') or [screen['html']]):
   root=Parser(html).root
   for node in root.walk():
    cls=node.attrs.get('class','')
    is_card=('data-local-plan' in node.attrs or
             ('GNLChooseRoamingBundleScreen' in cls and re.search(r'__bundleCard(?:\s|$)',cls)) or
             ('StcBundleCard' in cls and re.search(r'__rootBadge(?:\s|$)',cls)))
    if not is_card:continue
    children=list(node.walk())[1:]
    title=next((n.text() for n in children if re.search(r'__(?:plansTitle|bundleCardTitle|header)(?:___|\s|$)',n.attrs.get('class',''))),None)
    if not title:continue
    price=next((n.text() for n in children if re.search(r'__(?:currencyWrapper|amountWrapper)(?:___|\s|$)',n.attrs.get('class',''))),None)
    group=next((n.text() for n in node.parent.walk() if '__bundleGroupTitle' in n.attrs.get('class','')),'') if node.parent and 'roaming' in flow else ''
    row={'path':f'/{lang}/gnl','title':title,'priceText':price,'benefitsText':[],'fullText':node.text(),'links':[],'className':cls,'flow':flow,'variant':variant,'validityText':group}
    unique[json.dumps(row,sort_keys=True,ensure_ascii=False)]=row
(ROOT/'reference/plans/html-plans.json').write_text(json.dumps(list(unique.values()),ensure_ascii=False,indent=2),encoding='utf8')
(ROOT/'reference/plans/html-page-text.json').write_text(json.dumps(pages,ensure_ascii=False,indent=2),encoding='utf8')
page_text={}
for path in (ROOT/'reference/plans').glob('*.capture.json'):
 data=json.loads(path.read_text(encoding='utf8'))
 if data.get('html'):
  page_text[data['path']]=Parser(data['html']).root.text()
for p in json.loads((ROOT/'reference/plans/candidates.json').read_text(encoding='utf8')):
 source=ROOT/'reference/source'/(p['path'].lstrip('/').replace('/','--')+'.html')
 if not source.exists():continue
 html=source.read_text(encoding='utf8')
 if '<main' not in html:continue
 parsed=Parser(html).root
 main=next((n for n in parsed.walk() if n.tag=='main'),None)
 if main:
  text=main.text()
  # Keep the fuller source body, including collapsed FAQ and benefit content.
  if len(text)>len(page_text.get(p['path'],'')):page_text[p['path']]=text
(ROOT/'reference/plans/page-readable-text.json').write_text(json.dumps(page_text,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps({'records':len(unique),'pages':len(pages),'classes':classes},ensure_ascii=False))
