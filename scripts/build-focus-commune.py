"""Construit le Focus 44/85 et ses EPCI à partir du dossier complet de l'Insee.
Exécution : python -m pip install duckdb puis python scripts/build-focus-commune.py
Le premier argument permet de réutiliser le parquet officiel déjà téléchargé.
"""
import gzip
import json
import math
import sys
import tempfile
import urllib.request
from pathlib import Path
import duckdb

ROOT = Path(__file__).resolve().parents[1]
PARQUET = 'https://www.insee.fr/fr/statistiques/fichier/5359146/dossier_complet.parquet'
GEO = 'https://geo.api.gouv.fr/communes?fields=nom,code,codeEpci,codeDepartement&format=json'
# Identifiant du tableau et mesure Insee. Les exploitations principale et
# complémentaire conservent leurs propres dénominateurs.
FIELDS = {
    'pop': ('POP_T2','POP'),
    'births': ('RFD_G1','LVB'), 'deaths': ('RFD_G1','DTH'),
    'households': ('FAM_T1','DWELLINGS_OCS_DW_MAIN'),
    'alone': ('FAM_T1','DWELLINGS_OCS_DW_MAIN_TPH_11'),
    'householdPop': ('FAM_T1','DWELLINGS_POPSIZE'),
    'families': ('FAM_T3','NBFAM'), 'singleParents': ('FAM_T3','NBFAM_TFN_1'),
    'under15': ('POP_T1','POP_AGE_Y_LT15'), 'seniors65': ('POP_T1','POP_AGE_Y65T79'),
    'seniors80': ('POP_T1','POP_AGE_Y_GE80'),
    'housing': ('LOG_T1','DWELLINGS'), 'primary': ('LOG_T1','DWELLINGS_OCS_DW_MAIN'),
    'secondary': ('LOG_T1','DWELLINGS_OCS_DW_SEC_DW_OCC'), 'vacant': ('LOG_T1','DWELLINGS_OCS_DW_VAC'),
    'houses': ('LOG_T3','DWELLINGS_TDW_1'), 'apartments': ('LOG_T3','DWELLINGS_TDW_2'),
    'owners': ('LOG_T10','DWELLINGS_OCS_DW_MAIN_TSH_100'), 'tenants': ('LOG_T10','DWELLINGS_OCS_DW_MAIN_TSH_200'),
    'social': ('LOG_T10','DWELLINGS_OCS_DW_MAIN_TSH_221'), 'large': ('LOG_T5','DWELLINGS_OCS_DW_MAIN_NOR_R_GE5'),
    'jobs': ('EMP_T5','NBEMP_AGE_Y_GE15'), 'employedResidents': ('EMP_T5','POP_EMPSTA_ENQ_1_AGE_Y_GE15'),
    'workingAge': ('EMP_T1','POP_AGE_Y15T64'), 'active': ('EMP_T1','POP_EMPSTA_ENQ_1T2_AGE_Y15T64'),
    'employed': ('EMP_T1','POP_EMPSTA_ENQ_1_AGE_Y15T64'), 'unemployed': ('EMP_T1','POP_EMPSTA_ENQ_2_AGE_Y15T64'),
    'income': ('REV_T1','MED_SL'), 'poverty': ('REV_T1','PR_MD60'),
    'establishments': ('DEN_T4','UNIT_LOC'), 'created': ('DEN_G2','UNIT_LOC_BURE'),
    'employers': ('RES_T1','UNIT_LOC'),
}

for group in ('1','2','3','4','5','6','7','9'):
    FIELDS['csp'+group]=('POP_T7','POP_AGE_Y_GE15_PCS_'+group)
FIELDS.update({
    'cspTotal':('POP_T7','POP_AGE_Y_GE15'),
    'free':('LOG_T10','DWELLINGS_OCS_DW_MAIN_TSH_300'),
    'small1':('LOG_T5','DWELLINGS_OCS_DW_MAIN_NOR_R1'), 'small2':('LOG_T5','DWELLINGS_OCS_DW_MAIN_NOR_R2'),
    'rooms3':('LOG_T5','DWELLINGS_OCS_DW_MAIN_NOR_R3'), 'rooms4':('LOG_T5','DWELLINGS_OCS_DW_MAIN_NOR_R4'),
})
for sector in ('AZ','BE','FZ','GU','OQ'):
    FIELDS['sector'+sector]=('RES_T1','UNIT_LOC_ACTIVITY_'+sector)

# Des mesures séparées permettent de conserver le champ et le millésime de chaque série.
FIELDS['jobsAll']=('EMP_T6','NBEMP')
for sex in ('F','M'):
    FIELDS['under20'+sex]=('POP_T5','POP_SEX_'+sex+'_AGE_Y_LT20')
for key, typ in [('inactive','3'),('students','33'),('retired','31'),('otherInactive','35T36')]:
    FIELDS[key]=('EMP_T1','POP_EMPSTA_ENQ_'+typ+'_AGE_Y15T64')
for key, typ in [('couplesNo','21'),('couplesWith','22')]:
    FIELDS[key]=('FAM_T3','NBFAM_TFN_'+typ)
for i,typ in enumerate(('0','1','2','3','_GE4')):
    FIELDS['children'+str(i)]=('FAM_T5','NBFAM_NCH_CH'+typ+'_Y_LT25')
for typ in ('MOD_OVER','SEV_OVER','MOD_UNDER','SEV_UNDER','VSEV_UNDER','STD'):
    FIELDS['occ'+typ]=('LOG_T7','DWELLINGS_OCC_IND_'+typ+'_OCC')

def build(parquet, geographies):
    geos = [r for r in geographies if r.get('codeDepartement') in ('44','85')]
    areas = {r['code']: {'name':r['nom'],'epci':r.get('codeEpci'),'values':{}} for r in geos}
    for r in geos:
        if r.get('codeEpci'): areas.setdefault(r['codeEpci'], {'values':{}})
    db=duckdb.connect()
    db.execute("SET threads=2")
    db.execute("CREATE TABLE fields(key VARCHAR, tab VARCHAR, measure VARCHAR)")
    db.executemany("INSERT INTO fields VALUES (?,?,?)",[(key,*v) for key,v in FIELDS.items()])
    db.execute("CREATE TABLE territories(code VARCHAR, level VARCHAR)")
    db.executemany("INSERT INTO territories VALUES (?,?)",[(code,'COM' if len(code)==5 else 'EPCI') for code in areas])
    rows=db.execute("""
        SELECT GEO, GEO_LABEL, f.key, TIME_PERIOD, OBS_VALUE FROM read_parquet(?) p
        JOIN territories t ON t.code=p.GEO AND t.level=p.GEO_OBJECT
        JOIN fields f ON f.tab=p.ID_TAB AND f.measure=p.TAB_MEASURE
        WHERE GEO_REF='2026' AND OBS_STATUS='A' AND COALESCE(CONF_STATUS,'F')='F'
        AND TIME_PERIOD IN ('1968','1999','2012','2013','2014','2015','2016','2017','2018','2019','2020','2021','2022','2023','2024','2025')
        AND OBS_VALUE IS NOT NULL
    """,[str(parquet)]).fetchall()
    for code, name, key, year, value in rows:
        if not math.isfinite(value): continue
        if key in ('births','deaths') and not 2017<=int(year)<=2022: continue
        if key not in ('births','deaths','pop','created','establishments','employers','income','poverty') and not key.startswith('sector') and year not in ('2012','2017','2023'):continue
        area=areas[code];area.setdefault('name',name)
        series=area['values'].setdefault(key,{})
        if year in series and value!=series[year]:raise ValueError((code,key,year,'doublon'))
        series[year]=value
    # Le rang porte sur tous les membres de l'EPCI, y compris ceux hors 44/85.
    members={}
    for place in geographies:
        epci=place.get('codeEpci')
        if epci in areas: members.setdefault(epci,set()).add(place['code'])
    populations=dict(db.execute("""
        SELECT GEO,OBS_VALUE FROM read_parquet(?) WHERE GEO_OBJECT='COM' AND GEO_REF='2026'
        AND ID_TAB='POP_T2' AND TAB_MEASURE='POP' AND TIME_PERIOD='2023' AND OBS_STATUS='A'
        AND COALESCE(CONF_STATUS,'F')='F' AND OBS_VALUE IS NOT NULL
    """,[str(parquet)]).fetchall())
    for place in geos:
        code=place['code']; group=members.get(place.get('codeEpci'),set())
        if group and group.issubset(populations):
            areas[code]['populationRank']=[1+sum(populations[g]>populations[code] for g in group),len(group)]
    for key in FIELDS:
        if not areas['85160']['values'].get(key):raise ValueError('Mesure à contrôler dans le millésime : '+key)
    for code in ('85160','44109','85081','248500589'):
        assert areas[code]['values'].get('pop',{}).get('2023',0)>0
    assert areas['85160']['values']['pop']['2023']==3100
    assert round(areas['85160']['values']['households']['2023'])==1306
    assert areas['85160']['values']['housing']['2023']==1394
    if sum(bool(r['values'].get('pop')) for r in areas.values()) < .98*len(areas):raise ValueError('Couverture insuffisante')
    output = ROOT/'data'/'focus-commune-44-85.json.gz'
    output.parent.mkdir(exist_ok=True)
    data = json.dumps(areas,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
    output.write_bytes(gzip.compress(data,mtime=0))
    print(len(geos),'communes ·',len(areas)-len(geos),'EPCI ·',output.stat().st_size,'octets')

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        parquet=Path(sys.argv[1]) if len(sys.argv)>1 else Path(urllib.request.urlretrieve(PARQUET,Path(tmp)/'insee.parquet')[0])
        if len(sys.argv)>2: geographies=json.loads(Path(sys.argv[2]).read_text())
        else:
            with urllib.request.urlopen(GEO,timeout=60) as result:geographies=json.load(result)
        build(parquet,geographies)
