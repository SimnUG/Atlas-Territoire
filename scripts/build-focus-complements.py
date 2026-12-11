"""Construit les données des planches Focus. Utiliser un dossier de cache réutilisable.
Exemple : python scripts/build-focus-complements.py /chemin/dossier_complet.parquet /chemin/cache
Installer duckdb et exécuter build-focus-commune.py au préalable.
"""
import csv
import gzip
import io
import json
import math
import sys
import urllib.request
import zipfile
from pathlib import Path
import duckdb

ROOT = Path(__file__).resolve().parents[1]
cache = Path(sys.argv[2])
cache.mkdir(parents=True, exist_ok=True)
geo = json.loads(gzip.decompress((ROOT/'data/focus-commune-44-85.json.gz').read_bytes()))
areas = {code: {} for code in geo if len(code) == 5}

def cached(name, url):
    target = cache/name
    if not target.is_file():
        temp = target.with_suffix('.partial')
        urllib.request.urlretrieve(url,temp)
        temp.replace(target)
    return target

def rows_from_zip(path, member):
    with zipfile.ZipFile(path) as archive, archive.open(member) as binary:
        yield from csv.DictReader(io.TextIOWrapper(binary,encoding='utf-8-sig'), delimiter=';')

princ = cached('princ2.zip','https://www.insee.fr/fr/statistiques/fichier/8582117/TD_PRINC2_2022_csv.zip')
for row in rows_from_zip(princ,'TD_PRINC2_2022.csv'):
    code=row['CODGEO']
    if code not in areas or row['NIVGEO']!='COM':
        continue
    # Le tableau détaillé diffuse les croisements de poids non nul.
    rooms=areas[code].setdefault('rooms',{'apt':[0.]*6,'house':[0.]*6})
    kind={'1':'house','2':'apt'}.get(row['TYPLR'])
    if kind:
        # Les cellules type × pièces × statut sont affichées à l'unité
        # avant leur regroupement, comme sur les tableaux détaillés du Focus.
        rooms[kind][int(row['NBPIR'])-1]+=math.floor(float(row['NB'].replace(',','.'))+0.5)
stock = cached('stock2023.zip','https://www.insee.fr/fr/statistiques/fichier/8655084/DS_SIDE_STOCKS_ET_COM_2023_CSV.zip')
for r in rows_from_zip(stock,'DS_SIDE_STOCKS_ET_COM_2023_data.csv'):
    if r['GEO'] in areas and r['GEO_OBJECT']=='COM' and r['SIDE_MEASURE']=='UNIT_LOC' and r['TIME_PERIOD']=='2023':
        sector='total' if r['ACTIVITY']=='_T' else r['ACTIVITY']
        if r['OBS_VALUE'].strip():
            areas[r['GEO']].setdefault('stock',{})[sector]=int(r['OBS_VALUE'])

root='https://static.data.gouv.fr/resources/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025/'
for key,stamp in [('app','145010'),('app12','144934'),('app3','144951'),('mai','145039')]:
    name='pred-'+key+'-mef-dhup.csv'
    path=cached(name,root+'20251211-'+stamp+'/'+name)
    with path.open(encoding='latin-1',newline='') as f:
        for r in csv.DictReader(f,delimiter=';'):
            if r['INSEE_C'] in areas and r['loypredm2'] not in ('','NA'):
                v=float(r['loypredm2'].replace(',','.'))
                if math.isfinite(v):areas[r['INSEE_C']].setdefault('rents',{})[key]=round(v,5)

db=duckdb.connect()
result=db.execute("""
    SELECT GEO,ID_TAB,TAB_MEASURE,OBS_VALUE FROM read_parquet(?)
    WHERE GEO_OBJECT='COM' AND GEO_REF='2026' AND TIME_PERIOD='2024'
      AND (starts_with(GEO,'44') OR starts_with(GEO,'85'))
      AND ID_TAB IN ('RES_G2','RES_T3') AND OBS_STATUS='A' AND COALESCE(CONF_STATUS,'F')='F'
    """,[sys.argv[1]]).fetchall()
flores={}
for code,tab,key,value in result:
    if code in areas and value is not None: flores.setdefault(code,{}).setdefault(tab,{})[key]=int(value)
size_groups=[['E0'],['E1T4','E5T9'],['E10T19'],['E20T49'],['E50T99','E100T199','E200T499','E_GE500']]
for code,area in areas.items():
    record=flores.get(code,{})
    sizes=record.get('RES_G2',{})
    parts=[[sizes.get('UNIT_LOC_NUMBER_EMPL_'+k) for k in group] for group in size_groups]
    area['sizes']=[sum(values) if all(v is not None for v in values) else None for values in parts]
    sphere=record.get('RES_T3',{})
    area['sphere']=[sphere.get('UNIT_LOC_LEGAL_FORM_WITH_PUBLIC_1T9X7_ECONOMIC_SPHERE_'+k) for k in ('PRESENTIAL','PRODUCTIVE')]
    if 'rooms' in area:
        area['rooms']={key:[round(n,5) for n in values] for key,values in area['rooms'].items()}
    sectors=area.get('stock',{})
    # SIDE omet les cellules nulles. Ne les déduire que si la somme atteint le total publié.
    if 'total' in sectors and sum(n for k,n in sectors.items() if k!='total')==sectors['total']:
        for k in ('BE','FZ','GI','JZ','KZ','LZ','MN','OQ','RU'):sectors.setdefault(k,0)
assert len(areas)==460 and areas['85081']['stock']['total']==384
assert areas['85081']['sphere']==[82,81]
assert all(len(areas[c].get('rents',{}))==4 for c in ('85160','85081','44109'))
target=ROOT/'data/focus-commune-complements.json.gz'
target.write_bytes(gzip.compress(json.dumps(areas,separators=(',',':'),sort_keys=True,allow_nan=False).encode(),mtime=0))
print(len(areas),'communes ·',target.stat().st_size,'octets')
