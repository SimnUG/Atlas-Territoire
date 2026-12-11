"""Conserver les flux communaux Cerema 2011–2025 pour le 44 et le 85."""
import csv
import gzip
import io
import json
from pathlib import Path
from urllib.request import urlopen

url='https://www.data.gouv.fr/fr/datasets/r/b258feec-f8ff-4e0a-93b3-baf1fe46ef66'
with urlopen(url,timeout=100) as response:
    raw=response.read().decode('utf-8-sig',errors='replace')
header=raw.splitlines()[0]
reader=csv.DictReader(io.StringIO(raw),delimiter=';' if ';' in header else ',')
keys=['naf11art25','naf11art21','naf21art25']+[f'art11{k}25' for k in ['hab','act','rou','fer','mix','inc']]+[f'naf{y}art{y+1}' for y in range(11,25)]
def parse(value):
    # Le CSV communal diffuse les surfaces brutes en m². L’interface les affiche en ha.
    return float(value.replace(',','.'))/10000 if value and value not in ('NA','null') else None
if not set(keys+['idcom']).issubset(reader.fieldnames):
    raise ValueError(f'Schéma Cerema non reconnu : {reader.fieldnames[:30]}')
data={r['idcom']:{k:parse(r[k]) for k in keys} for r in reader if r['idcom'].startswith(('44','85'))}
print('Contrôle Dompierre et Nesmy',data['85081']['naf11art25'],data['85160']['naf11art25'],flush=True)
if len(data)<400 or not 98.25<data['85081']['naf11art25']<98.55:
    raise ValueError('Vérifier l’unité et le millésime Cerema avant publication')
path=Path('data/enaf-2011-2025.json.gz')
path.parent.mkdir(exist_ok=True)
path.write_bytes(gzip.compress(json.dumps(data,sort_keys=True,separators=(',',':')).encode(),mtime=0))
