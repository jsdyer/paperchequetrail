"""Validate payment attempts independently of the domestic issuance ledger."""
from pathlib import Path
import csv, gzip, hashlib, io, json, re
from ledger import ProductNames, cents, calendar_period

BASE = 'https://donnees-data.tpsgc-pwgsc.gc.ca/ba1/presemission-postissue/'
CSV_URL = BASE + 'presemission-postissue.csv'
GUIDE_URL = BASE + 'soutien-support-eng.html'
FIELDS = ['DepartmentNumber','Product-Code','Fiscal-Year','Fiscal-Month','Payment-Scope'] + [
    kind+'-Cheques-'+unit for kind in ('Returned','Cancelled','Reproduced','Duplicated')
    for unit in ('Volume','Amount')]

def packed(data):
    return json.dumps(data, separators=(',',':'), ensure_ascii=False)

def parse(raw, guide, date):
    catalog = ProductNames()
    catalog.feed(guide.decode('utf-8-sig'))
    if not {'4332300000','4310000430'} <= catalog.names.keys():
        raise ValueError('Missing payment product dictionary')
    reader=csv.reader(io.StringIO(raw.decode('utf-8-sig')), strict=True)
    header=next(reader)
    indexes=[]
    for name in FIELDS:
        i,=[i for i,column in enumerate(header) if column.startswith(name+'-')]
        indexes.append(i)
    scopes={'Domestic-Domestique':'domestic','Foreign-Étranger':'foreign'}
    seen=set()
    groups={}
    for n,line in enumerate(reader,2):
        if len(line)!=len(header): raise ValueError(f'Invalid record {n}')
        dept,code,year,month,scope,*values=(line[i] for i in indexes)
        if not re.fullmatch(r'\d{3}',dept) or not re.fullmatch(r'\d{10}',code):
            raise ValueError(f'Invalid codes at row {n}')
        calendar_period(year,int(month))
        key=(scope,year,int(month),dept,code)
        if key in seen: raise ValueError(f'Duplicate record {n}')
        seen.add(key)
        metrics=[cents(v) if i%2 else int(v) for i,v in enumerate(values)]
        if min(metrics)<0: raise ValueError(f'Unexpected negative attempt at {n}')
        groups.setdefault(scopes[scope]+'-'+year,[]).append([int(month),code,dept,n,*metrics])
    coverage={}
    for group,rows in groups.items():
        months=sorted(set(r[0] for r in rows))
        if months!=list(range(months[0],months[-1]+1)): raise ValueError('Gap in month coverage')
        coverage[group]=months
    index=dict(retrieved=date, row_count=len(seen), coverage=coverage, products=catalog.names,
               source=CSV_URL, guide=GUIDE_URL, sha256=hashlib.sha256(raw).hexdigest(),
               guide_sha256=hashlib.sha256(guide).hexdigest())
    return dict(index=index,groups=groups)

def identities(data):
    return {(group,*row[:3]) for group,rows in data['groups'].items() for row in rows}

def prepare(raw, guide, date, target):
    data=parse(raw,guide,date)
    if len(identities(data)) < 30683:
        raise ValueError('Missing historical payment attempts')
    if target.exists():
        old=json.loads(gzip.decompress(target.read_bytes()))
        if identities(old)-identities(data):
            raise ValueError('Lost published payment attempt records. Review source changes first.')
    temp=target.with_suffix('.tmp')
    temp.write_bytes(gzip.compress(packed(data).encode(),mtime=0))
    return temp

def publish(archive,target):
    data=json.loads(gzip.decompress(archive.read_bytes()))
    target.mkdir()
    for key,rows in data['groups'].items():
        (target/(key+'.json')).write_text(packed(rows),encoding='utf-8')
    (target/'index.json').write_text(packed(data['index']),encoding='utf-8')
