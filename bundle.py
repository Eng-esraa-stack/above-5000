"""يجمّع الموقع في ملف HTML واحد (dist/preview.html) للمعاينة بدون خادم. الخلفية Esri لا تظهر في هذه النسخة.
التشغيل: python scripts/bundle.py"""
import json, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); rd = lambda p: open(os.path.join(R, p), encoding='utf-8').read()
h = rd('index.html')
h = h.replace('<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">', '<style>' + rd('scripts/vendor/leaflet.css') + '</style>')
h = h.replace('<link rel="stylesheet" href="style.css">', '<style>' + rd('style.css') + '\n:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}html,body{height:100%}</style>')
meta = '<meta name="claude:search" content="لوحة مؤشرات تفاعلية لمشروعات جنوب سيناء التي تزيد مساحتها على ٥٠٠٠ متر مربع. فيها خريطة وفلاتر ورسوم وجدول، وتشبه ArcGIS Dashboards. يمكن التحكم في المظهر الفاتح والداكن وفي وضع العرض.">'
h = h.replace('</title>', '</title>\n' + meta, 1)
data = json.dumps(json.load(open(os.path.join(R, 'data/projects.json'), encoding='utf-8')), ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
h = h.replace('<script src="app.js"></script>', '<script>window.PREVIEW=true;window.DATA=' + data + ';</script>\n<script>' + rd('app.js') + '</script>')
open(os.path.join(R, 'dist/preview.html'), 'w', encoding='utf-8').write(h)
print(len(h) // 1024, 'KB')
