"""يحوّل data/source.xlsx (ورقة «مجمع») إلى data/projects.json مع إحداثيات تقريبية.
التشغيل:  pip install pandas openpyxl  &&  python scripts/build_data.py
لتصحيح موقع أي مشروع: أضف lat/lon يدويًا في ملف COORDS_OVERRIDE.csv (id,lat,lon)."""
import json, re, hashlib, os
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..', 'data')
df = pd.read_excel(f'{D}/source.xlsx', sheet_name='مجمع')
df.columns = [c.strip() for c in df.columns]

# إحداثيات المناطق (تقريبية) — الأولوية للأكثر تحديدًا (أول تطابق)
AREAS = [
 ('بيت القرش',27.964,34.386),('شمال خليج نعمه',27.933,34.325),('خليج نعمه',27.916,34.330),
 ('هضبه ام السيد',27.900,34.300),('حى النور',27.905,34.318),('شرم المية',27.860,34.285),('شرم الشيخ',27.915,34.330),
 ('وادي قني',28.540,34.525),('العصلة',28.485,34.475),('البلوهول',28.570,34.537),('المشربة',28.498,34.512),
 ('قطاع المدينة',28.500,34.509),('دهب',28.509,34.514),
 ('الترابين',29.090,34.673),('الميناء',29.030,34.660),('واسط',28.950,34.620),('نويبع',29.035,34.656),
 ('القطاع السياحي جنوب',29.550,32.730),('رأس مسلة',29.470,32.750),('رأس سدر',29.590,32.711),
 ('أبو زنيمة',29.050,33.105),('أبو رديس',28.905,33.190),('سانت كاترين',28.556,33.949),('سعال',28.600,33.940),('الطرفة',28.558,33.956),
 ('حمام موسى',28.270,33.620),('رأس راي',28.360,33.550),('الكورنيش',28.240,33.610),('طور سيناء',28.241,33.625),
]
CITYKEYS = {'شرم الشيخ','دهب','نويبع','رأس سدر','أبو زنيمة','أبو رديس','سانت كاترين','طور سيناء'}
CITY = {'شرم الشيخ':(27.915,34.330),'دهب':(28.509,34.514),'نويبع':(29.035,34.656),'رأس سدر':(29.590,32.711),
        'الطور':(28.241,33.625),'سانت كاترين':(28.556,33.949),'أبو رديس':(28.905,33.190),'أبو زنيمة':(29.050,33.105)}
norm = lambda s: re.sub('[أإآ]','ا',str(s)).replace('ة','ه').replace('ى','ي')

def geo(i, city, loc):
    n = norm(loc)
    for k, la, lo in AREAS:
        if norm(k) in n: base, prec = (la, lo), ('مدينة' if k in CITYKEYS else 'منطقة'); break
    else: base, prec = CITY[city.strip()], 'مدينة'
    h = int(hashlib.md5(str(i).encode()).hexdigest(), 16)            # إزاحة ثابتة صغيرة لمنع تراكب النقاط
    return round(base[0] + ((h % 1000) / 1000 - .5) * .008, 5), round(base[1] + (((h // 1000) % 1000) / 1000 - .5) * .008, 5), prec

def execution(v):
    """-> (نسبة التنفيذ أو None, الفئة)"""
    if pd.isna(v): return None, 'غير محدد'
    if isinstance(v, (int, float)): p = v * 100 if v <= 1 else v; return min(p, 100), ('مكتمل' if p >= 100 else 'جارٍ')
    s = str(v)
    if 'متوقف' in s: return None, 'متوقف'
    m = re.search(r'(\d+(?:\.\d+)?)\s*%?', s)
    if m and float(m[1]) > 1: p = float(m[1]); return p, ('مكتمل' if p >= 100 else 'جارٍ')
    if 'تم' in s or 'مكتمل' in s: return 100, 'مكتمل'
    return None, 'غير محدد'

def delivery(v):
    s = str(v) if not pd.isna(v) else ''
    if 'فسخ' in s: return 'مفسوخ'
    if any(w in s for w in ['تم', 'استلام', 'قائم', 'تعمل']): return 'تم التسليم'
    return 'غير محدد'

num = lambda v: None if pd.isna(pd.to_numeric(v, errors='coerce')) else float(pd.to_numeric(v, errors='coerce'))
ov = {}
if os.path.exists(f'{D}/COORDS_OVERRIDE.csv'):
    ov = {int(r.id): (r.lat, r.lon) for r in pd.read_csv(f'{D}/COORDS_OVERRIDE.csv').itertuples()}

out = []
vals = df.to_dict('records')
for r in vals:
    i = int(r['م']); city = r['المدينة/المنطقة'].strip(); la, lo, prec = geo(i, city, r['الموقع'])
    if i in ov: la, lo, prec = ov[i][0], ov[i][1], 'يدوي'
    pct, ex = execution(r['موقف المشروع من التنفيذ'])
    out.append(dict(id=i, city=city, loc=r['الموقع'].replace('محافظة جنوب سيناء - ', ''), area=num(r['المساحة']),
        units=num(r['عدد الوحدات']), cost=num(r['إجمالي التكلفة']), fee=num(r['تكلفة الرخصة']),
        date=r['تاريخ الإصدار'].strftime('%Y-%m-%d'), year=int(r['السنة']), owner=str(r['المرخص له']).strip(),
        lic=int(r['رقم الترخيص']), usage=r['نوع الترخيص.1'].strip(),
        own='حكومي' if 'حكوم' in r['نوع المشروع'] else 'خاص',
        exec=ex, pct=pct, deliv=delivery(r['موقف المشروع من التسليم']), lat=la, lon=lo, geo=prec))
json.dump(out, open(f'{D}/projects.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'مشروع'); print(pd.DataFrame(out).geo.value_counts().to_dict())

# ---- ملفات للرفع على ArcGIS Online (أسماء حقول إنجليزية لتفادي مشاكل الحقول العربية) ----
import csv
cols = ['id','city','loc','area','units','cost','fee','date','year','owner','lic','usage','own','exec','pct','deliv','lat','lon','geo']
with open(f'{D}/projects_arcgis.csv', 'w', encoding='utf-8-sig', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=cols); w.writeheader(); w.writerows({c: p.get(c) for c in cols} for p in out)
json.dump({'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [p['lon'], p['lat']]},
    'properties': {c: p.get(c) for c in cols if c not in ('lat', 'lon')}} for p in out]},
    open(f'{D}/projects.geojson', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
