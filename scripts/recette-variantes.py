from time import sleep, perf_counter
import base64
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import json
from pathlib import Path
import sys,json,shutil,os,re,secrets,hashlib,subprocess,urllib.request,zipfile,xml.etree.ElementTree as ET
out=Path('qa-output');out.mkdir(exist_ok=True)
events={}; errors=[]; sources=[]; notices=[]
def metric(key,start):
 events[key]=round(perf_counter()-start,3);print('TIME',key,events[key],flush=True)
def write(): (out/'measurements.json').write_text(json.dumps({'seconds':events,'errors':errors,'sources':sources,'notices':notices},ensure_ascii=False,indent=2))
# Independent loopback test instance with newly generated test-only credentials.
user='recette';pw=secrets.token_urlsafe(24);salt=secrets.token_hex(16)
digest=hashlib.sha256((salt+'\0'+user+'\0'+pw).encode()).hexdigest()
auth=Path('site-auth.js')
src=auth.read_text()
for k,v in [('USER',user),('SALT',salt),('PASSWORD_DIGEST',digest)]:
 src,n=re.subn(r"^const "+k+r"\s*=.*?;",'const '+k+'='+json.dumps(v)+';',src,count=1,flags=re.M);assert n==1,k
auth.write_text(src)
server=Path('server.js')
server.write_text(server.read_text().replace(".listen(PORT,'0.0.0.0'",".listen(PORT,'127.0.0.1'"))
p=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':'3882'},stdout=open(out/'server.log','w'),stderr=subprocess.STDOUT)
base='http://127.0.0.1:3882'

import urllib.error,shutil,pymupdf
for i in range(90):
 try:
  urllib.request.urlopen(base+'/')
 except urllib.error.HTTPError as e:
  if e.code==401:break
 except OSError:pass
 sleep(.35)
pw_secret=pw
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox'])
 page=b.new_page(http_credentials={'username':user,'password':pw_secret,'origin':base},accept_downloads=True);errors=[];payloads={}
 page.set_default_timeout(10000)
 page.on('pageerror',lambda e: errors.append(str(e)))
 def route(r):
  u=urlparse(r.request.url)
  if u.hostname!='127.0.0.1':return r.abort()
  if not u.path.startswith('/api/'):return r.continue_()
  data={'statut':'disponible'}
  if u.path=='/api/analyse':return r.continue_()
  if u.path=='/api/profil-administratif':data={'commune':{'code':'85160'},'epci':{'code':'248500589','nom':'La Roche-sur-Yon Agglomération'}}
  if u.path=='/api/indicateurs':data={'categories':{}}
  if u.path=='/api/bassin-acquereurs':return r.continue_()
  if u.path.startswith('/api/synthese-'):
   payloads[u.path]=r.request.post_data_json;return r.continue_()
  return r.fulfill(json=data)
 page.route('**/*',route)
 page.goto(base+'/chargement.html?adresse=13+rue+du+Stade+85310+Nesmy&code_insee=85160')
 page.click('#marketChoice')
 panel=page.locator('#marketProject .mp-variants')
 panel.locator('[name=target]').fill('10')
 panel.get_by_label('T3 logements',exact=True).fill('10');panel.get_by_label('T3 m²',exact=True).fill('60');panel.get_by_label('Prix du T3',exact=True).fill('2900')
 panel.get_by_text('Calculer le bassin d’acquéreurs',exact=True).click()
 panel.get_by_text('Bassin calculé.',exact=False).wait_for()
 panel.get_by_text('Enregistrer le scénario',exact=True).click()
 panel.get_by_text('Dupliquer la variante',exact=True).click()
 panel.locator('[name=variantName]').fill('Variante B')
 panel.get_by_label('Prix du T3',exact=True).fill('3500')
 panel.get_by_text('Calculer le bassin d’acquéreurs',exact=True).click()
 panel.get_by_text('Bassin calculé.',exact=False).wait_for()
 panel.get_by_text('Enregistrer le scénario',exact=True).click()
 assert 'Variante B' in panel.get_by_label('Variante de l’étude').locator('option:checked').inner_text()
 print(panel.locator('table').last.inner_text())
 for label in ('Exporter en Word','Exporter en PDF'):
  with page.expect_download() as downloaded:panel.get_by_text(label,exact=True).click()
  dest=out/downloaded.value.suggested_filename
  downloaded.value.save_as(dest)
  if dest.suffix=='.docx':
   with zipfile.ZipFile(dest) as z:
    text=' '.join(ET.fromstring(z.read('word/document.xml')).itertext())
  else:
   with pymupdf.open(dest) as pdf:
    text=' '.join(pg.get_text() for pg in pdf)
  assert 'Variante B' in text and 'Nesmy' in text and 'Sans PTZ' in text, (dest.name,text[:400])
  assert 'Variante B' in json.dumps(list(payloads.values())[-1],ensure_ascii=False)

 page.locator('#nav [data-id=commercialisation]').click();assert panel.get_by_text('Qui peut acheter quoi ?',exact=True).is_visible()
 page.reload();panel.get_by_text('Qui peut acheter quoi ?',exact=True).wait_for();panel.get_by_label('Variante de l’étude').select_option(label='Variante A')
 assert page.locator('#nav button').count()==22
 assert not errors,errors
 from urllib.parse import urlencode
 auth=base64.b64encode((user+':'+pw_secret).encode()).decode()
 def fetch_api(path, timeout=100):
  req=urllib.request.Request(base+path,headers={'Authorization':'Basic '+auth})
  with urllib.request.urlopen(req,timeout=timeout) as response:return json.load(response)
 enaf=fetch_api('/api/consommation-enaf?code_insee=85160')
 assert round(enaf['valeurs']['naf11art25'],2)==23.56
 points=[]
 for address in ['1 rue de Strasbourg 44000 Nantes','10 boulevard de la Prairie au Duc 44200 Nantes']:
  loc=fetch_api('/api/analyse?'+urlencode({'code_insee':'44109','adresse':address}))['localisation']
  assert loc['code_insee']=='44109' and loc['type']!='municipality',loc
  points.append((loc['longitude'],loc['latitude']))
  print('Adresse vérifiée',loc['adresse'],flush=True)
 def fetch_iris(pt):
  return fetch_api('/api/quartier-marche?'+urlencode({'code_insee':'44109','lon':pt[0],'lat':pt[1]}))
 from concurrent.futures import ThreadPoolExecutor
 with ThreadPoolExecutor(max_workers=2) as pool: details=list(pool.map(fetch_iris,points))
 print('Nantes IRIS',[(d.get('iris'),d.get('etat_iris'),d.get('quartier')) for d in details],flush=True)
 assert all(d.get('iris') for d in details) and details[0]['iris']['code']!=details[1]['iris']['code']
 assert all(d['quartier'] is not None and d['commune'] for d in details)
 print('Nesmy CEREMA',enaf['valeurs']['naf11art25'],'ha',flush=True)
 print('Chromium OK : 2 variantes, comparaison, calcul, deux demandes d’export, changement depuis Commercialisation et réouverture')
