# Rakit ../index.html dari page.html, engine.js, data.json, official.json
import pathlib
S=pathlib.Path(__file__).parent
read=lambda f:(S/f).read_text(encoding='utf-8')
safe=lambda f:read(f).replace('</','<\\/')
html=read('page.html').replace('__ENGINE__',read('engine.js').split("if(typeof module")[0])
html=html.replace('__DATA__',safe('data.json')).replace('__ROUTES__',safe('official.json'))
(S.parent/'index.html').write_text(html,encoding='utf-8')
