"""Index communal pour le simulateur. Aucune ligne individuelle n'est conservée."""
import csv
import gzip
import io
import json
import math
import os
import tempfile
import urllib.request
import zipfile
from collections import defaultdict
from pathlib import Path

MIG = 'https://www.insee.fr/fr/statistiques/fichier/9004805/RP2023_migcom.zip'
FILO = 'https://www.insee.fr/fr/statistiques/fichier/7756855/indic-struct-distrib-revenu-2021-COMMUNES_csv.zip'
UC = [1, 1.5, 1.8, 2.1, 2.4]
COLUMNS = ['D121','D221','D321','D421','Q221','D621','D721','D821','D921']

def retrieve(url, filename, env):
    existing = os.getenv(env)
    if existing:
        return Path(existing)
    urllib.request.urlretrieve(url, filename)
    return filename

def build(tmp):
    origins = defaultdict(lambda: defaultdict(lambda: [0.0]*5))
    covered = set()
    with zipfile.ZipFile(retrieve(MIG,tmp/'mig.zip','MIGCOM_ZIP')) as z:
        entry = next(n for n in z.namelist() if n.lower().endswith('.csv'))
        with z.open(entry) as stream:
            reader = csv.reader(io.TextIOWrapper(stream, encoding='utf-8-sig'), delimiter=';')
            columns = next(reader)
            dest, prev, weight, size, move, role = (columns.index(x) for x in ('COMMUNE','DCRAN','IPONDI','NPERR','IRAN','LPRM'))
            for row in reader:
                code = row[dest]
                if not code.startswith(('44','85')):
                    continue
                covered.add(code)
                if row[role]!='1' or row[move] not in ('2','3','4','5','6','7','8','9') or row[size] not in ('1','2','3','4','5','6'):
                    continue
                n = float(row[weight].replace(',','.'))
                if n>0 and math.isfinite(n):
                    origin = code if row[move]=='2' else (row[prev] or 'ND')
                    origins[code][origin][min(5,int(row[size]))-1] += n
    required = {o for places in origins.values() for o in places}
    incomes = {}
    with zipfile.ZipFile(retrieve(FILO,tmp/'filo.zip','FILOSOFI_ZIP')) as z:
        entry = next(n for n in z.namelist() if n.rsplit('/',1)[-1]=='FILO2021_DISP_COM.csv')
        with z.open(entry) as stream:
            reader = csv.DictReader(io.TextIOWrapper(stream,encoding='utf-8-sig'),delimiter=';')
            if 'TME1Q221' not in reader.fieldnames:
                raise ValueError('Colonne FiLoSoFi absente')
            for row in reader:
                code = row['CODGEO']
                if code not in required:
                    continue
                profiles = []
                for i,uc in enumerate(UC,1):
                    vals = []
                    for col in COLUMNS:
                        try:
                            value=float(row.get(f'TME{i}{col}','').replace(',','.'))
                            vals.append(round(value*uc/12) if math.isfinite(value) and value>=0 else None)
                        except (TypeError,ValueError):
                            vals.append(None)
                    profiles.append(vals)
                incomes[code] = profiles
    names = {}
    try:
        with urllib.request.urlopen('https://geo.api.gouv.fr/communes?fields=nom,code&format=json', timeout=60) as res:
            names = {x['code']:x['nom'] for x in json.load(res) if x['code'] in required}
    except OSError:
        pass
    names['99999']='Étranger'
    if not {'85081','85160','44109'} <= covered or not all(incomes.get(c) for c in ('85081','85160','44109')):
        raise ValueError('Couverture INSEE incomplète')
    result={'version':'MIGCOM-2023_FILO-2021_v1','communes':{code:{o:[round(x,4) for x in v] for o,v in origins[code].items()} for code in sorted(covered)},'revenus':incomes,'noms':names}
    path=Path('data/bassin-acquereurs-44-85.json.gz')
    path.parent.mkdir(exist_ok=True)
    path.write_bytes(gzip.compress(json.dumps(result,ensure_ascii=False,separators=(',',':'),sort_keys=True).encode(),mtime=0))
    print(len(covered),'communes,',len(incomes),'communes de revenus,',path.stat().st_size,'octets')

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        build(Path(tmp))
