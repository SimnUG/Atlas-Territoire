import pymupdf
from playwright.sync_api import sync_playwright
from pathlib import Path
from time import perf_counter,sleep
from urllib.parse import urlparse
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
def inspect_file(dest):
 if dest.suffix=='.docx':
  with zipfile.ZipFile(dest) as z:
   root=ET.fromstring(z.read('word/document.xml'))
   return '\n'.join(node.text or '' for node in root.iter('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}t'))
 else:
  with pymupdf.open(dest) as doc:return '\n'.join(page.get_text() for page in doc)
def select_part(page,group,part):
 btn=page.get_by_role('button',name=re.compile('^(?:Déplier|Replier) '+re.escape(group)+'$'))
 if btn.get_attribute('aria-expanded')!='true':btn.click()
 page.get_by_label(part,exact=True).check()
def run():
 with sync_playwright() as api:
  browser=api.chromium.launch(executable_path=shutil.which('google-chrome'),args=['--no-sandbox'])
  page=browser.new_page(http_credentials={'username':user,'password':pw,'origin':base},accept_downloads=True)
  page.set_default_timeout(12000)
  page.on('pageerror',lambda e: errors.append(str(e)))
  page.on('dialog',lambda d:(notices.append(d.message),print('DIALOG',d.message,flush=True),d.accept()))
  def onresp(r):
   path=urlparse(r.url).path
   if path.startswith('/api/'):
    sources.append([path,r.status,round(perf_counter()-begin,3)])
    if path in ['/api/analyse','/api/recherche','/api/indicateurs','/api/profil-administratif','/api/synthese-pdf','/api/synthese-word']:print('API',sources[-1],flush=True)
  page.on('response',onresp);begin=perf_counter()
  page.goto(base+'/recherche-adresse.html',wait_until='domcontentloaded');metric('accueil',begin)
  t=perf_counter();page.locator('#address').fill('13 rue du Stade 85310 Nesmy')
  suggestion=page.locator('#suggestions button').filter(has_text=re.compile(r'13.*stade.*nesmy',re.I)).first
  suggestion.wait_for(timeout=35000);metric('suggestion',t)
  print('BAN',suggestion.inner_text(),flush=True)
  t=perf_counter();suggestion.click();page.locator('#marketChoice').wait_for();metric('validation_choix',t)
  t=perf_counter();page.locator('#marketChoice').click(no_wait_after=True)
  page.locator('#marketProject input[name=target]').wait_for(timeout=65000);metric('ouverture_programmation',t)
  print('ADRESSE',page.locator('#addressLine1').inner_text(),page.locator('#addressLine2').inner_text(),flush=True)
  assert 'Nesmy' in page.locator('#addressLine1').inner_text()
  try:
   page.wait_for_function("() => Array.from(document.querySelectorAll('#body .kpi-value')).some(e=>/[0-9]/.test(e.textContent))",timeout=55000)
   metric('premier_indicateur_chiffre',t)
   print('INDICATEUR',page.locator('#body .kpi-value').all_text_contents(),flush=True)
  except Exception:print('INDICATEUR: aucun chiffre visible dans les 55 premières secondes',flush=True)
  for typ,n,s in [('T2',6,45),('T3',15,60),('T4',9,79)]:
   page.get_by_label(typ+' logements',exact=True).fill(str(n));page.get_by_label(typ+' m²',exact=True).fill(str(s))
  page.fill('input[name=target]','30');page.fill('[name=reason]','SCENARIO RECETTE NESMY');page.get_by_text('Enregistrer le scénario',exact=True).click()
  assert 'Enregistré' in page.locator('#marketProject [role=status]').inner_text()
  t2=perf_counter();page.click('#nav [data-id=commercialisation]');page.locator('summary:has-text("Ajouter")').click();metric('commercialisation',t2)
  f=page.locator('#marketProject details form')
  for k,v in {'programme':'PROGRAMME DE TEST','lot':'QA-T3','adresse':'Nesmy (référence fictive)','surface':'60','prix':'300000','montantParking':'18000','source':'Fiche fictive de recette'}.items():f.locator('[name='+k+']').fill(v)
  f.locator('[name=type]').select_option('T3');f.locator('[name=parking]').select_option('Inclus ventilé');f.get_by_text('Enregistrer le lot',exact=True).click()
  assert '4700' in re.sub(r'\s','',page.locator('#marketProject .mp-scroll').first.inner_text())
  fin=page.locator('#marketProject section form')
  for k,v in dict(price='4700',income='4000',rate='0',years='20',deposit='60000',parking='18000').items():fin.locator('[name='+k+']').fill(v)
  fin.get_by_text('Enregistrer les hypothèses').click()
  for v in ['300000','1000']:assert v in re.sub(r'\s','',fin.inner_text())
  t2=perf_counter();page.click('#nav [data-id=revenus]');page.locator('#marketProject section form').wait_for();metric('revenus',t2)
  t2=perf_counter();page.click('#nav [data-id=synthese]');page.locator('.sy-tree').wait_for();metric('synthese',t2)
  for group,part in [('Programmation théorique','Scénario de logements et surfaces'),('Commercialisation','Références de programmes neufs'),('Commercialisation','Hypothèses de prix et de solvabilité')]:select_part(page,group,part)
  for kind,button in [('docx','.sy-export-button:not(.sy-export-pdf)'),('pdf','.sy-export-pdf'),('note','.sy-auto-note-button')]:
   try:
    start=perf_counter()
    with page.expect_download(timeout=75000) as ev:page.locator(button).click(timeout=15000)
    dest=out/('nesmy-test.'+kind if kind!='note' else 'nesmy-note.pdf')
    ev.value.save_as(dest);metric('export_'+kind,start)
    data=inspect_file(dest);(out/(kind+'.txt')).write_text(data)
    print('EXPORT',kind,dest.stat().st_size,'octets',repr(data[:150]),flush=True)
    if kind!='docx':print('PAGES',kind,len(pymupdf.open(dest)),flush=True)
    if kind!='note':
     for word in ['NESMY','SCENARIO RECETTE','QA-T3','4700','300000']:
      hay=re.sub(r'\s+','',data.upper());assert re.sub(r'\s+','',word) in hay,word+' absent du '+kind
   except Exception as e:errors.append(str(e));print('EXPORT_ERROR',kind,str(e),flush=True)
  t2=perf_counter();page.reload(wait_until='commit');page.get_by_text('Scénario de logements et surfaces',exact=False).first.wait_for(timeout=25000,state='attached') if False else page.locator('#nav button.active').wait_for()
  page.click('#nav [data-id=programmation]');page.locator('#marketProject [name=target]').wait_for();metric('reouverture',t2)
  assert page.locator('#marketProject [name=target]').input_value()=='30'
  print('BOOT',page.locator('#atlasBootMessage').inner_text(),flush=True)
  browser.close()
try:
 sleep(1);run()
except Exception as e:
 errors.append(str(e));raise
finally:
 write();p.terminate()
if errors:raise SystemExit('Erreurs durant la recette : '+repr(errors))
